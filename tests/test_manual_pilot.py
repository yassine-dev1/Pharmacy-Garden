"""Synthetic pilot tests. The Docker path requires an explicit --integration."""

import argparse
from contextlib import redirect_stderr, redirect_stdout
import csv
from datetime import datetime, timedelta, timezone
import io
import json
import os
from pathlib import Path
import socket
import sys
from tempfile import TemporaryDirectory
import time
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch
import uuid
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from load import consumer, manual_duties as duties, manual_pilot as pilot

NOW = datetime(2026, 12, 12, 12, tzinfo=timezone.utc)


def note(**changes):
    return {"osm_id": "node/9100001", "garde_confirmée": "oui", "accord_publication": "oui", "canal": "visite",
            "référence_source": "FICTIF-001", "vérifié_le": "2026-12-12T08:00",
            "début_local": "2026-12-12T09:00", "fin_locale": "2026-12-13T09:00", **changes}


def csv_text(fields, rows):
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=fields)
    writer.writeheader()
    writer.writerows(rows)
    return buffer.getvalue()


class OfflineTests(unittest.TestCase):
    def test_sheet_and_publication_csv(self):
        rows = [{**pilot.field_note("node/9100001", "=FICTIF", "Rue fictive"), **note(), "téléphone_relevé": "0000000000"},
                {**pilot.field_note("node/9100002", "FICTIF 2", ""), **note(accord_publication="non")},
                {**pilot.field_note("node/9100003", "FICTIF 3", ""), **note(garde_confirmée="inconnu")}]
        self.assertEqual(rows[0]["nom"], "'=FICTIF")
        field_csv = csv_text(duties.FIELD_NAMES, rows)
        selected = duties.select_confirmed(duties.read_rows(field_csv.encode("utf-8-sig"), duties.FIELD_NAMES))
        self.assertEqual(selected, [note()])
        self.assertNotIn("0000000000", csv_text(duties.PUBLICATION_FIELDS, selected))
        with self.assertRaises(duties.PilotError):
            duties.read_rows(b"osm_id,osm_id\nnode/1,node/2\n", duties.PUBLICATION_FIELDS)

    def test_ignored_csv_cannot_overwrite_a_sheet(self):
        with TemporaryDirectory() as directory, patch.object(pilot, "LOCAL_DIR", Path(directory).resolve() / "pilot"):
            path = pilot.write_local_csv("fictif.csv", duties.PUBLICATION_FIELDS, [note()])
            with self.assertRaises(duties.PilotError):
                pilot.write_local_csv("fictif.csv", duties.PUBLICATION_FIELDS, [])
            with self.assertRaises(duties.PilotError):
                pilot.write_local_csv("../autre.csv", duties.PUBLICATION_FIELDS, [])
            self.assertIn("FICTIF-001", path.read_text(encoding="utf-8-sig"))

    def test_timezone_rejects_ambiguity_and_nonexistent_times(self):
        self.assertEqual(duties.utc_text(duties.local_to_utc("2026-01-15T09:00")), "2026-01-15T08:00:00Z")
        self.assertEqual(duties.utc_text(duties.local_to_utc("2026-03-10T09:00")), "2026-03-10T09:00:00Z")
        for text in ("2026-02-15T02:30", "2026-03-22T02:30", "2026-12-31", "2026-12-12T09:00+01:00"):
            with self.subTest(text=text), self.assertRaises(duties.PilotError):
                duties.local_to_utc(text)

    def test_validation_rejects_bad_agreement_matches_hours_and_duplicates(self):
        stable = note(début_local="2026-01-15T09:00", fin_locale="2026-01-16T09:00", vérifié_le="2026-01-15T08:00")
        message = duties.validate_record(stable, [42], NOW)
        self.assertEqual(message, {"pharmacy_id": 42, "source": "manual", "starts_at": "2026-01-15T08:00:00Z",
                                   "ends_at": "2026-01-16T08:00:00Z"})
        for row, matches in ((note(accord_publication=""), [42]), (note(), []), (note(), [42, 43]),
                             (note(), [2**31]), (note(fin_locale="2026-12-12T08:00"), [42]),
                             (note(fin_locale="2026-12-25T09:00"), [42]), (note(vérifié_le="2026-12-15T10:00"), [42])):
            with self.subTest(row=row, matches=matches), self.assertRaises(duties.PilotError):
                duties.validate_record(row, matches, NOW)
        messages, errors = duties.validate_batch([(2, stable), (3, stable)], {"node/9100001": [42]}, NOW)
        self.assertEqual(messages, [message])
        self.assertEqual([number for number, _ in errors], [3])

    def test_db_identity_and_area_readonly_sql(self):
        conn = MagicMock()
        conn.__enter__.return_value = conn
        conn.execute.return_value.fetchone.return_value = ("pharmacy_demo", "on")
        with patch.object(pilot.psycopg, "connect", return_value=conn) as connect:
            with self.assertRaises(duties.PilotError), pilot.real_readonly("fixture"):
                self.fail("Foreign database was accepted")
            self.assertIn("default_transaction_read_only=on", connect.call_args.kwargs["options"])
            conn.execute.return_value.fetchone.return_value = ("pharmacy_real", "on")
            with pilot.real_readonly("fixture") as readonly:
                pilot.area(readonly, 33.59, -7.62, 1.2)
            self.assertEqual(conn.execute.call_args.args, (pilot.AREA_SQL, {"lat": 33.59, "lon": -7.62, "radius_m": 1200}))
        with self.assertRaises(duties.PilotError):
            pilot.area(conn, float("nan"), -7.62, 1)

    def test_db_target_rejects_a_foreign_name_or_published_port(self):
        base = "postgresql://fixture@127.0.0.1:5432/pharmacy_real"
        metadata = {"NetworkSettings": {"Ports": {"5432/tcp": [{"HostIp": "0.0.0.0", "HostPort": "5432"}]}}}
        with patch.object(pilot, "running_service", return_value=metadata) as service:
            with patch.dict(os.environ, {pilot.TARGET_DSN_ENV: base.replace("pharmacy_real", "pharmacy_demo")}):
                with self.assertRaises(ValueError):
                    pilot.checked_real_dsn()
                service.assert_not_called()
            with patch.dict(os.environ, {pilot.TARGET_DSN_ENV: base.replace(":5432", ":55432")}):
                with self.assertRaises(duties.PilotError):
                    pilot.checked_real_dsn()
            with patch.dict(os.environ, {pilot.TARGET_DSN_ENV: base}):
                self.assertEqual(pilot.checked_real_dsn(), base)
            service.assert_called_with(pilot.POSTGIS_PROJECT, "db")

    def test_broker_guard_rejects_wrong_project_and_foreign_ports(self):
        with patch.object(pilot.subprocess, "run") as run:
            for target in (None, "127.0.0.1:59092", "localhost:9092", "127.0.0.1:12345"):
                with self.assertRaises(duties.PilotError):
                    pilot.require_pilot_broker(target)
            run.assert_not_called()
            data = {"State": {"Running": True}, "NetworkSettings": {"Ports": {"9092/tcp": [
                {"HostIp": "127.0.0.1", "HostPort": "19093"}]}}, "Config": {"Labels": {
                    pilot.BROKER_LABEL: "pharmacy-real-v1", "com.docker.compose.project": "demo-test",
                    "com.docker.compose.service": "kafka"},
                "Env": [f"KAFKA_ADVERTISED_LISTENERS=HOST://{pilot.BOOTSTRAP},INTERNAL://kafka:29092"]}}
            run.side_effect = [SimpleNamespace(stdout="123"), SimpleNamespace(stdout=json.dumps([data]))]
            with self.assertRaises(duties.PilotError):
                pilot.require_pilot_broker(pilot.BOOTSTRAP)
            data["Config"]["Labels"]["com.docker.compose.project"] = pilot.PROJECT
            run.side_effect = [SimpleNamespace(stdout="123"), SimpleNamespace(stdout=json.dumps([data]))]
            pilot.require_pilot_broker(pilot.BOOTSTRAP)

    def test_dry_run_and_send_gate(self):
        rows = [(2, note(vérifié_le="2026-01-01T08:00"))]
        matches = {"node/9100001": [42]}
        digest = pilot.batch_digest(duties.validate_batch(rows, matches, NOW)[0], rows)
        with (patch.object(pilot, "checked_real_dsn"), patch.object(pilot, "real_readonly"),
              patch.object(pilot, "read_local_csv", return_value=rows), patch.object(pilot, "resolve_pharmacies", return_value=matches),
              patch.object(pilot, "require_pilot_broker") as broker, patch.object(pilot, "publish_messages") as send,
              redirect_stdout(io.StringIO()) as output, redirect_stderr(io.StringIO()) as errors):
            self.assertEqual(pilot.main(["publish", "--file", "fixture.csv"]), 0)
            self.assertIn(digest, output.getvalue())
            self.assertNotIn("FICTIF-001", output.getvalue())
            self.assertEqual(pilot.main(["publish", "--file", "fixture.csv", "--send", "--approved-sha256", "wrong"]), 1)
            with patch.object(pilot, "require_consumer_ready", side_effect=duties.PilotError("Consommateur incompatible")):
                self.assertEqual(pilot.main(["publish", "--file", "fixture.csv", "--send", "--approved-sha256", digest]), 1)
            self.assertIn("Consommateur incompatible", errors.getvalue())
            broker.assert_not_called()
            send.assert_not_called()

    def test_actual_consumer_audit_without_a_database_or_kafka(self):
        base = duties.validate_record(note(), [42], NOW)
        observed = []
        for bad in ({"source": []}, {"source": {}}, {"pharmacy_id": 2**31}):
            try:
                consumer.validate(json.dumps({**base, **bad}).encode())
            except (consumer.BadMessage, TypeError) as exc:
                observed.append(type(exc).__name__)
            else:
                observed.append("accepted")
        if observed == ["BadMessage"] * 3:
            pilot.require_consumer_ready()
        else:
            self.assertEqual(observed, ["TypeError", "TypeError", "accepted"])
            with self.assertRaises(duties.PilotError):
                pilot.require_consumer_ready()
        print("Audit duty-rota (liste, objet, INT+1) : " + ", ".join(observed))

    def test_simulator_transport_key_receipts_and_private_fields(self):
        message = duties.validate_record(note(), [42], NOW)
        with patch("confluent_kafka.Producer") as factory:
            producer = factory.return_value
            producer.list_topics.return_value.topics = {"duty-rota": SimpleNamespace(error=None)}
            producer.produce.side_effect = lambda topic, **kwargs: kwargs["on_delivery"](None, None)
            self.assertEqual(pilot.publish_messages([message], pilot.BOOTSTRAP), 1)
            args, kwargs = producer.produce.call_args
            self.assertEqual((args, kwargs["key"]), (("duty-rota",), b"42"))
            self.assertEqual(json.loads(kwargs["value"]), message)
            producer.produce.side_effect = lambda topic, **kwargs: kwargs["on_delivery"](object(), None)
            with self.assertRaisesRegex(duties.PilotError, "0/1"):
                pilot.publish_messages([message], pilot.BOOTSTRAP)


