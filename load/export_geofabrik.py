"""Convert a local Geofabrik PBF to the strict importer's JSON format, without network or database access."""

import argparse
from datetime import datetime, timezone
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import zlib

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from load.import_real_osm import CACHE, DEFAULT_BBOX, MAX_BYTES, ImportRefused, cache_prefix, checked_bbox

MOROCCO_BBOX = (20.0, -18.0, 37.0, 0.0)
GEOFABRIK_URL = "https://download.geofabrik.de/africa/morocco/"
LAYER_TYPES = {
    "points": "node",
    "lines": "way",
    "multilinestrings": "relation",
    "multipolygons": "relation",
    "other_relations": "relation",
}
IMPORT_TAGS = (
    "amenity", "name", "name:fr", "name:ar", "name:en", "phone", "contact:phone",
    "addr:full", "addr:housenumber", "addr:street", "addr:suburb", "addr:neighbourhood", "addr:city",
)


def read_varint(stream):
    value = 0
    for shift in range(0, 70, 7):
        byte = stream.read(1)
        if not byte:
            break
        value |= (byte[0] & 127) << shift
        if byte[0] < 128:
            return value
    raise ImportRefused("En-tête PBF illisible.")


def protobuf_fields(data):
    """The OSM header messages use only protobuf varints and length-delimited fields."""
    stream = BytesIO(data)
    fields = {}
    while stream.tell() < len(data):
        key = read_varint(stream)
        number, wire_type = divmod(key, 8)
        if wire_type == 0:
            fields[number] = read_varint(stream)
        elif wire_type == 2:
            length = read_varint(stream)
            if length > len(data) - stream.tell():
                raise ImportRefused("En-tête PBF tronqué.")
            fields[number] = stream.read(length)
        else:
            raise ImportRefused("Champ inattendu dans l’en-tête PBF.")
    return fields


def pbf_timestamp(path):
    # OSMHeader -> Blob -> HeaderBlock field 32 (osmosis_replication_timestamp).
    with path.open("rb") as stream:
        header_size = int.from_bytes(stream.read(4), "big")
        if not 0 < header_size < 65536:
            raise ImportRefused("Signature PBF invalide.")
        header = protobuf_fields(stream.read(header_size))
        blob_size = header.get(3, 0)
        if header.get(1) != b"OSMHeader" or not isinstance(blob_size, int) or not 0 < blob_size < 65536:
            raise ImportRefused("Bloc OSMHeader manquant ou invalide.")
        blob = protobuf_fields(stream.read(blob_size))
    raw = blob.get(1)
    if raw is None and isinstance(blob.get(3), bytes):
        decoder = zlib.decompressobj()
        raw = decoder.decompress(blob[3], 65536)
        if not decoder.eof:
            raise ImportRefused("Bloc OSMHeader incomplet ou trop grand.")
    if not isinstance(raw, bytes):
        raise ImportRefused("Compression du bloc OSMHeader non gérée.")
    timestamp = protobuf_fields(raw).get(32)
    if timestamp is None:
        return None
    if not isinstance(timestamp, int) or not 0 < timestamp < 253402300800:
        raise ImportRefused("Date de réplication PBF invalide.")
    return datetime.fromtimestamp(timestamp, timezone.utc).isoformat().replace("+00:00", "Z")


