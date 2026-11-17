# Living Field texture provenance

## Photographic PBR materials verified 2026-11-17

The active ground materials are 512px derivatives of Poly Haven's
[Brown Mud 03](https://polyhaven.com/a/brown_mud_03),
[Grass Path 2](https://polyhaven.com/a/grass_path_2), and
[Gravel Floor](https://polyhaven.com/a/gravel_floor).
Poly Haven licenses its assets under [CC0](https://polyhaven.com/license),
including redistribution and modification. Each material has albedo,
roughness and OpenGL normal channels. `PBR_MANIFEST.json` records the exact
publisher download URLs, verified source MD5 and SHA256, derivative SHA256,
sizes, color spaces and processing. `scripts/prepare_field_materials.py`
reproduces the conversion from the documented public file API.
All maps are self-hosted; no provider API is called at runtime.

The original SVG ground tiles below are retained as authored source assets;
the active renderer now uses the photographic PBR sets instead. The original
grass silhouette remains in use. These surfaces are visual dressing and do
not imply measured farm soil, moisture or crop condition.

- `brown-mud-normal.webp` is a 512 px WebP derivative of the OpenGL normal map from [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) by Rob Tuytel, distributed by Poly Haven under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- [Publisher's 1K JPEG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brown_mud_03/brown_mud_03_nor_gl_1k.jpg) verified against the publisher's MD5 `97e4449786551a25c69587a864be6eb3`.

The texture depicts a generic soil surface. It is independent of the farm's SoilGrids data.

## Original self-contained TerraPulse assets (November 2026)

- `loam-color.svg`: 512×512 tileable fractual mineral-noise and grain albedo for cultivated field surfaces.
- `meadow-color.svg`: 512×512 outdoor ground vegetation albedo.
- `gravel-path-color.svg`: 512×512 stone/soil path albedo.
- `grass-cutout.svg`: 512×512 original transparent foliage silhouette for crossed, alpha-clipped instanced tufts.

These four assets are *originally authored for TerraPulse*, not downloaded from external sites; they require no paid API, trial, data plan or third-party licensing. They are rendered from local project files, not remote texture URLs. The existing Poly Haven normal map and its CC0 provenance above remain unchanged. All ground materials and plant cards are **schematic visual dressing**; do not infer field conditions, growth, observed crop color, or soil hydrology from their appearance.
