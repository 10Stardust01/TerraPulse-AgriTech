"""Regression tests for safe offline crop identification expansion."""
from uuid import NAMESPACE_URL, uuid5

import pytest

from app.services.crop_lens.registry import CROP_REGISTRY, get_crop_by_id
from app.services.crop_lens.resolver import CropLensResolver, ResolutionStatus

@pytest.mark.parametrize(
    "query,canonical",
    [
        ("paddy", "Rice"),
        ("धान", "Rice"),
        ("tomato", "Tomato"),
        ("आलू", "Potato"),
        ("groundnut", "Groundnut"),
        ("soybean", "Soybean"),
        ("ganna", "Sugarcane"),
        ("banana", "Banana (Musa genus)"),
        ("arhar", "Pigeon Pea (Arhar)"),
        ("capsicum annuum", "Chilli Pepper (Capsicum annuum)"),
        ("brinjal", "Brinjal (Eggplant)"),
        ("jowar", "Sorghum (Jowar)"),
        ("masoor", "Lentil (Masoor)"),
        ("moong", "Green Gram (Mung Bean)"),
        ("sunflower", "Sunflower"),
        ("sesame", "Sesame"),
        ("coriander", "Coriander"),
        ("cumin", "Cumin"),
        ("garlic", "Garlic"),
        ("cauliflower", "Cauliflower"),
        ("cabbage", "Cabbage"),
        ("mango", "Mango"),
        ("papaya", "Papaya"),
        ("coconut", "Coconut"),
        ("sweet potato", "Sweet Potato"),
        ("coffee", "Coffee (Coffea genus)"),
        ("tea", "Tea"),
    ],
)
def test_extended_crop_aliases_identity_only(query: str, canonical: str):
    resolved = CropLensResolver().resolve(query)
    assert resolved.status == ResolutionStatus.EXACT_MATCH
    assert resolved.crop is not None
    assert resolved.crop.canonical_name == canonical
    assert resolved.capability is not None
    assert resolved.capability.selected_engine == "identity/ecology-only"
    assert resolved.capability.supported_outputs == []


def test_mustard_is_not_guessed_as_one_species():
    result = CropLensResolver().resolve("mustard")
    assert result.status == ResolutionStatus.AMBIGUOUS
    assert {x.canonical_name for x in result.candidates} == {"Indian Mustard", "White Mustard"}


def test_pulses_offer_newly_supported_identities_without_faking_science():
    result = CropLensResolver().resolve("pulses")
    assert result.status == ResolutionStatus.AMBIGUOUS
    choices = {x.canonical_name for x in result.candidates}
    assert {"Chickpea (Bengal Gram)", "Green Gram (Mung Bean)", "Pigeon Pea (Arhar)"}.issubset(choices)


def test_new_ids_deterministic_and_prior_id_preserved():
    rice = CropLensResolver().resolve("rice").crop
    assert rice is not None
    assert rice.crop_id == uuid5(NAMESPACE_URL, "urn:terrapulse:crop:oryza sativa")
    assert get_crop_by_id(rice.crop_id) == rice
    turmeric = CropLensResolver().resolve("turmeric").crop
    assert turmeric is not None
    assert str(turmeric.crop_id) == "00000000-0000-0000-0000-000000000003"


def test_crop_names_and_aliases_are_unique():
    assert len(CROP_REGISTRY) == 43
    seen = {}
    for crop in CROP_REGISTRY:
        for label in [crop.canonical_name, crop.scientific_name, *crop.aliases]:
            normal = label.casefold().strip()
            if normal in seen:
                assert seen[normal] == crop.crop_id, f"{label} points to multiple crops"
            seen[normal] = crop.crop_id


def test_unqualified_chilli_requires_confirmation():
    for query in ("chilli", "chili", "chilli pepper", "mirchi", "मिर्च", "ಮೆಣಸಿನಕಾಯಿ"):
        result = CropLensResolver().resolve(query)
        assert result.status == ResolutionStatus.AMBIGUOUS
        assert {c.canonical_name for c in result.candidates} == {
            "Chilli Pepper (Capsicum annuum)", "African Chilli (Capsicum frutescens)"
        }


def test_species_reference_does_not_enable_numeric_science():
    expected = {
        "Rice": "6SZF3", "Tomato": "4Y369", "Potato": "4Y4K6",
        "Groundnut": "G2TD", "Pigeon Pea (Arhar)": "PBHS",
        "Chilli Pepper (Capsicum annuum)": "QT4R",
        "African Chilli (Capsicum frutescens)": "QT6C",
    }
    for name, slug in expected.items():
        crop = next(c for c in CROP_REGISTRY if c.canonical_name == name)
        assert any(ref.source_name == "GBIF"
                   and ref.uri == "https://www.gbif.org/taxon/" + slug
                   for ref in crop.external_references)
        assert crop.selected_engine == "identity/ecology-only"
        assert crop.supported_outputs == []
