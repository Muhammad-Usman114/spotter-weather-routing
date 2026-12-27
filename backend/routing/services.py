"""External API clients: Open-Meteo (geocoding + forecast) and OSRM routing.

All three are free and need no API key, so the hosted demo works with no
secrets. Units are requested explicitly from Open-Meteo (wind in mph,
precipitation in inches) and verified against ``hourly_units`` in the
response; nothing is silently assumed. Rain risk uses rain + showers as the
total liquid precipitation rate; snowfall is the forecast snow-depth rate in
inches per hour. Wind is sustained 10 m wind speed, as the brief does not
specify gusts.
"""
from __future__ import annotations

import hashlib
import json
import logging
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Optional, Sequence

from django.conf import settings
from django.core.cache import cache

from .geo import haversine_miles, perpendicular_via, simplify

logger = logging.getLogger(__name__)

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
METERS_PER_MILE = 1609.344


class UpstreamError(Exception):
    """A third-party API failed; message is safe to show to the user."""


def _get_json(url: str, params: dict) -> object:
    full = f"{url}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(full, headers={"User-Agent": "spotter-weather-routing/1.0"})
    # One retry: a single slow or dropped upstream response should not fail
    # the whole plan, especially on slower connections.
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=settings.UPSTREAM_TIMEOUT_SECONDS) as resp:
                return json.load(resp)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            last_exc = exc
            logger.warning("Upstream request failed for %s (attempt %s): %s", url, attempt + 1, exc)
    raise UpstreamError(
        f"Could not reach {urllib.parse.urlparse(url).netloc}. Please retry."
    ) from last_exc


def _cached(key_parts: list, ttl: int, producer):
    key = "swr:" + hashlib.sha256(json.dumps(key_parts, sort_keys=True).encode()).hexdigest()
    hit = cache.get(key)
    if hit is not None:
        return hit
    value = producer()
    cache.set(key, value, ttl)
    return value


# ---------------------------------------------------------------- geocoding
def geocode(place: str) -> dict:
    """Resolve a free-text place to coordinates via Open-Meteo geocoding."""

    def produce() -> dict:
        query = place.strip()
        data = _get_json(GEOCODING_URL, {"name": query, "count": 5, "language": "en", "format": "json"})
        results = (data or {}).get("results") or []
        if not results and "," in query:
            data = _get_json(
                GEOCODING_URL,
                {"name": query.split(",")[0].strip(), "count": 5, "language": "en", "format": "json"},
            )
            results = (data or {}).get("results") or []
        if not results:
            raise UpstreamError(f"Could not find a place called '{place}'. Try 'City, ST'.")
        # Prefer a US match (truck routes in the brief are US-style), else first.
        best = next((r for r in results if r.get("country_code") == "US"), results[0])
        label = ", ".join(p for p in [best.get("name"), best.get("admin1"), best.get("country")] if p)
        return {
            "name": label,
            "lat": float(best["latitude"]),
            "lng": float(best["longitude"]),
            "timezone": best.get("timezone"),
        }

    return _cached(["geocode", place.strip().lower()], 24 * 3600, produce)


def suggest_places(query: str, count: int = 5) -> list[dict]:
    """City suggestions for autocomplete, via Open-Meteo geocoding.

    Returns [] for short queries and on any upstream failure: suggestions
    are a typing aid, so a failure must never break the form. Labels use
    the same "Name, Admin1, Country" shape geocode() produces, so a
    selected suggestion resolves cleanly when the plan is submitted.
    """
    q = (query or "").strip()
    if len(q) < 2:
        return []

    def produce() -> list[dict]:
        data = _get_json(
            GEOCODING_URL, {"name": q, "count": count, "language": "en", "format": "json"}
        )
        results = (data or {}).get("results") or []
        suggestions = []
        seen = set()
        for r in results:
            if r.get("latitude") is None or r.get("longitude") is None:
                continue
            label = ", ".join(
                p for p in [r.get("name"), r.get("admin1"), r.get("country")] if p
            )
            if not label or label.lower() in seen:
                continue
            seen.add(label.lower())
            suggestions.append(
                {
                    "label": label,
                    "name": r.get("name"),
                    "admin1": r.get("admin1"),
                    "country": r.get("country"),
                    "lat": float(r["latitude"]),
                    "lng": float(r["longitude"]),
                }
            )
        return suggestions

    try:
        return _cached(["suggest", q.lower(), count], 24 * 3600, produce)
    except UpstreamError:
        return []


# ------------------------------------------------------------------ routing
def _osrm_route(coords: Sequence[Sequence[float]], alternatives: int = 0) -> list[dict]:
    path = ";".join(f"{c[0]},{c[1]}" for c in coords)
    params = {"overview": "full", "geometries": "geojson", "steps": "false"}
    if alternatives:
        params["alternatives"] = alternatives
    data = _get_json(f"{OSRM_URL}/{path}", params)
    if not isinstance(data, dict) or data.get("code") != "Ok" or not data.get("routes"):
        raise UpstreamError("The routing service could not find a driving route between those places.")
    return data["routes"]


def _route_dict(raw: dict, source: str) -> dict:
    coords = raw["geometry"]["coordinates"]
    return {
        "source": source,
        "distance_miles": round(raw["distance"] / METERS_PER_MILE, 1),
        "duration_seconds": int(raw["duration"]),
        "_coords": coords,  # full geometry, stripped before the API response
        "geometry": simplify(coords),
    }


