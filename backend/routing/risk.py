"""Pure weather-risk domain logic.

No network or Django imports live here, so every threshold boundary can be
unit-tested in isolation. Thresholds come directly from the assessment brief.

Boundary convention (documented because the brief's ranges touch):
lower bounds are inclusive, e.g. wind 35 mph is High, rain 0.25 in/hr is
High, snow 2.0 in/hr is Severe. The two explicit strict inequalities in the
brief are honoured exactly: rain > 1.00 and snow > 3.0 are No Travel, so
exactly 1.00 / 3.0 remain Severe. Load rules use strict ``>`` as written.
"""
from __future__ import annotations

from dataclasses import dataclass
from enum import IntEnum
from typing import Iterable, Optional, Sequence


class RiskLevel(IntEnum):
    UNKNOWN = 0
    LOW = 1
    MODERATE = 2
    HIGH = 3
    SEVERE = 4
    NO_TRAVEL = 5

    @property
    def label(self) -> str:
        return {
            RiskLevel.UNKNOWN: "Unknown",
            RiskLevel.LOW: "Low",
            RiskLevel.MODERATE: "Moderate",
            RiskLevel.HIGH: "High",
            RiskLevel.SEVERE: "Severe",
            RiskLevel.NO_TRAVEL: "No Travel",
        }[self]


def classify_wind(wind_mph: Optional[float]) -> RiskLevel:
    if wind_mph is None:
        return RiskLevel.UNKNOWN
    if wind_mph < 25:
        return RiskLevel.LOW
    if wind_mph < 35:
        return RiskLevel.MODERATE
    if wind_mph < 45:
        return RiskLevel.HIGH
    if wind_mph < 55:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_rain(rain_in_per_hr: Optional[float]) -> RiskLevel:
    if rain_in_per_hr is None:
        return RiskLevel.UNKNOWN
    if rain_in_per_hr < 0.10:
        return RiskLevel.LOW
    if rain_in_per_hr < 0.25:
        return RiskLevel.MODERATE
    if rain_in_per_hr < 0.50:
        return RiskLevel.HIGH
    if rain_in_per_hr <= 1.00:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_snow(snow_in_per_hr: Optional[float]) -> RiskLevel:
    if snow_in_per_hr is None:
        return RiskLevel.UNKNOWN
    if snow_in_per_hr < 0.5:
        return RiskLevel.LOW
    if snow_in_per_hr < 1.0:
        return RiskLevel.MODERATE
    if snow_in_per_hr < 2.0:
        return RiskLevel.HIGH
    if snow_in_per_hr <= 3.0:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


@dataclass(frozen=True)
class CheckpointRisk:
    level: RiskLevel
    wind_level: RiskLevel
    rain_level: RiskLevel
    snow_level: RiskLevel
    load_rule_applied: Optional[str] = None

    def as_dict(self) -> dict:
        return {
            "level": int(self.level),
            "label": self.level.label,
            "wind_level": self.wind_level.label,
            "rain_level": self.rain_level.label,
            "snow_level": self.snow_level.label,
            "load_rule_applied": self.load_rule_applied,
        }


def classify_checkpoint(
    wind_mph: Optional[float],
    rain_in_per_hr: Optional[float],
    snow_in_per_hr: Optional[float],
    load_weight_lb: float,
) -> CheckpointRisk:
    """Classify one checkpoint. Missing weather stays Unknown, never Low.

    If *some* inputs are missing but a present input already proves a level,
    that proven level is returned (it can only be a floor). If every input is
    missing the result is Unknown.
    """
    wind_level = classify_wind(wind_mph)
    rain_level = classify_rain(rain_in_per_hr)
    snow_level = classify_snow(snow_in_per_hr)
    known = [lvl for lvl in (wind_level, rain_level, snow_level) if lvl != RiskLevel.UNKNOWN]
    if not known:
        return CheckpointRisk(RiskLevel.UNKNOWN, wind_level, rain_level, snow_level)

    level = max(known)
    rule = None
    if wind_mph is not None:
        if wind_mph >= 55:
            level = RiskLevel.NO_TRAVEL
            rule = "Wind >= 55 mph: No Travel for any load"
        elif 45 <= wind_mph < 55 and load_weight_lb > 30_000:
            level = RiskLevel.NO_TRAVEL
            rule = "Wind 45-54 mph with load > 30,000 lb: No Travel"
        elif 35 <= wind_mph < 45 and load_weight_lb > 40_000 and level < RiskLevel.SEVERE:
            level = RiskLevel.SEVERE
            rule = "Wind 35-44 mph with load > 40,000 lb: Severe"
    return CheckpointRisk(level, wind_level, rain_level, snow_level, rule)


