"""Convert verified Casablanca field notes into validated duty-rota messages."""

import csv
from datetime import datetime, timedelta, timezone
import io
import re
from zoneinfo import ZoneInfo

FIELD_NAMES = (
    "osm_id", "nom", "adresse", "téléphone_relevé", "garde_confirmée", "début_local", "fin_locale",
    "canal", "référence_source", "vérifié_le", "accord_publication",
)
PUBLICATION_FIELDS = (
    "osm_id", "garde_confirmée", "début_local", "fin_locale", "canal", "référence_source", "vérifié_le", "accord_publication",
)
OSM_ID = re.compile(r"(?:node|way|relation)/[1-9][0-9]*")
LOCAL_DATETIME = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(?::[0-9]{2})?")
MAX_PHARMACY_ID = 2**31 - 1


class PilotError(ValueError):
    """A diagnostic safe to display without including private CSV values."""


def read_rows(raw, fields):
    try:
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
        header = reader.fieldnames or []
        if len(header) != len(fields) or set(header) != set(fields):
            raise PilotError("En-tête CSV inattendu. Utiliser le modèle du pilote.")
        rows = []
        for row in reader:
            if None in row or None in row.values():
                raise PilotError(f"Ligne {reader.line_num} : colonnes incomplètes ou surnuméraires.")
            rows.append((reader.line_num, {key: value.strip() for key, value in row.items()}))
        return rows
    except (UnicodeError, csv.Error):
        raise PilotError("CSV illisible. Utiliser UTF-8 et des virgules.") from None


def select_confirmed(rows):
    """Return only rows that explicitly confirm both duty and permission to publish it."""
    selected = []
    for number, row in rows:
        confirmation = row["garde_confirmée"].casefold()
        permission = row["accord_publication"].casefold()
        if confirmation not in ("oui", "non", "inconnu") or permission not in ("oui", "non", "inconnu", ""):
            raise PilotError(f"Ligne {number} : réponse attendue oui, non ou inconnu.")
        if confirmation == permission == "oui":
            selected.append({field: row[field] for field in PUBLICATION_FIELDS})
    return selected


def local_to_utc(text):
    if not LOCAL_DATETIME.fullmatch(text):
        raise PilotError("Date et heure locales attendues au format AAAA-MM-JJTHH:MM[:SS].")
    zone = ZoneInfo("Africa/Casablanca")
    try:
        local = datetime.fromisoformat(text)
        instants = {local.replace(tzinfo=zone, fold=fold).astimezone(timezone.utc) for fold in (0, 1)}
        valid = {instant for instant in instants if instant.astimezone(zone).replace(tzinfo=None) == local}
    except (ValueError, OverflowError):
        raise PilotError("Date ou heure locale invalide.") from None
    if len(valid) != 1:
        raise PilotError("Heure ambiguë ou inexistante dans Africa/Casablanca. Faire préciser le créneau.")
    return valid.pop()


def validate_record(row, pharmacy_ids, now):
    """Shared validation for a normalized, explicitly verified record and its database matches."""
    if row["garde_confirmée"].casefold() != "oui" or row["accord_publication"].casefold() != "oui":
        raise PilotError("Garde ou accord de publication non confirmé.")
    if not OSM_ID.fullmatch(row["osm_id"]):
        raise PilotError("Identifiant OSM invalide.")
    if len(pharmacy_ids) != 1:
        raise PilotError("Pharmacie inconnue ou correspondance ambiguë.")
    pharmacy_id = pharmacy_ids[0]
    if type(pharmacy_id) is not int or not 1 <= pharmacy_id <= MAX_PHARMACY_ID:
        raise PilotError("Identifiant PostgreSQL hors capacité.")
    if row["canal"].casefold() not in ("appel", "visite", "courriel") or not row["référence_source"]:
        raise PilotError("Canal et référence de vérification obligatoires.")
    start, end, checked = (local_to_utc(row[key]) for key in ("début_local", "fin_locale", "vérifié_le"))
    if not timedelta(hours=1) <= end - start <= timedelta(days=7):
        raise PilotError("Durée de garde attendue entre 1 heure et 7 jours.")
    if checked > now:
        raise PilotError("La vérification est datée dans le futur.")
    return {"pharmacy_id": pharmacy_id, "starts_at": utc_text(start), "ends_at": utc_text(end), "source": "manual"}


def utc_text(instant):
    return instant.isoformat(timespec="seconds").replace("+00:00", "Z")


def validate_batch(rows, matches, now):
    messages, errors, seen = [], [], set()
    for number, row in rows:
        try:
            message = validate_record(row, matches.get(row["osm_id"], []), now)
            key = message["pharmacy_id"], message["starts_at"]
            if key in seen:
                raise PilotError("Plusieurs lignes pour la même pharmacie et le même début de garde.")
            seen.add(key)
            messages.append(message)
        except PilotError as exc:
            errors.append((number, str(exc)))
    return messages, errors
