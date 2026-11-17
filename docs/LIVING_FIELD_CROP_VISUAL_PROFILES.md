# Living Field: Rice and Tomato Visual Profiles

Two lightweight, self-authored procedural schematics are now attached to
recognized canonical rice (Oryza sativa) and tomato (Solanum lycopersicum)
plot identities. They use instanced Three.js geometry; **no downloaded
copyrighted 3D models** or questionable licenses were added.

- Rice: fine upright stems, narrow leaves, drooping simplified panicles and
  denser field planting.
- Tomato: leafy upright branching silhouette, paired red fruits and more
  spaced plot planting.

These artistic representations are **not crop-growth measurements, phenology
predictions, cultivar identification, irrigation evidence, or yield outputs**.
Plant height, spacing, fruit size and root depths are illustrative scene
geometry. Only already supported C3 canopy fraction adjusts visible coverage.
An unsupported crop still uses the clearly unmodeled scene path, not maize.

Botanical morphology references used to inform the original schematic:
- Rice: https://labs.plb.ucdavis.edu/rost/rice/Stems/external1.html
- Tomato: https://www.pubs.ext.vt.edu/SPES/spes-508/spes-508.html
- Tomato: https://cbseacademic.nic.in/web_material/publication/cbse/36BasicHorticulture-I-XI.pdf

Next visual acceptance: run TypeScript/build, desktop and mobile browser
scenes for persisted Rice/Tomato plots, check root/cutaway camera and
instancing. No runtime screenshot verification is claimed by this commit.


## Canonical crop ID mapping

Saved farm plots now pass the authoritative `Plot.cropId` to Living Field
instead of relying on mutable labels such as “Maize north plot”.
The existing stable IDs map turmeric, maize, wheat, the three millets
(illustrative shared millet geometry), and okra. Deterministic UUIDv5
IDs map rice and tomato to their dedicated schematic geometry.

Unknown or unmodeled **persisted crop IDs stay unmodeled even if a
user-given plot label resembles a different crop**. Example-field scenes
without crop IDs retain their explicit demonstration name fallback.

The mapping is a presentation decision, not simulation eligibility.
Known identity-only crops do not suddenly gain science capabilities.
