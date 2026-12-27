"""Trip planning orchestration: routes + checkpoints + weather + ranking."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from . import services
from .geo import auto_spacing_miles, sample_checkpoints
from .risk import classify_checkpoint, explain_recommendation, rank_routes, segment_metrics

CORRIDOR_MAX_POINTS = 64
CORRIDOR_SPACING_MILES = 40


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def plan_trip(
    origin_query: str,
    destination_query: str,
    departure: datetime,
    load_weight_lb: float,
    spacing_override: int | None = None,
) -> dict:
    origin = services.geocode(origin_query)
    destination = services.geocode(destination_query)
    raw_routes, warnings = services.fetch_routes(origin, destination, wanted=3)

    # 1. Sample checkpoints on every route (ETA proportional to distance
    #    covered, using the routing service's total duration).
    for idx, route in enumerate(raw_routes, start=1):
        route["id"] = idx
        spacing = spacing_override or auto_spacing_miles(route["distance_miles"])
        route["checkpoint_spacing_miles"] = spacing
        checkpoints = sample_checkpoints(route["_coords"], spacing)
        # Scale geometry-derived miles to the routing service's road distance
        # so segment mileage sums to the reported route distance.
        geom_total = checkpoints[-1]["distance_miles"] or route["distance_miles"]
        scale = route["distance_miles"] / geom_total
        for cp in checkpoints:
            cp["distance_miles"] = round(cp["distance_miles"] * scale, 2)
        for cp in checkpoints:
            frac = cp["distance_miles"] / route["distance_miles"] if route["distance_miles"] else 0
            eta = departure + timedelta(seconds=route["duration_seconds"] * frac)
            cp["eta"] = _iso(eta)
            cp["_eta_dt"] = eta
        route["checkpoints"] = checkpoints

    # 2. Corridor sample points for the heatmap (union across routes).
    corridor_points: list[dict] = []
    seen: set[tuple[float, float]] = set()
    for route in raw_routes:
        for pt in sample_checkpoints(route["_coords"], CORRIDOR_SPACING_MILES):
            key = (round(pt["lat"], 2), round(pt["lng"], 2))
            if key not in seen:
                seen.add(key)
                corridor_points.append({"lat": pt["lat"], "lng": pt["lng"]})
    if len(corridor_points) > CORRIDOR_MAX_POINTS:
        step = (len(corridor_points) - 1) / (CORRIDOR_MAX_POINTS - 1)
        corridor_points = [corridor_points[round(i * step)] for i in range(CORRIDOR_MAX_POINTS)]

    # 3. One batched forecast fetch for checkpoints + corridor together.
    all_points = [cp for r in raw_routes for cp in r["checkpoints"]] + corridor_points
    max_duration = max(r["duration_seconds"] for r in raw_routes)
    start, end = services.forecast_window(departure, max_duration)
    forecasts = services.fetch_forecasts(all_points, start, end)
    cp_forecasts = forecasts[: len(all_points) - len(corridor_points)]
    corridor_forecasts = forecasts[len(all_points) - len(corridor_points) :]

    # 4. Classify each checkpoint at its ETA hour; compute route metrics.
    cursor = 0
    for route in raw_routes:
        for cp in route["checkpoints"]:
            weather = services.weather_at(cp_forecasts[cursor], cp.pop("_eta_dt"))
            cursor += 1
            if weather is None:
                cp["weather"] = None
                cp["risk"] = classify_checkpoint(None, None, None, load_weight_lb).as_dict()
            else:
                cp["weather"] = weather
                cp["risk"] = classify_checkpoint(
                    weather["wind_mph"],
                    weather["rain_in_per_hr"],
                    weather["snow_in_per_hr"],
                    load_weight_lb,
                ).as_dict()
        metrics = segment_metrics(route["checkpoints"])
        route["metrics"] = {
            "no_travel_miles": metrics.no_travel_miles,
            "severe_miles": metrics.severe_miles,
            "high_miles": metrics.high_miles,
            "moderate_miles": metrics.moderate_miles,
            "low_miles": metrics.low_miles,
            "unknown_miles": metrics.unknown_miles,
            "average_risk": metrics.average_risk,
            "weather_coverage_pct": metrics.weather_coverage_pct,
        }
        route["arrival"] = _iso(departure + timedelta(seconds=route["duration_seconds"]))
        route.pop("_coords", None)

    ranked = rank_routes(raw_routes)

    # 5. Precompute the full 0-48h corridor series so the slider is instant
    #    and never refetches.
    corridor = []
    for pt, series in zip(corridor_points, corridor_forecasts):
        hourly = []
        for offset in range(49):
            when = departure + timedelta(hours=offset)
            weather = services.weather_at(series, when)
            if weather is None:
                risk = classify_checkpoint(None, None, None, load_weight_lb)
                hourly.append(
                    {"offset_hours": offset, "time": _iso(when), "risk_level": 0,
                     "risk_label": "Unknown", "weather": None}
                )
            else:
                risk = classify_checkpoint(
                    weather["wind_mph"], weather["rain_in_per_hr"],
                    weather["snow_in_per_hr"], load_weight_lb,
                )
                hourly.append(
                    {"offset_hours": offset, "time": _iso(when),
                     "risk_level": int(risk.level), "risk_label": risk.level.label,
                     "weather": weather}
                )
        corridor.append({"lat": pt["lat"], "lng": pt["lng"], "hourly": hourly})

    if any(r["metrics"]["unknown_miles"] > 0 for r in ranked):
        warnings.append(
            "Some checkpoints fall outside the weather forecast horizon and are "
            "marked Unknown (never assumed Low)."
        )

    return {
        "origin": origin,
        "destination": destination,
        "departure": _iso(departure),
        "load_weight_lb": load_weight_lb,
        "routes": ranked,
        "recommended_route_id": ranked[0]["id"] if ranked else None,
        "recommendation_reason": explain_recommendation(ranked),
        "corridor": corridor,
        "warnings": warnings,
    }
