"""Preview a strict OSM import for the dedicated pharmacy_real database."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
if __package__ in (None, ""):
    sys.path.insert(0, str(ROOT))

from load.import_osm import UPSERT_SQL, parse_demo

TARGET_DB = "pharmacy_real"
TARGET_DSN_ENV = "PHARMACY_REAL_DATABASE_URL"
DEFAULT_BBOX = (33.42, -7.82, 33.82, -7.25)  # Casablanca–Mohammédia rectangle
CACHE = ROOT / ".local-real-data" / "osm"
OVERPASS = "https://overpass.private.coffee/api/interpreter"
USER_AGENT = "NightPharmacyFinder/0.1 (+https://github.com/yassine-dev1/Pharmacy-Garden; OSM import)"
MAX_BYTES = 16 * 1024 * 1024


class ImportRefused(ValueError):
    """A safe diagnostic that contains no source records or credentials."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def checked_bbox(values):
    bbox = tuple(values)
    if len(bbox) != 4 or not all(math.isfinite(value) for value in bbox):
        raise ImportRefused("Périmètre invalide. Attendu : sud, ouest, nord, est.")
    south, west, north, east = bbox
    if not (20 <= south < north <= 37 and -18 <= west < east <= 0):
        raise ImportRefused("Le périmètre doit être un rectangle valide au Maroc.")
    return bbox


def query_for(bbox):
    box = ",".join(str(value) for value in checked_bbox(bbox))
    return (f'[out:json][timeout:45][maxsize:67108864];\n'
            f'nwr["amenity"="pharmacy"]({box});\nout body center;\n')


def decode_extract(raw):
    if len(raw) > MAX_BYTES:
        raise ImportRefused("Extrait supérieur à 16 Mio.")
    try:
        body = json.loads(raw)
    except (UnicodeError, ValueError):
        raise ImportRefused("La réponse n’est pas un JSON Overpass exploitable.") from None
    if not isinstance(body, dict) or not isinstance(body.get("elements"), list) or body.get("remark"):
        raise ImportRefused("Extrait Overpass incomplet ou invalide.")
    return body


def load_file(path):
    try:
        with path.open("rb") as stream:
            raw = stream.read(MAX_BYTES + 1)
    except OSError:
        raise ImportRefused("Impossible de lire le fichier OSM demandé.") from None
    return decode_extract(raw), hashlib.sha256(raw).hexdigest()


def snapshot_date(body):
    osm = body.get("osm3s")
    timestamp = osm.get("timestamp_osm_base") if isinstance(osm, dict) else None
    if not isinstance(timestamp, str) or not timestamp.endswith("Z"):
        return None
    try:
        datetime.fromisoformat(timestamp)
    except ValueError:
        return None
    return timestamp


def cache_prefix(bbox):
    return "pharmacies-" + hashlib.sha256(query_for(bbox).encode()).hexdigest()[:12] + "-"


def cached_extract(bbox, cache):
    found = sorted(cache.glob(cache_prefix(bbox) + "*.json"))
    return found[-1] if found else None


