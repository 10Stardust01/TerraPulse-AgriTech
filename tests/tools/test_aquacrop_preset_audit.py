"""Check preset discovery without installing or executing AquaCrop."""
from scripts.audit_aquacrop_presets import CANDIDATES, REQUIRED, summarize


def sample(name: str) -> dict:
    return {"Name": name, "CCx": 0.9, "Tbase": 5, "Zmax": 1.2, "MaturityCD": 110}


def test_preset_audit_is_an_inventory_not_a_simulator():
    report = summarize({"Maize": sample("Maize"), "PaddyRice": sample("PaddyRice")}, "3.1.0")
    assert report["farmSimulationEligibilityChanged"] is False
    assert report["validatedFarmProfiles"] == 0
    maize = next(x for x in report["candidates"] if x["crop"] == "Maize")
    assert maize["auditStatus"] == "preset_structure_present"
    assert maize["presetSha256"]
    assert maize["farmSimulationEnabledByAudit"] is False
    wheat = next(x for x in report["candidates"] if x["crop"] == "Wheat")
    assert wheat["presetPresent"] is False
    assert wheat["auditStatus"] == "needs_review"


def test_missing_preset_field_or_wrong_name_is_rejected():
    incomplete = sample("Potato")
    del incomplete[REQUIRED[0]]
    mismatched = sample("WrongName")
    report = summarize({"Potato": incomplete, "Cotton": mismatched}, "3.1.0")
    potato = next(x for x in report["candidates"] if x["crop"] == "Potato")
    cotton = next(x for x in report["candidates"] if x["crop"] == "Upland Cotton")
    assert "Name" in potato["missingKeys"]
    assert potato["auditStatus"] == "needs_review"
    assert cotton["nameMatches"] is False
    assert cotton["auditStatus"] == "needs_review"


def test_audit_is_deterministic_and_covers_expected_candidates():
    presets = {"Maize": sample("Maize")}
    one = summarize(presets, "3.1.0")
    two = summarize(presets, "3.1.0")
    assert one == two
    assert len(one["candidates"]) == len(CANDIDATES)



def test_extended_aquacrop_preset_candidates_are_audited_not_enabled():
    expected = {
        "Maize": "Maize", "Wheat": "Wheat", "Rice": "PaddyRice",
        "Potato": "Potato", "Upland Cotton": "Cotton",
        "Tomato": "Tomato", "Soybean": "Soybean", "Sugarcane": "SugarCane",
        "Sorghum (Jowar)": "Sorghum", "Barley": "Barley", "Sunflower": "Sunflower",
    }
    assert CANDIDATES == expected
    report = summarize({name: sample(name) for name in expected.values()}, "3.1.0")
    assert len(report["candidates"]) == 11
    assert all(item["auditStatus"] == "preset_structure_present" for item in report["candidates"])
    assert all(item["farmSimulationEnabledByAudit"] is False for item in report["candidates"])
