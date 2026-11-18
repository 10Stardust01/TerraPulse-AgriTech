export type FieldPlot = { id: string; label: string; cropName?: string; cropId?: string };
export type FieldLayout = FieldPlot & { x: number; z: number; index: number };
export type FieldSide = "original" | "alternative";

export const sideColors = { original: "#ffd080", alternative: "#89eaff" };
export const examplePlots: FieldPlot[] = [
  { id: "terrace", label: "Turmeric terrace" },
  { id: "east", label: "East millet" },
  { id: "orchard", label: "Orchard block" },
  { id: "lower", label: "Wheat field" },
  { id: "okra", label: "Okra rows", cropName: "Okra" },
];

export const plotWidth = 24;
export const plotDepth = 18;
export type FieldBounds = {
  minX: number; maxX: number; minZ: number; maxZ: number;
  centerX: number; centerZ: number; width: number; depth: number;
};
/** Visual extents, not surveyed property boundaries or registered acreage. */
export function fieldBounds(layout: FieldLayout[]): FieldBounds {
  const minX = layout.length ? Math.min(...layout.map(p => p.x - plotWidth / 2)) : -plotWidth / 2;
  const maxX = layout.length ? Math.max(...layout.map(p => p.x + plotWidth / 2)) : plotWidth / 2;
  const minZ = layout.length ? Math.min(...layout.map(p => p.z - plotDepth / 2)) : -plotDepth / 2;
  const maxZ = layout.length ? Math.max(...layout.map(p => p.z + plotDepth / 2)) : plotDepth / 2;
  return { minX,maxX,minZ,maxZ,centerX:(minX+maxX)/2,centerZ:(minZ+maxZ)/2,
    width:maxX-minX,depth:maxZ-minZ };
}

export function fieldLayout(plots: FieldPlot[]): FieldLayout[] {
  return plots.map((plot, index) => ({
    ...plot,
    index,
    x: (index % 2 ? 1 : -1) * 14,
    z: Math.floor(index / 2) * 23 - 11.5,
  }));
}