def isolated_workflow(test, project):
    from confluent_kafka import Consumer
    from fastapi.testclient import TestClient
    from backend.main import app
    from demo import realistic

    realistic.require_project(project.project, test_only=True)
    source = {"elements": [{"type": "node", "id": 9100001 + index, "lat": 33.59, "lon": -7.62 + index * 0.001,
                            "tags": {"amenity": "pharmacy", "name": f"Officine fictive {index}"}} for index in range(2)]}
    with TemporaryDirectory() as directory:
        path = Path(directory) / "fictional-osm.json"
        path.write_text(json.dumps(source), encoding="utf-8")
        test.assertEqual(project.import_file(path, realistic.AGGLO_BBOX, "agglo", None), 2)
    now = datetime.now(timezone.utc).replace(microsecond=0)
    zone = ZoneInfo("Africa/Casablanca")
    local = lambda delta: (now + delta).astimezone(zone).strftime("%Y-%m-%dT%H:%M:%S")
    field_rows = [note(début_local=local(-timedelta(minutes=20)), fin_locale=local(timedelta(hours=2)),
                       vérifié_le=local(-timedelta(minutes=30))),
                  note(osm_id="node/9100002", début_local=local(-timedelta(days=1)), fin_locale=local(-timedelta(hours=1)),
                       vérifié_le=local(-timedelta(days=1, minutes=5)))]
    raw = csv_text(duties.PUBLICATION_FIELDS, field_rows).encode()
    rows = duties.read_rows(raw, duties.PUBLICATION_FIELDS)
    env = project.process_env()
    project.validate_process_env(env)
    bootstrap = project.broker_address()
    test.assertNotEqual(bootstrap, pilot.BOOTSTRAP)
    kafka = Consumer({"bootstrap.servers": bootstrap, "group.id": project.project + "-manual-integration",
                      "auto.offset.reset": "earliest", "enable.auto.commit": False, "allow.auto.create.topics": False})
    kafka.subscribe([pilot.TOPIC])
    try:
        with project.connect() as conn, patch.dict(os.environ, env, clear=True), TestClient(app) as api:
            messages, errors = duties.validate_batch(rows, pilot.resolve_pharmacies(conn, rows), now)
            test.assertEqual((len(messages), errors), (2, []))
            for _ in range(2):
                test.assertEqual(pilot.publish_messages(messages, bootstrap), 2)
                received, deadline = 0, time.monotonic() + 30
                while received < 2 and time.monotonic() < deadline:
                    message = kafka.poll(1)
                    if message is None:
                        continue
                    test.assertIsNone(message.error())
                    value = json.loads(message.value())
                    test.assertEqual(message.key(), str(value["pharmacy_id"]).encode())
                    consumer.handle(message, conn)
                    kafka.commit(message=message, asynchronous=False)
                    received += 1
                test.assertEqual(received, 2)
                test.assertEqual(conn.execute("SELECT count(*), min(source) FROM duty_rota").fetchone(), (2, "manual"))
                test.assertEqual(conn.execute("SELECT id FROM v_open_now").fetchall(), [(messages[0]["pharmacy_id"],)])
                result = api.get("/api/pharmacies/nearest", params={"lat": 33.59, "lon": -7.62})
                test.assertEqual(result.status_code, 200)
                test.assertEqual([row["id"] for row in result.json()], [messages[0]["pharmacy_id"]])
    finally:
        kafka.close()


