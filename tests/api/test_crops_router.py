from app.main import app
from fastapi.testclient import TestClient

client = TestClient(app)


def test_get_crop_catalog():
    response = client.get("/api/v1/crops")
    assert response.status_code == 200
    payload = response.json()
    assert payload["contractVersion"] == "1.0"
    assert "data" in payload
    assert "crops" in payload["data"]
    assert payload["data"]["total"] >= 5


def test_resolve_crop_exact():
    response = client.get("/api/v1/crops/resolve", params={"q": "haldi"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["contractVersion"] == "1.0"
    data = payload["data"]
    assert data["status"] == "exact_match"
    assert data["crop"]["canonicalName"] == "Turmeric"
    assert data["capability"]["selectedEngine"] == "FAO-56"
    assert data["capability"]["contractVersion"] == "1.0"


def test_resolve_okra_identity_crop():
    response = client.get("/api/v1/crops/resolve", params={"q": "okra"})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "exact_match"
    assert data["crop"]["canonicalName"] == "Okra"
    assert data["capability"]["selectedEngine"] == "identity/ecology-only"


def test_resolve_crop_ambiguous():
    response = client.get("/api/v1/crops/resolve", params={"q": "millet"})
    assert response.status_code == 200
    payload = response.json()
    data = payload["data"]
    assert data["status"] == "ambiguous"
    assert data["crop"] is None
    assert len(data["candidates"]) >= 2


def test_resolve_crop_not_found():
    response = client.get("/api/v1/crops/resolve", params={"q": "fictional_plant"})
    assert response.status_code == 404


def test_resolve_crop_allow_unsupported():
    response = client.get(
        "/api/v1/crops/resolve",
        params={"q": "Dragon Fruit", "allow_unsupported": True, "scientific_name": "Selenicereus undatus"},
    )
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "unsupported_off_catalogue"
    assert data["capability"]["selectedEngine"] == "identity/ecology-only"
    assert data["capability"]["supportedOutputs"] == []


def test_get_crop_capability_by_id():
    turmeric_id = "00000000-0000-0000-0000-000000000003"
    response = client.get(f"/api/v1/crops/{turmeric_id}/capability")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["contractVersion"] == "1.0"
    assert data["cropId"] == turmeric_id
    assert data["selectedEngine"] == "FAO-56"


def test_get_crop_capability_not_found():
    random_id = "00000000-0000-0000-0000-999999999999"
    response = client.get(f"/api/v1/crops/{random_id}/capability")
    assert response.status_code == 404


def test_catalogue_expansion_includes_new_identity_only_crops():
    response = client.get("/api/v1/crops")
    assert response.status_code == 200
    rows = response.json()["data"]["crops"]
    assert len(rows) == 43
    rice = next(row for row in rows if row["canonicalName"] == "Rice")
    assert rice["selectedEngine"] == "identity/ecology-only"
    assert rice["supportedOutputs"] == []


def test_resolve_paddy_from_expanded_offline_catalogue():
    response = client.get("/api/v1/crops/resolve", params={"q": "paddy"})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "exact_match"
    assert data["crop"]["canonicalName"] == "Rice"
    assert data["capability"]["selectedEngine"] == "identity/ecology-only"


def test_mustard_requires_species_selection():
    response = client.get("/api/v1/crops/resolve", params={"q": "mustard"})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "ambiguous"
    assert {row["canonicalName"] for row in data["candidates"]} == {"Indian Mustard", "White Mustard"}


def test_chilli_resolution_is_ambiguous():
    response = client.get("/api/v1/crops/resolve", params={"q": "mirchi"})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["status"] == "ambiguous"
    assert {c["canonicalName"] for c in data["candidates"]} == {
        "Chilli Pepper (Capsicum annuum)", "African Chilli (Capsicum frutescens)"
    }



def test_crop_catalog_separates_declared_engine_from_trusted_farm_binding():
    rows = client.get("/api/v1/crops").json()["data"]["crops"]
    by_name = {item["canonicalName"]: item for item in rows}
    assert by_name["Turmeric"]["farmProfileStatus"] == "profile_bound"
    assert "provisional" in by_name["Turmeric"]["farmProfileNote"]
    assert by_name["Wheat"]["selectedEngine"] == "AquaCrop"
    assert by_name["Wheat"]["farmProfileStatus"] == "reference_only"
    for name in ("Maize", "Pearl Millet", "Finger Millet", "Chickpea (Bengal Gram)"):
        assert by_name[name]["farmProfileStatus"] == "unbound", name
    for name in ("Rice", "Okra", "Tomato", "Upland Cotton"):
        assert by_name[name]["farmProfileStatus"] == "identity_only", name


def test_resolution_exposes_same_science_profile_status_as_catalogue():
    catalogue = client.get("/api/v1/crops").json()["data"]["crops"]
    for query, canonical in (("haldi", "Turmeric"), ("wheat", "Wheat"),
                             ("maize", "Maize"), ("paddy", "Rice")):
        matched = client.get("/api/v1/crops/resolve", params={"q": query})
        assert matched.status_code == 200
        crop = matched.json()["data"]["crop"]
        assert crop["canonicalName"] == canonical
        assert crop["farmProfileStatus"] == next(
            row["farmProfileStatus"] for row in catalogue if row["canonicalName"] == canonical
        )
        assert crop["farmProfileNote"]
