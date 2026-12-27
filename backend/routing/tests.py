from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .geo import auto_spacing_miles, haversine_miles, sample_checkpoints, simplify
from .risk import (
    RiskLevel,
    classify_checkpoint,
    classify_rain,
    classify_snow,
    classify_wind,
    explain_recommendation,
    rank_routes,
    segment_metrics,
)


class WindThresholdTests(SimpleTestCase):
    def test_boundaries(self):
        cases = [
            (0, RiskLevel.LOW), (24.9, RiskLevel.LOW),
            (25, RiskLevel.MODERATE), (34.9, RiskLevel.MODERATE),
            (35, RiskLevel.HIGH), (44.9, RiskLevel.HIGH),
            (45, RiskLevel.SEVERE), (54.9, RiskLevel.SEVERE),
            (55, RiskLevel.NO_TRAVEL), (80, RiskLevel.NO_TRAVEL),
        ]
        for value, expected in cases:
            with self.subTest(wind=value):
                self.assertEqual(classify_wind(value), expected)

    def test_missing_is_unknown(self):
        self.assertEqual(classify_wind(None), RiskLevel.UNKNOWN)


class RainThresholdTests(SimpleTestCase):
    def test_boundaries(self):
        cases = [
            (0, RiskLevel.LOW), (0.09, RiskLevel.LOW),
            (0.10, RiskLevel.MODERATE), (0.24, RiskLevel.MODERATE),
            (0.25, RiskLevel.HIGH), (0.49, RiskLevel.HIGH),
            (0.50, RiskLevel.SEVERE), (1.00, RiskLevel.SEVERE),
            (1.01, RiskLevel.NO_TRAVEL),
        ]
        for value, expected in cases:
            with self.subTest(rain=value):
                self.assertEqual(classify_rain(value), expected)


class SnowThresholdTests(SimpleTestCase):
    def test_boundaries(self):
        cases = [
            (0, RiskLevel.LOW), (0.49, RiskLevel.LOW),
            (0.5, RiskLevel.MODERATE), (0.99, RiskLevel.MODERATE),
            (1.0, RiskLevel.HIGH), (1.99, RiskLevel.HIGH),
            (2.0, RiskLevel.SEVERE), (3.0, RiskLevel.SEVERE),
            (3.01, RiskLevel.NO_TRAVEL),
        ]
        for value, expected in cases:
            with self.subTest(snow=value):
                self.assertEqual(classify_snow(value), expected)


class LoadRuleTests(SimpleTestCase):
    def test_55_plus_no_travel_any_load(self):
        for load in (0, 10_000, 45_000):
            r = classify_checkpoint(55, 0, 0, load)
            self.assertEqual(r.level, RiskLevel.NO_TRAVEL)
            self.assertIn("any load", r.load_rule_applied)

    def test_45_to_54_heavy_load_no_travel(self):
        self.assertEqual(classify_checkpoint(45, 0, 0, 30_001).level, RiskLevel.NO_TRAVEL)
        self.assertEqual(classify_checkpoint(54.9, 0, 0, 45_000).level, RiskLevel.NO_TRAVEL)

    def test_exactly_30000_does_not_escalate(self):
        r = classify_checkpoint(50, 0, 0, 30_000)
        self.assertEqual(r.level, RiskLevel.SEVERE)  # wind alone
        self.assertIsNone(r.load_rule_applied)

    def test_35_to_44_very_heavy_load_severe(self):
        r = classify_checkpoint(35, 0, 0, 40_001)
        self.assertEqual(r.level, RiskLevel.SEVERE)
        self.assertIn("40,000", r.load_rule_applied)

    def test_exactly_40000_does_not_escalate(self):
        r = classify_checkpoint(40, 0, 0, 40_000)
        self.assertEqual(r.level, RiskLevel.HIGH)
        self.assertIsNone(r.load_rule_applied)

    def test_worst_factor_wins(self):
        # Calm wind but severe rain.
        self.assertEqual(classify_checkpoint(5, 0.75, 0, 20_000).level, RiskLevel.SEVERE)
        # Load rule never lowers a worse rain/snow level.
        self.assertEqual(classify_checkpoint(40, 2.0, 0, 45_000).level, RiskLevel.NO_TRAVEL)

    def test_all_missing_is_unknown_never_low(self):
        r = classify_checkpoint(None, None, None, 40_000)
        self.assertEqual(r.level, RiskLevel.UNKNOWN)

    def test_partial_missing_keeps_proven_floor(self):
        r = classify_checkpoint(60, None, None, 10_000)
        self.assertEqual(r.level, RiskLevel.NO_TRAVEL)


