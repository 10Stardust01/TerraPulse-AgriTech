# Living Field asset materialization — November 2026

## Implemented

Four self-contained original SVG assets now ship with the web app at
`apps/web/public/field`: **loam, meadow, gravel path and cutout grass blades**.
They render as textured WebGL surfaces, with `SRGBColorSpace` for color
maps; loam combines with the previously verified Poly Haven CC0
`brown-mud-normal.webp` normal map. Ground and path textures repeat
to prevent stretching. Grass uses two crossed, alpha-tested planes
per tuft, drawn with instancing; reduced-quality mode stays at 80 tufts.

SVG 512×512 assets use deterministic shapes, a flat repeat-safe base
and tile-stitched noise filters; no runtime call to Poly Haven, ambientCG or an LLM. The SVGs
are authored project assets, **not photoscanned photographic PBR sets**,
so do not claim a photorealistic material library is finished.

## Why not directly fetch photographs at runtime?

A disconnected or throttled remote texture host must not break a
farmer's 3D workspace. Standalone CC0 source files from Poly Haven
or ambientCG remain a future quality upgrade through a controlled,
cached, optimized build-time ingestion process. Never hotlink remote
high-resolution images in production, silently enable commercial
licensing, or depend on a paid/trial API.

## Provenance / limitations

- Source and license: original TerraPulse SVG graphics, stored in Git.
- Existing Poly Haven normal map: see
  `apps/web/public/field/ATTRIBUTION.md`; CC0 with source checksum.
- Scientific state remains separate: no wet/dry appearance is inferred
  from generic ground textures. Authoritative branch/date canopy fraction
  still controls available canopy geometry.
- Build target: R3F and Three.js; no new dependencies.

## Acceptance still required

Run `npm run typecheck:web`, `npm run lint:web`,
`npm run build:web`, Python tests, and desktop/mobile browser runs
including the soil cutaway and reduced-quality toggle.
Check SVG filter rasterization in Chromium/Safari/WebGL: if a device
rejects an SVG material, replace it with a pre-rasterized local
WebP/PNG derivative rather than shipping a broken scene.

## Local asset manifest

`apps/web/public/field/ASSET_MANIFEST.json` records each authored asset's
role, type, provenance and offline-loading property. It is intentionally
small and does not claim the source SVGs are photographic PBR materials.