def download_or_reuse(bbox, cache=CACHE, opener=None):
    existing = cached_extract(bbox, cache)
    if existing is not None:
        return existing
    query = query_for(bbox)
    request = Request(OVERPASS, data=urlencode({"data": query}).encode(),
                      headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    opener = opener if opener is not None else build_opener(NoRedirect())
    try:
        with opener.open(request, timeout=60) as response:
            media_type = response.headers.get_content_type()
            if "json" not in media_type:
                raise ImportRefused(f"Overpass a renvoyé {media_type} (HTTP {response.status}) au lieu de JSON.")
            body = decode_extract(response.read(MAX_BYTES + 1))
    except HTTPError as exc:
        raise ImportRefused(f"Overpass a refusé la requête (HTTP {exc.code}).") from None
    except OSError:
        raise ImportRefused("Overpass est indisponible ou le délai est dépassé.") from None
    if not body["elements"] or snapshot_date(body) is None:
        raise ImportRefused("Extrait vide ou sans date OSM. Aucun cache créé.")
    now = datetime.now(timezone.utc)
    body["_real_import"] = {"bbox": list(bbox), "downloaded_at": now.isoformat(), "source": OVERPASS}
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / (cache_prefix(bbox) + now.strftime("%Y%m%dT%H%M%S%fZ") + ".json")
    with TemporaryDirectory(dir=cache) as tmp:
        temp_path = Path(tmp) / path.name
        with temp_path.open("w", encoding="utf-8") as stream:
            json.dump(body, stream, ensure_ascii=False, separators=(",", ":"))
        temp_path.replace(path)
    return path


def preview(body, bbox):
    metadata = body.get("_real_import")
    if metadata is not None and (not isinstance(metadata, dict) or metadata.get("bbox") != list(bbox)):
        raise ImportRefused("Le périmètre ne correspond pas à celui de l’extrait daté.")
    try:
        rows, counts = parse_demo(body, bbox)
    except ValueError:
        raise ImportRefused("L’extrait contient des copies OSM contradictoires ou des données invalides.") from None
    return rows, {**counts, "excluded_total": counts["elements"] - counts["accepted"]}


def require_target(dsn, target):
    from psycopg import ProgrammingError
    from psycopg.conninfo import conninfo_to_dict

    if target != TARGET_DB or not dsn:
        raise ImportRefused(f"Cible explicite obligatoire : --target-db {TARGET_DB} et {TARGET_DSN_ENV}.")
    try:
        params = conninfo_to_dict(dsn)
    except (ProgrammingError, TypeError):
        raise ImportRefused("Adresse de connexion à la base réelle invalide.") from None
    if (params.get("dbname") != target or any(not params.get(key) for key in ("host", "port", "user"))
            or params.get("service") or params.get("hostaddr") or "," in params["host"] or "," in params["port"]):
        raise ImportRefused("Connexion refusée : déclarer un seul hôte, port, utilisateur et la base pharmacy_real.")


def save_real(rows, dsn, target):
    import psycopg

    require_target(dsn, target)
    if not rows:
        raise ImportRefused("Aucune pharmacie admissible. Écriture refusée.")
    try:
        with psycopg.connect(dsn, connect_timeout=3, options="-c search_path=public,pg_catalog -c statement_timeout=15000") as conn:
            if conn.execute("SELECT current_database()").fetchone()[0] != target:
                raise ImportRefused("La base PostgreSQL connectée ne correspond pas à la cible.")
            if not conn.execute("SELECT pg_try_advisory_xact_lock(28158831)").fetchone()[0]:
                raise ImportRefused("Un autre import est en cours.")
            contaminated = conn.execute("""
                SELECT EXISTS (SELECT 1 FROM public.pharmacies
                    WHERE osm_id IS NULL OR osm_id !~ '^(node|way|relation)/[1-9][0-9]*$'
                       OR name LIKE 'DEMO24H:%' OR name LIKE 'NEAREST DEMO %')
                    OR EXISTS (SELECT 1 FROM public.duty_rota WHERE source NOT IN ('manual','scraper'))
            """).fetchone()[0]
            if contaminated:
                raise ImportRefused("La cible contient des lignes de test ou de provenance non vérifiée.")
            inserted = sum(bool(conn.execute(UPSERT_SQL, row).fetchone()[0]) for row in rows)
    except psycopg.Error:
        raise ImportRefused("Import PostgreSQL annulé intégralement.") from None
    return inserted, len(rows) - inserted


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--file", type=Path, help="Extrait Overpass JSON local")
    source.add_argument("--download", action="store_true", help="Télécharge une fois si ce périmètre n’est pas en cache")
    parser.add_argument("--bbox", type=float, nargs=4, default=DEFAULT_BBOX, metavar=("S", "W", "N", "E"))
    parser.add_argument("--target-db", choices=[TARGET_DB])
    parser.add_argument("--apply", action="store_true", help="Écrit l’extrait déjà revu dans pharmacy_real")
    parser.add_argument("--approved-sha256", help="Empreinte affichée par le dry-run de l’extrait revu")
    args = parser.parse_args(argv)
    if args.apply and (not args.file or not args.target_db or not args.approved_sha256):
        parser.error("--apply exige --file, --target-db et --approved-sha256")
    if args.approved_sha256 and not args.apply:
        parser.error("--approved-sha256 est réservé à --apply")

    try:
        bbox = checked_bbox(args.bbox)
        path = args.file or (download_or_reuse(bbox) if args.download else cached_extract(bbox, CACHE))
        if path is None:
            raise ImportRefused("Aucun cache pour ce périmètre. Fournir --file ou choisir --download.")
        body, digest = load_file(path)
        rows, counts = preview(body, bbox)
        timestamp = snapshot_date(body)
        print(json.dumps({"mode": "apply" if args.apply else "dry-run", "target": args.target_db,
                          "file": path.name, "sha256": digest, "bbox": bbox, "osm_timestamp_utc": timestamp,
                          "counts": counts}, ensure_ascii=False, indent=2), flush=True)
        if args.apply:
            if args.approved_sha256.lower() != digest or timestamp is None:
                raise ImportRefused("Empreinte différente du bilan approuvé ou extrait sans date OSM UTC.")
            inserted, updated = save_real(rows, os.environ.get(TARGET_DSN_ENV), args.target_db)
            print(f"Import terminé : {inserted} insertions, {updated} mises à jour.")
    except (ImportRefused, OSError) as exc:
        print(str(exc) if isinstance(exc, ImportRefused) else "Impossible d’accéder au cache local.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
