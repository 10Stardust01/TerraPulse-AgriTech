# Offline AquaCrop preset audit

Usage from the checked-out feature branch:

```bash
python scripts/audit_aquacrop_presets.py --output aquacrop-preset-review.json
```

Requires the **existing** AquaCrop-OSPy installation. No network request,
paid service, trial, authentication, database access or farm writes are used.
Do not store private farm data here. If the output path exists, the script
refuses to overwrite it.

The audit checks a small set of candidate upstream preset names and core
parameter structure, and fingerprints the preset dictionaries with SHA-256.
It records the installed package version. No parameters are silently copied
to TerraPulse's source registry.

A "preset_structure_present" status does not mean the crop is supported for
farm simulations. To enable one, the scientific team must validate the
upstream dataset provenance, version, planting and soil assumptions, weather
date series, C1/C3/C8 projections, quantitative outputs, deterministic
regressions and representative real farm inputs. The trusted Developer A
crop-binding gate remains unchanged. The original Tunis wheat reference
test is not evidence of local wheat yield accuracy.

Official source: https://github.com/aquacropos/aquacrop
Preset definitions: https://github.com/aquacropos/aquacrop/blob/master/aquacrop/entities/crops/crop_params.py
