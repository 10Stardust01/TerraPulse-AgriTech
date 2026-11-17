#!/usr/bin/env python3
"""Review authoritative GBIF name matches without scraping or changing the registry.

Only the documented GBIF species/match REST API is called. No API key is needed.
Maximum 25 records per run, one request per second, bounded retries for 429s.
A 'match' in this report is not approval of agronomic model parameters.
Run in the repository's existing Python API environment:
    python scripts/verify_crop_taxonomy.py --limit 20 --output crop-review.json
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.services.crop_lens.registry import CROP_REGISTRY  # noqa: E402

USER_AGENT = "TerraPulseAgriTech-TaxonomyReview/1.0 (https://github.com/10Stardust01/TerraPulse-AgriTech)"
BASE = "https://api.gbif.org/v1/species/match"


def lookup(scientific_name: str) -> dict:
    request = Request(
        BASE + "?" + urlencode({"name": scientific_name, "strict": "true"}),
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    for attempt in range(2):
        try:
            with urlopen(request, timeout=12) as result:
                return json.load(result)
        except HTTPError as error:
            if error.code == 429 and attempt == 0:
                delay = error.headers.get("Retry-After", "5")
                time.sleep(min(30, max(5, int(delay) if delay.isdecimal() else 5)))
                continue
            raise
    raise RuntimeError("GBIF lookup exhausted")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=15, help="At most 25 crops per invocation")
    parser.add_argument("--offset", type=int, default=0)
    parser.add_argument("--output", type=Path, default=None)
    args = parser.parse_args()
    if not 1 <= args.limit <= 25 or args.offset < 0:
        parser.error("limit must be 1..25 and offset nonnegative")
    selected = CROP_REGISTRY[args.offset : args.offset + args.limit]
    rows = []
    for index, crop in enumerate(selected):
        if index:
            time.sleep(1.0)
        try:
            value = lookup(crop.scientific_name)
            candidate = value.get("canonicalName", "")
            matched = (
                value.get("matchType") == "EXACT"
                and candidate.casefold() == crop.scientific_name.casefold()
                and value.get("confidence", 0) >= 95
            )
            rows.append({
                "cropId": str(crop.crop_id),
                "label": crop.canonical_name,
                "query": crop.scientific_name,
                "candidateScientificName": value.get("scientificName"),
                "candidateCanonicalName": candidate,
                "taxonKey": value.get("usageKey"),
                "rank": value.get("rank"),
                "matchType": value.get("matchType"),
                "confidence": value.get("confidence"),
                "reviewStatus": "candidate_match_manual_review_required" if matched else "unresolved_manual_review_required",
                "source": "https://www.gbif.org/",
            })
        except (HTTPError, URLError, TimeoutError, ValueError, OSError) as error:
            rows.append({
                "cropId": str(crop.crop_id), "query": crop.scientific_name,
                "reviewStatus": "unavailable_manual_review_required",
                "error": type(error).__name__,
            })
    result = {"provider": "GBIF documented species/match API", "automaticApproval": False, "records": rows}
    rendered = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        if args.output.exists():
            parser.error("output already exists; choose another file to avoid overwriting reviews")
        args.output.write_text(rendered, encoding="utf-8")
        print("Wrote taxonomy review to", args.output)
    else:
        print(rendered, end="")


if __name__ == "__main__":
    main()