class IsolatedTest(unittest.TestCase):
    project = None

    def test_active_expired_and_replay(self):
        if self.project is None:
            self.skipTest("Docker isolé : option --integration et accord requis.")
        isolated_workflow(self, self.project)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--integration", action="store_true")
    args = parser.parse_args()
    runner = unittest.TextTestRunner(verbosity=2)
    if not runner.run(unittest.defaultTestLoader.loadTestsFromTestCase(OfflineTests)).wasSuccessful():
        return 1
    if not args.integration:
        print("NON EXÉCUTÉ : essai Docker isolé (--integration).")
        return 0
    from demo import realistic
    with socket.socket() as first, socket.socket() as second:
        first.bind(("127.0.0.1", 0))
        second.bind(("127.0.0.1", 0))
        ports = first.getsockname()[1], second.getsockname()[1]
    name = "night-pharmacy-demo-test-" + uuid.uuid4().hex[:12]
    realistic.require_project(name, test_only=True)
    project = realistic.DemoProject(name, *ports)
    try:
        if any(project.owned_resources().values()):
            raise RuntimeError("Le projet jetable existe déjà.")
        project.run("docker", "image", "inspect", *sorted(set(realistic.IMAGES.values())), timeout=10)
        project.start()
        IsolatedTest.project = project
        return 0 if runner.run(unittest.defaultTestLoader.loadTestsFromTestCase(IsolatedTest)).wasSuccessful() else 1
    finally:
        try:
            if project.attempted_start:
                project.remove()
        finally:
            IsolatedTest.project = None
            project.close()


if __name__ == "__main__":
    sys.exit(main())