def cp(distance, level):
    return {"distance_miles": distance, "risk": {"level": int(level)}}


class SegmentMetricsTests(SimpleTestCase):
    def test_worse_endpoint_and_weighted_average(self):
        m = segment_metrics([
            cp(0, RiskLevel.LOW), cp(50, RiskLevel.HIGH),
            cp(100, RiskLevel.HIGH), cp(150, RiskLevel.SEVERE),
        ])
        # 0-50 High (worse end), 50-100 High, 100-150 Severe.
        self.assertEqual(m.high_miles, 100)
        self.assertEqual(m.severe_miles, 50)
        self.assertAlmostEqual(m.average_risk, (3 * 100 + 4 * 50) / 150, places=3)
        self.assertEqual(m.weather_coverage_pct, 100.0)

    def test_unknown_segment_not_counted_as_low(self):
        m = segment_metrics([cp(0, RiskLevel.LOW), cp(50, RiskLevel.UNKNOWN), cp(100, RiskLevel.LOW)])
        self.assertEqual(m.unknown_miles, 100)
        self.assertEqual(m.low_miles, 0)
        self.assertIsNone(m.average_risk)
        self.assertEqual(m.weather_coverage_pct, 0.0)

    def test_no_travel_miles(self):
        m = segment_metrics([cp(0, RiskLevel.NO_TRAVEL), cp(40, RiskLevel.LOW)])
        self.assertEqual(m.no_travel_miles, 40)


def route(id_, duration, **metrics):
    base = {"no_travel_miles": 0, "severe_miles": 0, "high_miles": 0,
            "unknown_miles": 0, "average_risk": 1.5}
    base.update(metrics)
    return {"id": id_, "duration_seconds": duration, "metrics": base}


class RankingTests(SimpleTestCase):
    def test_no_travel_gate_beats_severe(self):
        a = route(1, 3600, no_travel_miles=10, severe_miles=0)
        b = route(2, 7200, no_travel_miles=0, severe_miles=100)
        self.assertEqual(rank_routes([a, b])[0]["id"], 2)

    def test_brief_order_severe_high_average_time(self):
        a = route(1, 3600, severe_miles=50, high_miles=0, average_risk=1.1)
        b = route(2, 3600, severe_miles=0, high_miles=200, average_risk=2.9)
        self.assertEqual(rank_routes([a, b])[0]["id"], 2)  # fewer severe wins

        c = route(3, 3600, high_miles=10, average_risk=2.5)
        d = route(4, 3600, high_miles=0, average_risk=2.9)
        self.assertEqual(rank_routes([c, d])[0]["id"], 4)  # fewer high wins

        e = route(5, 3600, average_risk=1.2)
        f = route(6, 1800, average_risk=1.8)
        self.assertEqual(rank_routes([e, f])[0]["id"], 5)  # lower average wins

        g = route(7, 7200)
        h = route(8, 3600)
        self.assertEqual(rank_routes([g, h])[0]["id"], 8)  # time breaks tie

    def test_unknown_average_sorts_last(self):
        a = route(1, 3600, average_risk=None)
        b = route(2, 7200, average_risk=4.9)
        self.assertEqual(rank_routes([a, b])[0]["id"], 2)

    def test_explanation_names_deciding_criterion(self):
        ranked = rank_routes([route(1, 3600, severe_miles=80), route(2, 3600, severe_miles=10)])
        self.assertIn("Severe", explain_recommendation(ranked))


