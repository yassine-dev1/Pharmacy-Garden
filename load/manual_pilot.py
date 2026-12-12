"""Choose a survey area and review manually verified duties for pharmacy_real."""

import argparse
from collections import defaultdict
from contextlib import contextmanager
import csv
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import sys
from zoneinfo import ZoneInfoNotFoundError

import psycopg
from psycopg.conninfo import conninfo_to_dict

from load import consumer as duty_consumer
from load.import_real_osm import ROOT, TARGET_DB, TARGET_DSN_ENV, ImportRefused, require_target
from load.manual_duties import FIELD_NAMES, PUBLICATION_FIELDS, PilotError, read_rows, select_confirmed, validate_batch
from load.simulator import send

LOCAL_DIR = ROOT / ".local-real-data" / "pilot"
POSTGIS_PROJECT = "pharmacy-garden"
PROJECT = "night-pharmacy-real-duties"
BOOTSTRAP = "127.0.0.1:19093"
BROKER_ENV = "PHARMACY_REAL_KAFKA_BOOTSTRAP"
BROKER_LABEL = "org.nightpharmacy.manual-duties"
TOPIC = "duty-rota"
MAX_CSV_BYTES = 2 * 1024 * 1024

AREA_SQL = """
SELECT p.osm_id, p.name, p.address, p.phone, p.geom <-> here.pt AS distance_m
FROM public.pharmacies AS p
CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s), 4326)::geography AS pt) AS here
WHERE ST_DWithin(p.geom, here.pt, %(radius_m)s, false)
ORDER BY distance_m, p.id
"""


def checked_real_dsn():
    dsn = os.environ.get(TARGET_DSN_ENV)
    require_target(dsn, TARGET_DB)
    parameters = conninfo_to_dict(dsn)
    if parameters["host"] not in ("127.0.0.1", "localhost"):
        raise PilotError("Le pilote exige une connexion locale à pharmacy_real.")
    postgres = running_service(POSTGIS_PROJECT, "db")
    ports = postgres["NetworkSettings"]["Ports"].get("5432/tcp") or []
    if not any(port["HostPort"] == parameters["port"] and port["HostIp"] in ("0.0.0.0", "127.0.0.1") for port in ports):
        raise PilotError("La connexion doit utiliser le port du PostGIS de pharmacy-garden.")
    return dsn


@contextmanager
def real_readonly(dsn):
    options = "-c default_transaction_read_only=on -c search_path=public,pg_catalog -c statement_timeout=5000"
    with psycopg.connect(dsn, hostaddr="127.0.0.1", connect_timeout=3, options=options) as conn:
        if conn.execute("SELECT current_database(), current_setting('transaction_read_only')").fetchone() != (TARGET_DB, "on"):
            raise PilotError("La connexion doit cibler pharmacy_real en lecture seule.")
        yield conn


def area(conn, lat, lon, radius_km):
    if not (math.isfinite(lat) and -90 <= lat <= 90 and math.isfinite(lon) and -180 <= lon <= 180):
        raise PilotError("Coordonnées invalides.")
    if not math.isfinite(radius_km) or not 0.1 <= radius_km <= 200:
        raise PilotError("Rayon attendu entre 0,1 et 200 km.")
    return conn.execute(AREA_SQL, {"lat": lat, "lon": lon, "radius_m": radius_km * 1000}).fetchall()


def area_counts(rows):
    return {"pharmacies": len(rows), "sans_osm_id": sum(not row[0] for row in rows),
            "sans_nom": sum(not row[1] or not row[1].strip() for row in rows),
            "sans_adresse": sum(not row[2] or not row[2].strip() for row in rows),
            "sans_téléphone_osm": sum(not row[3] or not row[3].strip() for row in rows)}


def sheet_text(text):
    # Keep imported names and addresses literal when a worksheet opens the CSV.
    return "'" + text if text.startswith(("=", "+", "-", "@", "\t", "\r", "\n")) else text


def field_note(osm_id, name, address):
    return {"osm_id": osm_id, "nom": sheet_text(name or ""), "adresse": sheet_text(address or ""),
            "garde_confirmée": "inconnu", "accord_publication": "inconnu"}


def write_local_csv(name, fields, rows):
    file = Path(name)
    if file.name != name or file.suffix.lower() != ".csv" or ":" in name:
        raise PilotError("Fournir un nom de fichier .csv, sans chemin.")
    if LOCAL_DIR.resolve() != LOCAL_DIR:
        raise PilotError("Le dossier du pilote ne doit pas rediriger vers un autre emplacement.")
    LOCAL_DIR.mkdir(parents=True, exist_ok=True)
    path = LOCAL_DIR / file
    try:
        with path.open("x", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)
    except FileExistsError:
        raise PilotError("Ce CSV existe déjà. Choisir un autre nom pour conserver la saisie.") from None
    return path


