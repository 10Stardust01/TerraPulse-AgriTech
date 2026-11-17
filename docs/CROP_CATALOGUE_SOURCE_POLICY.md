# Crop identity expansion — provenance and safety

## Scope of this slice

The existing 10 registered crops retain their UUIDs and existing science gates.
An additional 33 common Indian crop identities are available offline for
onboarding and alias resolution. Their identifiers are deterministic UUIDv5
values based on the scientific name; no migrations or network access are
needed to register their plots. The new records are **identity/ecology-only**:
no yield, irrigation, canopy, ET or water-stress calculations are enabled.
This is not a claim of validated species/cultivar identification.

The crop registry deliberately separates three levels:
1. **Identity candidate** — scientific name and editorial aliases.
2. **Taxonomic verification** — accepted GBIF/AGROVOC reference and manual review.
3. **Farm modelling eligibility** — independently validated FAO-56 / AquaCrop
   profile + appropriate weather, soil, planting date and management inputs.

Adding a name or an AquaCrop-OSPy default does NOT upgrade levels 2 or 3.

## Documented free sources

- **FAO AGROVOC:** https://aims.fao.org/standards/agrovoc/access-agrovoc
  SKOSMOS API / SPARQL / official data releases. Attribution and language
  provenance are essential: rights for Hindi/Kannada/other non-FAO language
  labels may rest with third-party institutions. We have NOT imported a bulk
  multilingual AGROVOC dump. Seed labels are small editorial terms pending
  review; never imply all come from FAO.
- **GBIF:** https://techdocs.gbif.org/en/openapi/
  Use its documented `/v1/species/match` API, not `www.gbif.org` scraping.
  `scripts/verify_crop_taxonomy.py` generates a manually reviewed report
  and has a conservative 25-record batch limit, 1 request/second, User-Agent,
  bounded timeout and a single 429 retry. Reports are never automatically
  promoted into the canonical registry.
- **FAO ECOCROP (GAEZ):** https://www.fao.org/land-water/resources/tools/databases/ecocrop/en/
  Descriptors can support ecological interpretation *when access, provenance
  and re-use terms are verified*. The old database was discontinued; no
  live or bulk ECOCROP importer is claimed.
- **FAO-56:** https://www.fao.org/4/X0490E/X0490E00.htm
  Crop coefficients must be reconciled with the actual scientific model
  interface, stage duration, climate and calibrated capability.
- **AquaCrop-OSPy:** https://pypi.org/project/aquacrop/
  Existing parameter presets do not establish local farm-yield accuracy,
  validated C1/C3 integration, or permission to output a prediction.

## Assets without payments or trial periods

- **Poly Haven:** https://polyhaven.com/license (assets CC0).
  Live public API: https://polyhaven.com/our-api — free, but requires a
  distinctive User-Agent and visible Poly Haven credit when using live API.
  Existing Living Field soil normal map attribution is under
  `apps/web/public/field/ATTRIBUTION.md`.
- **ambientCG:** https://ambientcg.com/ — CC0 materials.
- Preserve the React Three Fiber renderer, instance vegetation and optimize
  downloaded models before commit. Do not use unclear licenses or add
  unverified species-specific models. The current unmodeled state is
  intentional for crops without bespoke 3D geometry.

## Operational boundaries

- No paid services, no trial accounts, no credit-card dependencies.
- No scraping GitHub or provider websites; use documented APIs at conservative
  rates, with backoff, and cache reviewed data offline.
- Never claim an unverified botanical identity or present generic geometry as
  a species model. No invented agronomic parameters.
- New identities can be registered, but simulation remains explicitly blocked
  until a trusted profile has been implemented and tested.
- The original GitHub repository, its `main`, production environment and
  saved farms are unaffected. All work stays on the independent completion
  feature branch.

## Initial individually checked taxon references
Direct GBIF accepted-taxon links were located for seven species: rice,
tomato, potato, groundnut, pigeon pea, Capsicum annuum and
Capsicum frutescens. They are traceable source links, not bulk API
verification results or evidence of local crop/variety accuracy.
Automatic use of taxon links for simulation is forbidden.

Generic chilli/mirchi labels now require species confirmation. The existing
Capsicum annuum identity remains stable for existing farm records; the new
Capsicum frutescens identity is separate.

## Living Field scientific visualization boundary

The illustrative example explicitly opts into schematic water bands and
branch-specific wet/dry visual effects. Real saved farm runs do not show
water-table bands when the simulation merely supplies root-zone storage
in millimeters. Canopy geometry still follows a stored valid C3 canopy
fraction when available. Plot layout, anatomy and soil layers remain schematic.
Never infer water-table elevation from soil-water storage (mm).
