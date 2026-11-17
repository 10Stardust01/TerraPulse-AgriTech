"""Prepare self-hosted CC0 PBR maps from Poly Haven's documented file API.

Usage: python scripts/prepare_field_materials.py [--source-dir PATH]
The optional cache contains <asset>.json and <asset>_<channel>.jpg.
Only the nine selected 1K files are fetched; runtime never calls the API.
"""
import argparse
import hashlib
import json
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/web/public/field"
MATERIALS = {"brown_mud_03": "brown-mud", "grass_path_2": "meadow", "gravel_floor": "gravel-path"}
CHANNELS = {"Diffuse": "albedo", "Rough": "roughness", "nor_gl": "normal"}


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "TerraPulse-asset-preparation/1.0"}), timeout=60) as response:
        return response.read()


def prepare(cache=None):
    assets = {}
    for asset, prefix in MATERIALS.items():
        metadata_url = f"https://api.polyhaven.com/files/{asset}"
        metadata = json.loads((cache / f"{asset}.json").read_bytes() if cache else fetch(metadata_url))
        for channel, role in CHANNELS.items():
            source = metadata[channel]["1k"]["jpg"]
            data = (cache / f"{asset}_{channel}.jpg").read_bytes() if cache else fetch(source["url"])
            if hashlib.md5(data).hexdigest() != source["md5"]:
                raise ValueError(f"Publisher checksum mismatch: {asset}/{channel}")
            image = Image.open(BytesIO(data)).convert("RGB")
            image = image.resize((512, 512), Image.Resampling.LANCZOS)
            filename = f"{prefix}-{role}.webp"
            # Linear data maps keep lossless channel values after downsampling.
            image.save(OUT / filename, "WEBP", lossless=role != "albedo", quality=82, method=6)
            derivative = (OUT / filename).read_bytes()
            assets[filename] = {
                "asset": asset, "kind": role, "license": "CC0-1.0",
                "sourcePage": f"https://polyhaven.com/a/{asset}",
                "licenseUrl": "https://polyhaven.com/license",
                "metadataUrl": metadata_url, "sourceUrl": source["url"],
                "sourceMd5": source["md5"], "sourceSha256": hashlib.sha256(data).hexdigest(),
                "sha256": hashlib.sha256(derivative).hexdigest(), "bytes": len(derivative),
                "size": [512, 512], "colorSpace": "sRGB" if role == "albedo" else "linear",
                "remoteRuntimeDependency": False,
            }
    manifest = {"schemaVersion": 1, "publisher": "Poly Haven", "licenseVerifiedOn": "2026-11-17",
                "processing": "Pillow Lanczos to 512px; WebP quality 82 albedo, lossless data maps",
                "assets": assets}
    (OUT / "PBR_MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(assets)} maps, {sum(row['bytes'] for row in assets.values()):,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path)
    prepare(parser.parse_args().source_dir)