def read_local_csv(path, fields):
    with path.open("rb") as stream:
        raw = stream.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise PilotError("Le CSV dépasse la taille maximale du pilote (2 Mio).")
    return read_rows(raw, fields)


def resolve_pharmacies(conn, rows):
    identifiers = sorted({row["osm_id"] for _, row in rows if row["osm_id"]})
    matches = defaultdict(list)
    for osm_id, pharmacy_id in conn.execute(
        "SELECT osm_id, id FROM public.pharmacies WHERE osm_id = ANY(%s)", (identifiers,)
    ):
        matches[osm_id].append(pharmacy_id)
    return matches


def batch_digest(messages, rows):
    raw = json.dumps([messages, rows], sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def require_consumer_ready():
    valid = {"pharmacy_id": 1, "starts_at": "2026-01-01T08:00:00Z", "ends_at": "2026-01-01T20:00:00Z", "source": "manual"}
    rejected = ({"source": []}, {"source": {}}, {"pharmacy_id": 2**31})
    for case in rejected:
        try:
            duty_consumer.validate(json.dumps({**valid, **case}).encode())
        except duty_consumer.BadMessage:
            continue
        except (TypeError, OverflowError):
            pass
        raise PilotError("Le consommateur doit ignorer sans crash les sources invalides et les identifiants hors capacité.")


def running_service(project, service):
    command = ["docker", "ps", "-q", "--filter", f"label=com.docker.compose.project={project}",
               "--filter", f"label=com.docker.compose.service={service}"]
    try:
        ids = subprocess.run(command, capture_output=True, text=True, check=True, timeout=10).stdout.split()
        if len(ids) != 1:
            raise PilotError(f"Un seul service {service} actif est requis dans {project}.")
        metadata = subprocess.run(["docker", "inspect", "--type", "container", ids[0]], capture_output=True,
                                  text=True, check=True, timeout=10)
        container = json.loads(metadata.stdout)[0]
        labels = container["Config"]["Labels"]
        if (not container["State"]["Running"] or labels.get("com.docker.compose.project") != project
                or labels.get("com.docker.compose.service") != service):
            raise PilotError(f"Le service {service} ne correspond pas au projet {project}.")
        return container
    except (OSError, subprocess.SubprocessError, KeyError, IndexError, TypeError, json.JSONDecodeError):
        raise PilotError(f"Impossible de vérifier le service {service} de {project}.") from None


def require_pilot_broker(bootstrap):
    if bootstrap != BOOTSTRAP:
        raise PilotError(f"Déclarer le Kafka dédié dans {BROKER_ENV}={BOOTSTRAP}.")
    broker = running_service(PROJECT, "kafka")
    if (broker["Config"]["Labels"].get(BROKER_LABEL) != "pharmacy-real-v1"
            or broker["NetworkSettings"]["Ports"].get("9092/tcp") != [{"HostIp": "127.0.0.1", "HostPort": "19093"}]
            or f"KAFKA_ADVERTISED_LISTENERS=HOST://{BOOTSTRAP},INTERNAL://kafka:29092" not in broker["Config"]["Env"]):
        raise PilotError("Le Kafka dédié ne publie pas le port local attendu.")


def publish_messages(messages, bootstrap):
    """Send prepared events and require delivery acknowledgements from Kafka."""
    from confluent_kafka import KafkaException, Producer

    delivered = 0

    def delivery(error, _message):
        nonlocal delivered
        if error is None:
            delivered += 1

    try:
        producer = Producer({"bootstrap.servers": bootstrap, "enable.idempotence": True,
                             "allow.auto.create.topics": False, "message.timeout.ms": 10000})
        topic = producer.list_topics(timeout=5).topics.get(TOPIC)
        if topic is None or topic.error is not None:
            raise PilotError("Topic duty-rota introuvable.")
        try:
            for message in messages:
                send(producer, message["pharmacy_id"], message, delivery_callback=delivery)
        finally:
            producer.flush(12)
    except (KafkaException, BufferError):
        pass
    if delivered != len(messages):
        raise PilotError(f"Kafka a confirmé {delivered}/{len(messages)} messages. Rejeu possible après vérification.")
    return delivered


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    select = sub.add_parser("select", help="Liste des pharmacies OSM autour d’un point, en lecture seule")
    select.add_argument("--lat", type=float, required=True)
    select.add_argument("--lon", type=float, required=True)
    select.add_argument("--radius-km", type=float, required=True)
    select.add_argument("--fiche", help="Génère une fiche CSV vierge pour les pharmacies du périmètre")
    template = sub.add_parser("template", help="Génère un exemple fictif local")
    template.add_argument("--out", default="modele-fictif.csv")
    prepare = sub.add_parser("prepare", help="Filtre la fiche et écrit le CSV de publication local")
    prepare.add_argument("--file", type=Path, required=True)
    prepare.add_argument("--out", required=True)
    publish = sub.add_parser("publish", help="Valide le CSV en dry-run, envoie seulement sur demande")
    publish.add_argument("--file", type=Path, required=True)
    publish.add_argument("--send", action="store_true")
    publish.add_argument("--approved-sha256", help="Empreinte des messages du dry-run approuvé")
    sub.add_parser("consumer", help="Lance le consommateur du pilote après contrôle des cibles")
    args = parser.parse_args(argv)
    try:
        if args.command == "template":
            row = field_note("node/0", "Pharmacie fictive", "Adresse fictive")
            row.update({"téléphone_relevé": "0000000000", "référence_source": "MODÈLE FICTIF"})
            print(write_local_csv(args.out, FIELD_NAMES, [row]))
            return 0
        if args.command == "prepare":
            rows = read_local_csv(args.file, FIELD_NAMES)
            selected = select_confirmed(rows)
            if not selected:
                raise PilotError("Aucune garde confirmée avec accord de publication.")
            path = write_local_csv(args.out, PUBLICATION_FIELDS, selected)
            print(f"{len(selected)} ligne(s) confirmée(s), {len(rows) - len(selected)} écartée(s). {path}")
            return 0

        dsn = checked_real_dsn()
        if args.command == "select":
            with real_readonly(dsn) as conn:
                rows = area(conn, args.lat, args.lon, args.radius_km)
            writer = csv.writer(sys.stdout, lineterminator="\n")
            writer.writerow(("osm_id", "nom", "adresse", "téléphone_osm", "distance_m"))
            writer.writerows((*row[:4], round(row[4], 1)) for row in rows)
            print(json.dumps(area_counts(rows), ensure_ascii=False), file=sys.stderr)
            if args.fiche:
                print(write_local_csv(args.fiche, FIELD_NAMES, [field_note(*row[:3]) for row in rows]), file=sys.stderr)
            return 0
        if args.command == "consumer":
            bootstrap = os.environ.get(BROKER_ENV)
            require_consumer_ready()
            require_pilot_broker(bootstrap)
            with real_readonly(dsn):
                pass
            env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
            env.update(DATABASE_URL=dsn, KAFKA_BOOTSTRAP=bootstrap, GROUP_ID="pharmacy-real-manual-duties",
                       PGHOSTADDR="127.0.0.1")
            return subprocess.run([sys.executable, "-B", "-m", "load.consumer"], cwd=ROOT, env=env).returncode

        rows = read_local_csv(args.file, PUBLICATION_FIELDS)
        with real_readonly(dsn) as conn:
            matches = resolve_pharmacies(conn, rows)
        messages, errors = validate_batch(rows, matches, datetime.now(timezone.utc))
        for number, reason in errors:
            print(f"Ligne {number} : {reason}", file=sys.stderr)
        digest = batch_digest(messages, rows)
        print(json.dumps({"cible": TARGET_DB, "gardes_valides": len(messages), "lignes_rejetées": len(errors),
                          "sha256": digest}, ensure_ascii=False))
        if not messages or errors:
            raise PilotError("Corriger le CSV avant publication.")
        if args.send:
            if args.approved_sha256 != digest:
                raise PilotError("L’envoi demande l’empreinte approuvée affichée par le dry-run.")
            bootstrap = os.environ.get(BROKER_ENV)
            require_consumer_ready()
            require_pilot_broker(bootstrap)
            print(f"{publish_messages(messages, bootstrap)} garde(s) confirmée(s) par Kafka.")
        else:
            print("Dry-run : aucun message publié.")
    except ZoneInfoNotFoundError:
        print("Fuseau Africa/Casablanca indisponible dans ce Python.", file=sys.stderr)
        return 1
    except (PilotError, ImportRefused) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    except (ValueError, psycopg.Error, OSError):
        print("Cible PostgreSQL ou fichier local inaccessible ou invalide.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
