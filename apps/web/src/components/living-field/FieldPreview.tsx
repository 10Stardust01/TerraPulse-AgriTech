import { useState } from "react";
import { LivingFieldScene, examplePlots } from "./LivingFieldScene";

const plots = [
  ...examplePlots,
  { id: "maize", label: "Maize rows", cropName: "Maize" },
  { id: "rice", label: "Rice rows", cropName: "Rice" },
  { id: "tomato", label: "Tomato rows", cropName: "Tomato" },
];

/** Standalone visual acceptance route. Never loads or writes farm records. */
export function FieldPreview() {
  const [plotId, setPlotId] = useState(plots[0].id);
  const [reduced, setReduced] = useState(false);
  return <main style={{ maxWidth: 1440, margin: "0 auto", padding: "24px 16px" }}>
    <p className="eyebrow">Living Field · Visual preview</p>
    <h1>Explore the example field</h1>
    <p>Example plots and schematic plants. These textures do not represent measured soil or crop conditions.</p>
    <label style={{ display: "block", margin: "16px 0" }}>
      <input type="checkbox" checked={reduced} onChange={(event) => setReduced(event.target.checked)} /> Reduced detail
    </label>
    <LivingFieldScene plots={plots} plotId={plotId} onSelectPlot={setPlotId} date="Example scene"
      reduced={reduced} original={{ side: "original", label: "Example field", illustrative: true,
        description: "Soil, meadow and gravel surfaces with locally stored CC0 materials. No live farm data is connected." }} />
  </main>;
}