class GeoTests(SimpleTestCase):
    def test_haversine_known_distance(self):
        # Chicago -> Denver is roughly 888 straight-line miles.
        d = haversine_miles([-87.65, 41.85], [-104.99, 39.74])
        self.assertTrue(850 < d < 930)

    def test_auto_spacing(self):
        self.assertEqual(auto_spacing_miles(120), 10)
        self.assertEqual(auto_spacing_miles(500), 25)
        self.assertEqual(auto_spacing_miles(1000), 50)

    def test_sampling_includes_ends_and_spacing(self):
        coords = [[-87.65, 41.85], [-96.0, 40.8], [-104.99, 39.74]]
        pts = sample_checkpoints(coords, 50)
        self.assertEqual(pts[0]["distance_miles"], 0)
        gaps = [b["distance_miles"] - a["distance_miles"] for a, b in zip(pts, pts[1:])]
        self.assertTrue(all(g <= 50.01 for g in gaps[:-1]))
        self.assertAlmostEqual(pts[-1]["lng"], -104.99, places=4)

    def test_simplify_caps_points_keeps_ends(self):
        coords = [[-100 + i * 0.001, 40 + i * 0.0005] for i in range(5000)]
        out = simplify(coords, 700)
        self.assertEqual(len(out), 700)
        self.assertEqual(out[0], coords[0])
        self.assertEqual(out[-1], [round(coords[-1][0], 5), round(coords[-1][1], 5)])


class SuggestTests(SimpleTestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.client = APIClient()

    def test_empty_and_short_query_return_empty_list(self):
        for q in ("", "C"):
            resp = self.client.get("/api/suggest/", {"q": q})
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"suggestions": []})

    def test_parses_geocoding_results_into_labels(self):
        payload = {
            "results": [
                {
                    "name": "Chicago",
                    "admin1": "Illinois",
                    "country": "United States",
                    "latitude": 41.85003,
                    "longitude": -87.65005,
                },
                {  # duplicate label is dropped
                    "name": "Chicago",
                    "admin1": "Illinois",
                    "country": "United States",
                    "latitude": 41.85,
                    "longitude": -87.65,
                },
                {"name": "Nowhere"},  # no coordinates is dropped
            ]
        }
        with patch("routing.services._get_json", return_value=payload):
            resp = self.client.get("/api/suggest/", {"q": "Chic"})
        self.assertEqual(resp.status_code, 200)
        suggestions = resp.json()["suggestions"]
        self.assertEqual(len(suggestions), 1)
        self.assertEqual(suggestions[0]["label"], "Chicago, Illinois, United States")
        self.assertAlmostEqual(suggestions[0]["lat"], 41.85003)
        self.assertAlmostEqual(suggestions[0]["lng"], -87.65005)

    def test_upstream_failure_is_empty_list_not_error(self):
        from routing.services import UpstreamError

        with patch("routing.services._get_json", side_effect=UpstreamError("down")):
            resp = self.client.get("/api/suggest/", {"q": "Chicago"})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"suggestions": []})


class ApiTests(SimpleTestCase):
    def setUp(self):
        self.client = APIClient()

    def test_health(self):
        resp = self.client.get("/api/health/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "ok")

    def test_plan_validation(self):
        future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        resp = self.client.post("/api/plan/", {
            "origin": "Chicago", "destination": "Chicago",
            "departure": future, "load_weight_lb": 40000,
        }, format="json")
        self.assertEqual(resp.status_code, 400)

        resp = self.client.post("/api/plan/", {
            "origin": "Chicago", "destination": "Denver",
            "departure": "2020-01-01T08:00:00Z", "load_weight_lb": 40000,
        }, format="json")
        self.assertEqual(resp.status_code, 400)

        resp = self.client.post("/api/plan/", {
            "origin": "Chicago", "destination": "Denver",
            "departure": future, "load_weight_lb": -5,
        }, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_plan_upstream_failure_is_502_not_500(self):
        future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        with patch("routing.views.plan_trip", side_effect=__import__(
            "routing.services", fromlist=["UpstreamError"]).UpstreamError("boom")):
            resp = self.client.post("/api/plan/", {
                "origin": "Chicago", "destination": "Denver",
                "departure": future, "load_weight_lb": 40000,
            }, format="json")
        self.assertEqual(resp.status_code, 502)
        self.assertIn("boom", resp.json()["detail"])
