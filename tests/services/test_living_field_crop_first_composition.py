"""Source invariants for crop-first Living Field (browser QA remains required)."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
C=(ROOT/"apps/web/src/components/living-field/FarmCanvas.tsx").read_text()
L=(ROOT/"apps/web/src/components/living-field/fieldLayout.ts").read_text()

def test_no_ornamental_buildings_or_mountains():
    assert "new PlaneGeometry(420, 420" not in C
    assert "function Farmhouse(" not in C and "function Barn(" not in C
    assert "function Tractor(" not in C and "function Windmill(" not in C
    assert "Math.min(1, outside / 26)" in C

def test_crop_first_composition_and_provenance():
    assert "export function fieldBounds(layout: FieldLayout[])" in L
    assert "bounds.width / aspect" in C
    assert "showPaths={props.illustrative === true}" in C
    assert "{props.illustrative && <PumpStation bounds={bounds} />}" in C
    assert "showMoisture && illustrative &&" in C
    assert "canopyFraction={selected.id === plot.id ? props.canopyFraction : undefined}" in C