def _is_distinct(candidate: dict, accepted: Sequence[dict]) -> bool:
    """Reject near-duplicate routes by distance and midpoint separation."""
    cand_mid = candidate["_coords"][len(candidate["_coords"]) // 2]
    for other in accepted:
        other_mid = other["_coords"][len(other["_coords"]) // 2]
        if abs(candidate["distance_miles"] - other["distance_miles"]) < 5 and haversine_miles(
            cand_mid, other_mid
        ) < 25:
            return False
    return True


def fetch_routes(origin: dict, destination: dict, wanted: int = 3) -> tuple[list[dict], list[str]]:
    """Up to ``wanted`` distinct routes; warns honestly if fewer exist."""
    warnings: list[str] = []
    o = [origin["lng"], origin["lat"]]
    d = [destination["lng"], destination["lat"]]

    def produce() -> list[dict]:
        routes = [_route_dict(r, "routing_alternative") for r in _osrm_route([o, d], alternatives=wanted)]
        routes = [r for i, r in enumerate(routes) if _is_distinct(r, routes[:i])]
        # OSRM often returns only 1-2 alternatives. Ask for a route via a
        # sideways-offset midpoint to surface a real third option.
        for offset in (-0.7, 0.7, -1.4, 1.4, -2.2, 2.2):
            if len(routes) >= wanted:
                break
            via = perpendicular_via(o, d, offset)
            try:
                extra = _route_dict(_osrm_route([o, via, d])[0], "via_waypoint")
            except UpstreamError:
                continue
            shortest = min(r["distance_miles"] for r in routes)
            if extra["distance_miles"] <= shortest * 1.45 and _is_distinct(extra, routes):
                routes.append(extra)
        return routes[:wanted]

    routes = _cached(
        ["routes", round(o[0], 4), round(o[1], 4), round(d[0], 4), round(d[1], 4)],
        3600,
        produce,
    )
    if len(routes) < wanted:
        warnings.append(
            f"The routing service returned {len(routes)} distinct route(s); "
            "no further sensible alternative exists for this trip."
        )
    return routes, warnings


# ----------------------------------------------------------------- forecast
def _forecast_chunk(points: Sequence[dict], start: datetime, end: datetime) -> list[dict]:
    params = {
        "latitude": ",".join(str(round(p["lat"], 4)) for p in points),
        "longitude": ",".join(str(round(p["lng"], 4)) for p in points),
        "hourly": "wind_speed_10m,rain,showers,snowfall",
        "wind_speed_unit": "mph",          # brief thresholds are mph
        "precipitation_unit": "inch",      # brief thresholds are inches/hour
        "timezone": "UTC",
        "start_date": start.date().isoformat(),
        "end_date": end.date().isoformat(),
    }
    data = _get_json(FORECAST_URL, params)
    locations = data if isinstance(data, list) else [data]
    out = []
    for loc in locations:
        units = loc.get("hourly_units", {})
        if units.get("wind_speed_10m") not in ("mp/h", "mph") or units.get("rain") != "inch":
            logger.warning("Unexpected Open-Meteo units: %s", units)
        hourly = loc.get("hourly", {})
        series = {}
        for i, t in enumerate(hourly.get("time", [])):
            def val(name):
                arr = hourly.get(name) or []
                return arr[i] if i < len(arr) else None

            rain, showers = val("rain"), val("showers")
            liquid = None
            if rain is not None or showers is not None:
                liquid = round((rain or 0.0) + (showers or 0.0), 4)
            series[t] = {
                "wind_mph": val("wind_speed_10m"),
                "rain_in_per_hr": liquid,
                "snow_in_per_hr": val("snowfall"),
            }
        out.append(series)
    # Pad defensively if the API returned fewer locations than requested.
    while len(out) < len(points):
        out.append({})
    return out


def fetch_forecasts(points: Sequence[dict], start: datetime, end: datetime) -> list[dict]:
    """Hourly weather series per point, batched 40 locations per request.

    Returns one ``{iso_hour_utc: {wind_mph, rain_in_per_hr, snow_in_per_hr}}``
    dict per input point. Points outside the forecast horizon simply have no
    matching hour, which downstream becomes Unknown rather than Low.
    """
    if not points:
        return []

    def produce() -> list[dict]:
        results: list[dict] = []
        for i in range(0, len(points), 40):
            results.extend(_forecast_chunk(points[i : i + 40], start, end))
        return results

    key_points = [[round(p["lat"], 3), round(p["lng"], 3)] for p in points]
    return _cached(
        ["forecast", key_points, start.date().isoformat(), end.date().isoformat()],
        1800,
        produce,
    )


def weather_at(series: dict, when: datetime) -> Optional[dict]:
    """Weather for the hour containing ``when`` (UTC), or None if unknown."""
    hour = when.astimezone(timezone.utc).replace(minute=0, second=0, microsecond=0)
    return series.get(hour.strftime("%Y-%m-%dT%H:%M"))


def forecast_window(departure: datetime, max_duration_seconds: int) -> tuple[datetime, datetime]:
    """Date range covering every checkpoint ETA and the 0-48h slider."""
    end = departure + timedelta(seconds=max(max_duration_seconds, 48 * 3600)) + timedelta(hours=2)
    return departure - timedelta(hours=2), end
