"""GDAL conversion tests using only synthetic OSM and PBF header data."""

from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from load.export_geofabrik import extract_elements, pbf_timestamp
from load.import_real_osm import DEFAULT_BBOX, ImportRefused, preview

FIXTURE = """<osm version="0.6" generator="fixture">
  <node id="1" lat="33.590" lon="-7.620">
    <tag k="amenity" v="pharmacy"/><tag k="name:fr" v="Pharmacie fictive"/>
    <tag k="phone" v="0000000000"/><tag k="addr:street" v="Rue fictive"/>
  </node>
  <node id="2" lat="33.600" lon="-7.600"><tag k="amenity" v="cafe"/></node>
  <node id="3" lat="34.000" lon="-7.000"><tag k="amenity" v="pharmacy"/></node>
  <node id="4" lat="33.610" lon="-7.610"/>
  <node id="5" lat="33.610" lon="-7.600"/>
  <node id="6" lat="33.620" lon="-7.600"/>
  <node id="7" lat="33.620" lon="-7.610"/>
  <node id="8" lat="33.630" lon="-7.610"/>
  <node id="9" lat="33.630" lon="-7.600"/>
  <node id="10" lat="33.640" lon="-7.600"/>
  <node id="11" lat="33.640" lon="-7.610"/>
  <way id="21">
    <nd ref="4"/><nd ref="5"/><nd ref="6"/><nd ref="7"/><nd ref="4"/>
    <tag k="amenity" v="pharmacy"/>
  </way>
  <way id="22"><nd ref="8"/><nd ref="9"/><nd ref="10"/><nd ref="11"/><nd ref="8"/></way>
  <relation id="31">
    <member type="way" ref="22" role="outer"/><tag k="type" v="multipolygon"/>
    <tag k="amenity" v="pharmacy"/><tag k="name" v="Pharmacie fictive en relation"/>
  </relation>
</osm>"""


class ExportTests(unittest.TestCase):
    def test_pbf_timestamp_from_compressed_header(self):
        raw = b"\x80\x02\x01"  # Field 32, one second after the epoch.
        compressed = zlib.compress(raw)
        blob = b"\x1a" + bytes([len(compressed)]) + compressed
        header = b"\x0a\x09OSMHeader\x18" + bytes([len(blob)])
        with TemporaryDirectory() as tmp:
            pbf = Path(tmp) / "fixture.pbf"
            pbf.write_bytes(len(header).to_bytes(4, "big") + header + blob)
            self.assertEqual(pbf_timestamp(pbf), "1970-01-01T00:00:01Z")
            pbf.write_bytes(b"<html>")
            with self.assertRaises(ImportRefused):
                pbf_timestamp(pbf)

    def test_gdal_filters_and_preserves_osm_ids_tags_and_centres(self):
        with TemporaryDirectory() as tmp:
            osm = Path(tmp) / "synthetic.osm"
            osm.write_text(FIXTURE, encoding="utf-8")
            elements, counts = extract_elements(osm, DEFAULT_BBOX)
            other_scope, _ = extract_elements(osm, (33.9, -7.1, 34.1, -6.9))

        self.assertEqual(counts, {"selected": 4, "outside": 1, "without_geometry": 0})
        self.assertEqual([element["id"] for element in other_scope], [3])
        keyed = {element["type"]: element for element in elements}
        self.assertEqual({kind: element["id"] for kind, element in keyed.items()},
                         {"node": 1, "way": 21, "relation": 31})
        self.assertAlmostEqual(keyed["way"]["center"]["lat"], 33.615)
        self.assertAlmostEqual(keyed["relation"]["center"]["lon"], -7.605)
        rows, counts = preview({"elements": elements}, DEFAULT_BBOX)
        self.assertEqual((counts["accepted"], counts["excluded_no_name"]), (2, 1))
        self.assertEqual((rows[0]["name"], rows[0]["address"], rows[0]["phone"]),
                         ("Pharmacie fictive", "Rue fictive", "0000000000"))


if __name__ == "__main__":
    unittest.main()
