"""Radius and nearest regression checks in one disposable PostGIS project."""

import argparse
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import uuid

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
import psycopg

from backend.features.within_radius import INVALID_REQUEST, QUERY
from backend.main import app
from nearest_environment import NearestEnvironment
from test_nearest import IntegrationTests as NearestIntegration
from test_nearest import ValidationTests as NearestValidation

URL = "/api/pharmacies/within-radius"
BODY = {"lat": 33.59, "lon": -7.62, "radius_m": 2500}


class ValidationTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_invalid_input_never_reaches_database(self):
        invalid = [{k: v for k, v in BODY.items() if k != key} for key in BODY]
        invalid += [{**BODY, key: value} for key, values in (
            ("lat", (-90.1, 90.1, "PRIVATE_LATITUDE", True, None)),
            ("lon", (-180.1, 180.1, "-7.62")),
            ("radius_m", (0, 99.99, 200000.01, "100")),
            ("filter", ("all", "night")),
            ("limit", (0, 101, 2.1, "10", True)),
            ("extra", ("PRIVATE_BODY",)),
        ) for value in values]
        with patch("backend.features.within_radius.connect_readonly") as connect:
            for body in invalid:
                response = self.client.post(URL, json=body)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(response.json(), INVALID_REQUEST)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for raw in ("NaN", "Infinity", "-Infinity", "1e999"):
                response = self.client.post(URL, content=f'{{"lat":{raw},"lon":-7.62,"radius_m":100}}',
                                            headers={"Content-Type": "application/json"})
                self.assertEqual(response.json(), INVALID_REQUEST)
                self.assertEqual(response.status_code, 422)
            self.assertEqual(self.client.post(URL, content=b'{"lat":PRIVATE_BODY',
                headers={"Content-Type": "application/json"}).json(), INVALID_REQUEST)
            self.assertEqual(self.client.post(URL, params={"lat": "PRIVATE_COORDINATE"}, json=BODY).json(), INVALID_REQUEST)
            connect.assert_not_called()

    def test_bound_values_and_no_cache(self):
        with patch("backend.features.within_radius.connect_readonly") as connect:
            execute = connect.return_value.__enter__.return_value.execute
            execute.return_value.fetchall.return_value = []
            for body in ({"lat": -90, "lon": -180, "radius_m": 100},
                         {"lat": 90, "lon": 180, "radius_m": 200000, "filter": "24h", "limit": 1}):
                response = self.client.post(URL, json=body)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(response.json(), {"pharmacies": [], "total": 0, "truncated": False})
                self.assertEqual(execute.call_args.args, (QUERY, {"filter": "open", "limit": 100, **body}))

    def test_failure_logs_and_response_are_generic(self):
        sentinel = "PRIVATE_COORDS 33.59,-7.62"
        with patch("backend.features.within_radius.connect_readonly", side_effect=psycopg.OperationalError(sentinel)):
            with self.assertLogs("backend.features.within_radius", level="WARNING") as logs:
                response = self.client.post(URL, json=BODY)
        self.assertEqual(response.json(), {"detail": "Service de recherche indisponible."})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertNotIn("33.59", repr(logs.output) + response.text)
        self.assertNotIn("-7.62", repr(logs.output) + response.text)