def extract_elements(path, bbox):
    from osgeo import gdal, ogr

    south, west, north, east = checked_bbox(bbox)
    layers = "".join(f"[{name}]\nosm_id=yes\nattributes=amenity\nall_tags=yes\n" for name in LAYER_TYPES)
    config = "/vsimem/night-pharmacy-osmconf.ini"
    gdal.FileFromMemBuffer(config, ("[general]\nclosed_ways_are_polygons=amenity\nreport_all_tags=yes\n" + layers).encode())
    elements = []
    counts = {"selected": 0, "outside": 0, "without_geometry": 0}
    try:
        with gdal.ExceptionMgr(), ogr.ExceptionMgr():
            with gdal.OpenEx(str(path), gdal.OF_VECTOR, allowed_drivers=["OSM"],
                             open_options=[f"CONFIG_FILE={config}", "TAGS_FORMAT=JSON", "INTERLEAVED_READING=YES"]) as data:
                for layer in data:
                    layer.SetAttributeFilter("amenity = 'pharmacy'")
                while True:
                    feature, layer = data.GetNextFeature()
                    if feature is None:
                        break
                    counts["selected"] += 1
                    geometry = feature.GetGeometryRef()
                    if geometry is None or geometry.IsEmpty():
                        counts["without_geometry"] += 1
                        continue
                    x_min, x_max, y_min, y_max = geometry.GetEnvelope()
                    lat, lon = (y_min + y_max) / 2, (x_min + x_max) / 2
                    if not (south <= lat <= north and west <= lon <= east):
                        counts["outside"] += 1
                        continue
                    kind = LAYER_TYPES[layer.GetName()]
                    osm_id = feature["osm_id"]
                    if layer.GetName() == "multipolygons" and feature["osm_way_id"] is not None:
                        kind, osm_id = "way", feature["osm_way_id"]
                    original = json.loads(feature["all_tags"])
                    tags = {tag: original[tag] for tag in IMPORT_TAGS if tag in original}
                    point = {"lat": lat, "lon": lon}
                    element = {"type": kind, "id": int(osm_id), "tags": tags}
                    element.update(point if kind == "node" else {"center": point})
                    elements.append(element)
    finally:
        gdal.Unlink(config)
    elements.sort(key=lambda element: (element["type"], element["id"]))
    return elements, counts


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pbf", type=Path, required=True, help="Extrait Geofabrik daté morocco-AAMMJJ.osm.pbf déjà téléchargé.")
    scope = cli.add_mutually_exclusive_group()
    scope.add_argument("--scope", choices=("casablanca-mohammedia", "morocco"), default="casablanca-mohammedia")
    scope.add_argument("--bbox", type=float, nargs=4, metavar=("S", "O", "N", "E"))
    args = cli.parse_args(argv)
    try:
        if not re.fullmatch(r"morocco-\d{6}\.osm\.pbf", args.pbf.name):
            raise ImportRefused("Nom attendu : morocco-AAMMJJ.osm.pbf.")
        bbox = checked_bbox(args.bbox or (MOROCCO_BBOX if args.scope == "morocco" else DEFAULT_BBOX))
        timestamp = pbf_timestamp(args.pbf)
        with args.pbf.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        elements, counts = extract_elements(args.pbf, bbox)
        body = {"version": 0.6, "generator": "Night Pharmacy Finder / GDAL", "osm3s": {
            "timestamp_osm_base": timestamp, "copyright": "© OpenStreetMap contributors · ODbL-1.0",
        }, "elements": elements, "_real_import": {
            "bbox": list(bbox), "source": GEOFABRIK_URL + args.pbf.name, "pbf_sha256": digest,
            "conversion_counts": counts,
        }}
        raw = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        if len(raw) > MAX_BYTES:
            raise ImportRefused("JSON trop volumineux pour l’importeur strict.")
        CACHE.mkdir(parents=True, exist_ok=True)
        snapshot = args.pbf.name.removesuffix(".osm.pbf")
        path = CACHE / f"geofabrik-{snapshot}-{cache_prefix(bbox)}{digest[:12]}.json"
        with TemporaryDirectory(dir=CACHE) as tmp:
            staged = Path(tmp) / path.name
            staged.write_bytes(raw)
            staged.replace(path)
        print(json.dumps({"file": str(path.relative_to(CACHE.parent.parent)), "elements": len(elements),
                          "osm_timestamp_utc": timestamp, "conversion_counts": counts}, ensure_ascii=False))
    except ModuleNotFoundError as exc:
        if exc.name != "osgeo":
            raise
        print("Exécuter avec le Python de QGIS qui fournit GDAL et le pilote OSM.", file=sys.stderr)
        return 1
    except (ValueError, OSError, RuntimeError, zlib.error) as exc:
        print(f"Conversion arrêtée : {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
