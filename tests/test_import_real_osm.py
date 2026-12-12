"""Phase 1: synthetic files and mocked HTTP/PostgreSQL only."""

from contextlib import redirect_stderr, redirect_stdout
import io
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import MagicMock, patch

import psycopg

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from load import import_real_osm as real

FIXTURE = ROOT / "tests" / "fixtures" / "realistic-osm-small.json"
DSN = "host=127.0.0.1 port=5432 dbname=pharmacy_real user=fixture_only"


def fake_response(body, media_type="application/json"):
    response = MagicMock()
    response.__enter__.return_value = response
    response.read.return_value = body
    response.status = 200
    response.headers.get_content_type.return_value = media_type
    return response


class ImportTests(unittest.TestCase):
    def test_default_is_a_strict_preview_with_no_connection(self):
        output = io.StringIO()
        with patch.dict(os.environ, {real.TARGET_DSN_ENV: DSN}, clear=True), \
                patch("psycopg.connect") as connect, patch.object(real, "build_opener") as http, redirect_stdout(output):
            code = real.main(["--file", str(FIXTURE), "--target-db", "pharmacy_real"])
        connect.assert_not_called()
        http.assert_not_called()
        self.assertEqual(code, 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report["mode"], "dry-run")
        self.assertEqual(report["target"], "pharmacy_real")
        self.assertEqual(len(report["sha256"]), 64)
        counts = report["counts"]
        self.assertEqual((counts["elements"], counts["accepted"], counts["excluded_total"]), (11, 5, 6))
        self.assertEqual((counts["missing_address"], counts["missing_phone"]), (3, 4))
        self.assertNotIn("0000000000", output.getvalue())

    def test_cache_reused_for_same_scope_and_labelled(self):
        body = json.loads(FIXTURE.read_text(encoding="utf-8"))
        body["osm3s"] = {"timestamp_osm_base": "2026-01-01T00:00:00Z"}
        opener = MagicMock()
        opener.open.return_value = fake_response(json.dumps(body).encode())
        with TemporaryDirectory() as tmp:
            scope = real.DEFAULT_BBOX
            path = real.download_or_reuse(scope, Path(tmp) / "osm", opener)
            self.assertEqual(real.download_or_reuse(scope, Path(tmp) / "osm", opener), path)
            data, _ = real.load_file(path)
            self.assertEqual(data["_real_import"]["bbox"], list(scope))
            self.assertTrue(path.name.endswith("Z.json"))
            opener.open.assert_called_once()
            request = opener.open.call_args.args[0]
            self.assertEqual(request.get_method(), "POST")
            self.assertIn("NightPharmacyFinder", request.get_header("User-agent"))
            with self.assertRaises(real.ImportRefused):
                real.preview(data, (33.42, -7.82, 33.83, -7.25))

    def test_html_and_incomplete_download_are_never_cached(self):
        for body, media_type in ((b"<html></html>", "text/html"),
                                 (b'{"elements":[],"remark":"incomplete"}', "application/json"),
                                 (b'{"elements":[]}', "application/json")):
            with self.subTest(body=body), TemporaryDirectory() as temp:
                cache = Path(temp) / "osm"
                opener = MagicMock()
                opener.open.return_value = fake_response(body, media_type)
                with self.assertRaises(real.ImportRefused):
                    real.download_or_reuse(real.DEFAULT_BBOX, cache, opener)
                self.assertFalse(cache.exists())
                opener.open.assert_called_once()

    def test_apply_refuses_unreviewed_snapshot_and_undated_fixture(self):
        _, digest = real.load_file(FIXTURE)
        for hash_value in ("wrong-sha256", digest):
            with patch.object(real, "save_real") as save, redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                code = real.main(["--file", str(FIXTURE), "--apply", "--target-db", "pharmacy_real",
                                  "--approved-sha256", hash_value])
            self.assertEqual(code, 1)
            save.assert_not_called()

    def test_wrong_connection_target_is_refused_before_connecting(self):
        for dsn, name in (("", "pharmacy_real"), (DSN, "pharmacy_demo"),
                          (DSN.replace("pharmacy_real", "pharmacy"), "pharmacy_real"),
                          (DSN.replace("pharmacy_real", "nearest_test"), "pharmacy_real"),
                          ("dbname=pharmacy_real service=ambiguous", "pharmacy_real"),
                          (DSN.replace("127.0.0.1", "127.0.0.1,localhost"), "pharmacy_real")):
            with self.subTest(name=name), patch("psycopg.connect") as connect:
                with self.assertRaises(real.ImportRefused):
                    real.save_real([{"osm_id": "node/1"}], dsn, name)
                connect.assert_not_called()

    def test_advisory_lock_and_transaction_exit_on_database_failure(self):
        conn = MagicMock()
        conn.__enter__.return_value = conn
        conn.execute.side_effect = [MagicMock(**{"fetchone.return_value": ("pharmacy_real",)}),
                                    MagicMock(**{"fetchone.return_value": (True,)}),
                                    MagicMock(**{"fetchone.return_value": (False,)}),
                                    psycopg.OperationalError("private diagnostic")]
        with patch("psycopg.connect", return_value=conn):
            with self.assertRaisesRegex(real.ImportRefused, "annulé intégralement"):
                real.save_real([{"osm_id": "node/1"}], DSN, real.TARGET_DB)
        self.assertIn("pg_try_advisory_xact_lock", conn.execute.call_args_list[1].args[0])
        self.assertIs(conn.__exit__.call_args.args[0], psycopg.OperationalError)
        conn.commit.assert_not_called()

    def test_upsert_targets_the_osm_key_in_a_single_connection(self):
        rows = [{"osm_id": "node/1"}, {"osm_id": "way/1"}]
        stored = set()
        conn = MagicMock()
        conn.__enter__.return_value = conn
        def execute(sql, row=None):
            if row:
                self.assertIn("ON CONFLICT (osm_id)", sql)
                key = row["osm_id"]
                new = key not in stored
                stored.add(key)
                result = (new,)
            elif sql == "SELECT current_database()":
                result = ("pharmacy_real",)
            else:
                result = ("advisory" in sql,)
            return MagicMock(**{"fetchone.return_value": result})
        conn.execute.side_effect = execute
        with patch("psycopg.connect", return_value=conn) as connect:
            self.assertEqual(real.save_real(rows, DSN, real.TARGET_DB), (2, 0))
            self.assertEqual(real.save_real(rows, DSN, real.TARGET_DB), (0, 2))
        self.assertEqual(connect.call_count, 2)
        self.assertEqual(stored, {"node/1", "way/1"})


if __name__ == "__main__":
    unittest.main()
