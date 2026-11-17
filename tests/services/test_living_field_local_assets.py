"""Minimal source-integrity tests for the local Living Field asset bundle.

These verify referenced local resources and XML structure. Rendering fidelity
requires a browser test on desktop and mobile.
"""
from pathlib import Path
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "apps/web/public/field"
CANVAS = ROOT / "apps/web/src/components/living-field/FarmCanvas.tsx"

ASSETS = ("loam-color.svg", "meadow-color.svg", "gravel-path-color.svg", "grass-cutout.svg")
MANIFEST = PUBLIC / "ASSET_MANIFEST.json"


def test_terrain_asset_bundle_is_local_valid_svg():
    for name in ASSETS:
        path = PUBLIC / name
        assert path.is_file(), name
        assert path.stat().st_size < 50_000, f"Unexpected large asset: {name}"
        root = ET.parse(path).getroot()
        assert root.tag == "{http://www.w3.org/2000/svg}svg"
        assert root.attrib["width"] == "512"
        assert root.attrib["height"] == "512"


def test_r3f_scene_uses_local_materials_and_existing_cc0_normal_map():
    code = CANVAS.read_text(encoding="utf-8")
    for filename in ASSETS + ("brown-mud-normal.webp",):
        assert f"field/{filename}" in code
    assert "map={meadowMap}" in code
    assert "map={pathMap}" in code
    assert code.count("map={loamMap}") == 2
    assert "alphaTest={0.42}" in code
    assert "count * 2" in code
    assert "SRGBColorSpace" in code


def test_asset_usage_is_not_conflated_with_model_outputs():
    code = CANVAS.read_text(encoding="utf-8")
    assert "showMoisture && illustrative &&" in code
    assert 'if (cropId) return CROP_ID_VISUAL_KINDS[cropId.toLowerCase()] ?? "unmodeled";' in code


def test_local_asset_manifest_and_total_budget():
    entries = json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert entries["schemaVersion"] == 1
    assert set(entries["assets"]) == set(ASSETS)
    assert sum((PUBLIC / name).stat().st_size for name in ASSETS) < 100_000
    for name in ASSETS:
        row = entries["assets"][name]
        assert row["source"] == "self-authored-terrapulse"
        assert row["remoteRuntimeDependency"] is False
        assert row["kind"] in ("color", "alpha-cutout")