class IntegrationTests(unittest.TestCase):
    environment = None

    def setUp(self):
        self.env = self.environment
        if self.env is None:
            raise RuntimeError("REFUSED: use tests/test_within_radius.py with its owned project")
        self.env.seed_four()
        settings = patch.dict(os.environ, {**self.env.env, "DATABASE_URL": self.env.url}, clear=True)
        settings.start()
        self.addCleanup(settings.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def lookup(self, **params):
        response = self.client.post(URL, json={**BODY, **params})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_inclusive_edge_and_same_distance_as_nearest(self):
        nearest = self.client.get("/api/pharmacies/nearest", params={"lat": BODY["lat"], "lon": BODY["lon"], "limit": 10}).json()
        edge = nearest[1]["distance_m"]
        before_edge = self.lookup(radius_m=edge - 0.01)
        at_edge = self.lookup(radius_m=edge)
        self.assertEqual(before_edge["pharmacies"], nearest[:1])
        self.assertEqual(at_edge["pharmacies"], nearest[:2])
        self.assertEqual(at_edge["total"], 2)
        self.assertFalse(at_edge["truncated"])

    def test_sort_filter_open_or_24h_and_limit(self):
        all_rows = self.lookup(radius_m=5000)
        self.assertEqual([p["id"] for p in all_rows["pharmacies"]], [1, 2, 3, 4])
        self.assertEqual(all_rows["total"], 4)
        self.assertFalse(all_rows["truncated"])
        result = self.lookup(radius_m=5000, limit=2)
        self.assertEqual(result, {"pharmacies": all_rows["pharmacies"][:2], "total": 4, "truncated": True})
        rows_24h = self.lookup(radius_m=5000, filter="24h")["pharmacies"]
        self.assertEqual([p["id"] for p in rows_24h], [1, 4])
        self.assertTrue(all(p["has_active_24h_duty"] for p in rows_24h))

    def test_closed_then_open_and_empty(self):
        def report(status, minutes):
            self.env.conn.execute("""INSERT INTO confirmations(event_id, pharmacy_id, status, confirmed_at)
                                   VALUES (%s, 1, %s, now() - %s * interval '1 minute')""",
                                  (uuid.uuid4(), status, minutes))

        report("closed", 10)
        self.assertEqual(self.lookup(radius_m=1500), {"pharmacies": [], "total": 0, "truncated": False})
        report("open", 5)
        self.env.conn.execute("DELETE FROM duty_rota WHERE pharmacy_id = 2")
        result = self.lookup()["pharmacies"]
        self.assertEqual([p["id"] for p in result], [1])
        self.assertEqual(result[0]["last_status"], "open")
        self.assertTrue(result[0]["last_confirmed_at"].endswith("Z"))
        self.assertIsNone(result[0]["phone"])

    def test_explain_spatial_index_without_forcing_the_plan(self):
        def explain(label, radius):
            # Only report names of plan nodes and indexes, not the input coordinates contained in the plan.
            plan = self.env.conn.execute("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + QUERY,
                {**BODY, "radius_m": radius, "filter": "open", "limit": 50}).fetchone()[0][0]["Plan"]
            def tree(node):
                yield node
                for child in node.get("Plans", []):
                    yield from tree(child)
            nodes = list(tree(plan))
            spatial = [n["Node Type"] for n in nodes if n.get("Index Name") == "pharmacies_geom_idx" and n["Actual Loops"] > 0]
            print(f"EXPLAIN {label}: pharmacies_geom_idx={spatial or 'non utilisé'}; résultat SQL={plan['Actual Rows']}", flush=True)

        self.env.conn.execute("ANALYZE pharmacies; ANALYZE duty_rota; ANALYZE confirmations")
        explain("4 pharmacies, rayon 1,5 km", 1500)
        self.env.conn.execute("""INSERT INTO pharmacies (id,name,address,geom)
              SELECT i, 'Pharmacie fictive ' || i, '',
                     ST_SetSRID(ST_MakePoint(-7.25 + (i % 100) * 0.001, 33.8 + (i / 100) * 0.001), 4326)::geography
              FROM generate_series(10, 5005) AS i""")
        self.env.conn.execute("""INSERT INTO duty_rota (pharmacy_id,starts_at,ends_at,source)
              SELECT i, now() - interval '1 hour', now() + interval '11 hours', 'seed'
              FROM generate_series(10, 5005) AS i""")
        self.env.conn.execute("ANALYZE pharmacies; ANALYZE duty_rota; ANALYZE confirmations")
        explain("5000 pharmacies, rayon 1,5 km", 1500)
        explain("5000 pharmacies, rayon 200 km", 200000)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unit-only", action="store_true")
    args = parser.parse_args()
    runner = unittest.TextTestRunner(verbosity=2)
    loader = unittest.defaultTestLoader
    unit = unittest.TestSuite(loader.loadTestsFromTestCase(cls) for cls in (ValidationTests, NearestValidation))
    if not runner.run(unit).wasSuccessful():
        return 1
    if args.unit_only:
        return 0
    environment = NearestEnvironment("pharmacy-nearest-test-" + uuid.uuid4().hex[:12])
    try:
        environment.start()
        IntegrationTests.environment = NearestIntegration.environment = environment
        suite = unittest.TestSuite(loader.loadTestsFromTestCase(cls) for cls in (IntegrationTests, NearestIntegration))
        return 0 if runner.run(suite).wasSuccessful() else 1
    finally:
        environment.close()


if __name__ == "__main__":
    raise SystemExit(main())
