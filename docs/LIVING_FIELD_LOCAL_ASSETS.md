# Living Field materials and validation — 2026-11-17

The active terrain materials are photographic CC0 Poly Haven Brown Mud 03,
Grass Path 2 and Gravel Floor. Nine 512px WebP maps total 2,478,232 bytes:
three albedos, three roughness maps and three OpenGL normal maps.
All ship in apps/web/public/field; no remote API is used at runtime.
The original grass-cutout SVG still supplies instanced, alpha-tested tufts.
The three authored SVG ground tiles are retained but superseded in the renderer.
ASSET_MANIFEST.json describes those originals; PBR_MANIFEST.json describes
active photographic material sets.

## Acquisition and provenance

The restricted local environment failed DNS resolution for api.polyhaven.com;
direct network access outside that restriction returned HTTP 200. The web
reader separately returned an internal error for the API. Neither failure
proved the provider files were unavailable.

Using the documented /files/{asset} endpoint with a TerraPulse user agent,
nine selected 1K JPEG sources were downloaded from publisher-provided URLs.
Every source matched its publisher MD5 before conversion. Source and derivative
SHA256 values, exact URLs, processing, dimensions and byte sizes are versioned
in PBR_MANIFEST.json. The publisher license page was read directly and confirms
CC0, including modification and redistribution.

Run python scripts/prepare_field_materials.py to reproduce acquisition and
conversion. --source-dir PATH supports a cached download. Pillow resizes with
Lanczos, writes quality-82 WebP albedo and lossless WebP data maps. Albedo is
sRGB; roughness and normals stay linear. All channels share material UV repeats.

## Browser acceptance

/field-preview mounts the existing LivingFieldScene/FarmCanvas with eight
explicit example plots. It never fetches or writes farm records. This is an
isolated visual acceptance route, not a forecast or live farm workspace.

Chromium desktop (1440×1000) and mobile viewport (390×844) checks exercised
the farm scene, soil section, plot selection, reduced detail, root and
illustrative moisture toggles, depth slider and 2D map. The observed page
asset inventory contained all nine WebP maps and the grass-cutout SVG.
No scene-route console errors or warnings were recorded; there was no mobile
horizontal overflow. Physical phone, Safari and WebKit coverage are unverified.

The browser exposed a cutaway bug: volumetric geometry hid enabled roots.
Roots now render as a section annotation over the cut face and were visibly
verified on desktop and mobile. Layers, roots and example moisture remain
schematic. Real farm scenes still suppress unsupported moisture bands.
Crop geometry remains original procedural geometry, not a downloaded
photorealistic crop-model library.

## Local checks

- npm ci --no-fund: passed, 206 packages installed.
- typecheck:web, lint:web and build:web: passed.
- Main Python suite: 311 passed, 3 skipped.
- Separate science suite: 98 passed, 23 skipped (optional engine coverage).
- Build retains warnings for JavaScript chunks over 500KB.
- Install audit reports 5 moderate and 5 high dependency advisories;
  this material change does not assert those existing advisories are fixed.

## Independent deployment

terrapulse-private-preview is a separate Vercel Hobby project linked to the
private 10Stardust01/TerraPulse-AgriTech repository, rooted at apps/web, Node 24.
The nested apps/web/vercel.json defines SPA fallback without Python functions,
database credentials, cron jobs or subscriptions. Repository-root production
configuration is unchanged. Saved-farm/backend flows are not connected here.

The bootstrap build at efff663 exposed an inherited root command executing
from the web directory (Missing script: build:web). The nested configuration
resolves that conflict. See the final deployment result for commit and status.
The existing original Vercel project is not a target of this work.
