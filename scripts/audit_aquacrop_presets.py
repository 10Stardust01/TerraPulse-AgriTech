#!/usr/bin/env python3
"""Offline audit of installed AquaCrop-OSPy presets; never enables farm simulations.

No requests, credentials, scraping, or writes to databases. A source parameter
preset is not validated for a TerraPulse C1/C3 farm, cultivar, or climate.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from importlib import import_module
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
from typing import Any

# Curated scientific-name-to-upstream-preset *candidates*, not enabled bindings.
CANDIDATES = {
    "Maize": "Maize",
    "Wheat": "Wheat",
    "Rice": "PaddyRice",
    "Potato": "Potato",
    "Upland Cotton": "Cotton",
    "Tomato": "Tomato",
    "Soybean": "Soybean",
    "Sugarcane": "SugarCane",
    "Sorghum (Jowar)": "Sorghum",
    "Barley": "Barley",
    "Sunflower": "Sunflower",
}
REQUIRED = ("Name", "CCx", "Tbase", "Zmax", "MaturityCD")
SOURCE_URL = "https://github.com/aquacropos/aquacrop/blob/master/aquacrop/entities/crops/crop_params.py"


def summarize(presets: dict[str, Any], installed_version: str) -> dict[str, Any]:
    if not isinstance(presets, dict):
        raise ValueError("Installed AquaCrop parameter catalogue is not a mapping")
    rows = []
    for crop_name, preset_name in CANDIDATES.items():
        preset = presets.get(preset_name)
        missing = [key for key in REQUIRED if not isinstance(preset, dict) or key not in preset]
        valid_name = isinstance(preset, dict) and preset.get("Name") == preset_name
        ready = isinstance(preset, dict) and not missing and valid_name
        fingerprint = hashlib.sha256(
            json.dumps(preset, sort_keys=True, default=str).encode("utf-8")
        ).hexdigest() if isinstance(preset, dict) else None
        rows.append({
            "crop": crop_name,
            "upstreamPreset": preset_name,
            "presetPresent": preset is not None,
            "requiredKeysPresent": not missing,
            "missingKeys": missing,
            "nameMatches": valid_name,
            "presetSha256": fingerprint,
            "auditStatus": "preset_structure_present" if ready else "needs_review",
            "farmSimulationEnabledByAudit": False,
        })
    return {
        "producer": "TerraPulse offline AquaCrop-OSPy preset audit",
        "installedAquaCropVersion": installed_version,
        "upstreamSource": SOURCE_URL,
        "validatedFarmProfiles": 0,
        "farmSimulationEligibilityChanged": False,
        "candidates": rows,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=None)
    args = parser.parse_args()
    try:
        installed_version = version("aquacrop")
        params = getattr(import_module("aquacrop.entities.crops.crop_params"), "crop_params")
    except (PackageNotFoundError, ModuleNotFoundError, ImportError, AttributeError) as exc:
        parser.error("Install AquaCrop-OSPy in the isolated science environment first: " + str(exc))
        return
    result = summarize(params, installed_version)
    rendered = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    if args.output is None:
        print(rendered, end="")
    else:
        if args.output.exists():
            parser.error("Refusing to overwrite an existing report")
        args.output.write_text(rendered, encoding="utf-8")
        print("Created offline preset inventory", args.output)


if __name__ == "__main__":
    main()
