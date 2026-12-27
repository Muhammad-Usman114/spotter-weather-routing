"""Pure geometry helpers: distances, checkpoint sampling, simplification."""
from __future__ import annotations

import math
from typing import Sequence

EARTH_RADIUS_MILES = 3958.7613


def haversine_miles(a: Sequence[float], b: Sequence[float]) -> float:
    """Distance in miles between [lng, lat] points."""
    lng1, lat1 = math.radians(a[0]), math.radians(a[1])
    lng2, lat2 = math.radians(b[0]), math.radians(b[1])
    dlat, dlng = lat2 - lat1, lng2 - lng1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(min(1.0, math.sqrt(h)))


def cumulative_miles(coords: Sequence[Sequence[float]]) -> list[float]:
    out = [0.0]
    for a, b in zip(coords, coords[1:]):
        out.append(out[-1] + haversine_miles(a, b))
    return out


def auto_spacing_miles(total_miles: float) -> int:
    """10 / 25 / 50 mile sampling from the brief, chosen by trip length."""
    if total_miles <= 300:
        return 10
    if total_miles <= 800:
        return 25
    return 50


def sample_checkpoints(
    coords: Sequence[Sequence[float]], spacing_miles: float
) -> list[dict]:
    """Interpolate points every ``spacing_miles`` along the route geometry.

    Always includes the origin (0 mi) and the exact destination (final
    segment may be shorter than the spacing).
    """
    if len(coords) < 2:
        raise ValueError("route geometry needs at least two points")
    cum = cumulative_miles(coords)
    total = cum[-1]
    targets = []
    d = 0.0
    while d < total:
        targets.append(d)
        d += spacing_miles
    if not targets or targets[-1] < total:
        targets.append(total)

    points = []
    seg = 0
    for target in targets:
        while seg < len(cum) - 2 and cum[seg + 1] < target:
            seg += 1
        seg_len = cum[seg + 1] - cum[seg]
        frac = 0.0 if seg_len == 0 else (target - cum[seg]) / seg_len
        frac = min(1.0, max(0.0, frac))
        lng = coords[seg][0] + (coords[seg + 1][0] - coords[seg][0]) * frac
        lat = coords[seg][1] + (coords[seg + 1][1] - coords[seg][1]) * frac
        points.append(
            {"lat": round(lat, 6), "lng": round(lng, 6), "distance_miles": round(target, 2)}
        )
    return points


def simplify(coords: Sequence[Sequence[float]], max_points: int = 700) -> list[list[float]]:
    """Stride-sample geometry for the browser, always keeping both ends.

    Full OSRM geometry can exceed 9,000 points on a cross-country route;
    ~700 points keeps the map smooth with no visible shape loss at the zoom
    levels used here. Checkpoint math always uses the full geometry.
    """
    pts = [[round(float(c[0]), 5), round(float(c[1]), 5)] for c in coords]
    if len(pts) <= max_points:
        return pts
    step = (len(pts) - 1) / (max_points - 1)
    out = [pts[round(i * step)] for i in range(max_points)]
    out[0], out[-1] = pts[0], pts[-1]
    return out


def perpendicular_via(
    origin: Sequence[float], destination: Sequence[float], offset_degrees: float
) -> list[float]:
    """A point offset sideways from the trip midpoint.

    Used only to ask the routing API for a genuinely different third route
    when its alternatives response returns fewer than three.
    """
    mid_lng = (origin[0] + destination[0]) / 2
    mid_lat = (origin[1] + destination[1]) / 2
    dx, dy = destination[0] - origin[0], destination[1] - origin[1]
    length = math.hypot(dx, dy) or 1.0
    return [mid_lng + (-dy / length) * offset_degrees, mid_lat + (dx / length) * offset_degrees]
