"""Ensure persisted Living Field species selection follows canonical crop IDs.

These are inexpensive source/data parity regressions, not browser-rendering tests.
"""
from pathlib import Path

from app.services.crop_lens.registry import CROP_REGISTRY


ROOT = Path(__file__).resolve().parents[2]
CANVAS = ROOT / "apps/web/src/components/living-field/FarmCanvas.tsx"
FIELD_STATE = ROOT / "apps/web/src/components/living-field/fieldState.tsx"


def test_known_crop_visual_ids_match_authoritative_registry():
    source = CANVAS.read_text(encoding="utf-8")
    by_name = {crop.canonical_name: crop for crop in CROP_REGISTRY}
    for name, kind in (
        ("Turmeric", "turmeric"),
        ("Maize", "maize"),
        ("Wheat", "wheat"),
        ("Pearl Millet", "millet"),
        ("Finger Millet", "millet"),
        ("Foxtail Millet", "millet"),
        ("Okra", "okra"),
        ("Rice", "rice"),
        ("Tomato", "tomato"),
    ):
        crop_id = str(by_name[name].crop_id)
        assert f'"{crop_id}": "{kind}"' in source, f"Visual species ID mismatch for {name}"


def test_saved_farm_visuals_do_not_guess_from_plot_labels():
    canvas = CANVAS.read_text(encoding="utf-8")
    field_state = FIELD_STATE.read_text(encoding="utf-8")
    assert 'if (cropId) return CROP_ID_VISUAL_KINDS[cropId.toLowerCase()] ?? "unmodeled";' in canvas
    assert canvas.count("cropKind(plot.cropName ?? plot.label, plot.cropId)") == 2
    assert "cropId: plot.cropId," in field_state


def test_examples_retain_label_based_fallback_only_without_id():
    canvas = CANVAS.read_text(encoding="utf-8")
    assert 'if (/\\b(rice|paddy|oryza sativa)\\b/.test(text)) return "rice";' in canvas
    assert 'if (/\\b(tomato|solanum lycopersicum)\\b/.test(text)) return "tomato";' in canvas