@dataclass(frozen=True)
class RouteMetrics:
    no_travel_miles: float
    severe_miles: float
    high_miles: float
    moderate_miles: float
    low_miles: float
    unknown_miles: float
    average_risk: Optional[float]  # distance-weighted, known segments only
    weather_coverage_pct: float


def segment_metrics(checkpoints: Sequence[dict]) -> RouteMetrics:
    """Mileage per risk category from ordered checkpoints.

    Each segment between consecutive checkpoints is assigned the *worse* of
    its two endpoint levels (conservative for a safety tool) and weighted by
    segment length. A segment touching an Unknown checkpoint counts as
    unknown miles rather than silently inheriting the known endpoint.
    ``average_risk`` is the distance-weighted mean level (Low=1 .. No
    Travel=5) over known segments only; coverage is reported alongside so a
    low average built on missing data is visible.
    """
    buckets = {lvl: 0.0 for lvl in RiskLevel}
    weighted_sum = 0.0
    known_miles = 0.0
    total_miles = 0.0
    for a, b in zip(checkpoints, checkpoints[1:]):
        seg = max(0.0, float(b["distance_miles"]) - float(a["distance_miles"]))
        if seg == 0:
            continue
        total_miles += seg
        la, lb = RiskLevel(a["risk"]["level"]), RiskLevel(b["risk"]["level"])
        if RiskLevel.UNKNOWN in (la, lb):
            buckets[RiskLevel.UNKNOWN] += seg
            continue
        level = max(la, lb)
        buckets[level] += seg
        weighted_sum += int(level) * seg
        known_miles += seg
    average = round(weighted_sum / known_miles, 3) if known_miles > 0 else None
    coverage = round(100.0 * known_miles / total_miles, 1) if total_miles > 0 else 0.0
    return RouteMetrics(
        no_travel_miles=round(buckets[RiskLevel.NO_TRAVEL], 1),
        severe_miles=round(buckets[RiskLevel.SEVERE], 1),
        high_miles=round(buckets[RiskLevel.HIGH], 1),
        moderate_miles=round(buckets[RiskLevel.MODERATE], 1),
        low_miles=round(buckets[RiskLevel.LOW], 1),
        unknown_miles=round(buckets[RiskLevel.UNKNOWN], 1),
        average_risk=average,
        weather_coverage_pct=coverage,
    )


def ranking_key(route: dict) -> tuple:
    """Lexicographic ranking.

    The brief orders by fewest Severe miles, fewest High miles, lowest
    average risk, then shortest time. No Travel is worse than Severe, so
    fewest No Travel miles is applied as a safety gate first; unknown miles
    rank after High so missing data cannot beat measured safety. A route
    with no known weather (average None) sorts last on average risk.
    """
    m = route["metrics"]
    avg = m["average_risk"] if m["average_risk"] is not None else float("inf")
    return (
        m["no_travel_miles"],
        m["severe_miles"],
        m["high_miles"],
        m["unknown_miles"],
        avg,
        route["duration_seconds"],
    )


_CRITERIA = [
    ("no_travel_miles", "fewest No Travel miles"),
    ("severe_miles", "fewest Severe miles"),
    ("high_miles", "fewest High miles"),
    ("unknown_miles", "fewest miles with unknown weather"),
    ("average_risk", "lowest average risk"),
]


def explain_recommendation(ranked: Sequence[dict]) -> str:
    if not ranked:
        return "No route could be generated."
    winner = ranked[0]
    if len(ranked) == 1:
        return "Only one route was available from the routing service."
    runner = ranked[1]
    for field, phrase in _CRITERIA:
        w, r = winner["metrics"][field], runner["metrics"][field]
        w_cmp = float("inf") if w is None else w
        r_cmp = float("inf") if r is None else r
        if w_cmp < r_cmp:
            return (
                f"Recommended for {phrase}: {w} vs {r} on the next-best route "
                f"(Route {runner['id']})."
            )
    if winner["duration_seconds"] < runner["duration_seconds"]:
        return "Risk is tied with the next-best route, so the shorter travel time wins."
    return "Routes are effectively tied on risk and time; the first route is shown."


def rank_routes(routes: Iterable[dict]) -> list[dict]:
    ranked = sorted(routes, key=ranking_key)
    for i, route in enumerate(ranked):
        route["rank"] = i + 1
        route["recommended"] = i == 0
    return ranked
