import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import { FieldBounds, FieldLayout, FieldSide, fieldBounds, plotDepth, plotWidth, sideColors } from "./fieldLayout";

type ViewMode = "farm" | "soil";
type CameraView = "overview" | "focus" | "ground";
type CropKind = "maize" | "wheat" | "rice" | "tomato" | "turmeric" | "millet" | "orchard" | "okra" | "unmodeled";

type Props = {
  layout: FieldLayout[];
  selected: FieldLayout;
  side: FieldSide;
  reduced: boolean;
  mode: ViewMode;
  showRoots: boolean;
  showMoisture: boolean;
  soilDepth: number;
  canopyFraction?: number;
  illustrative?: boolean;
  cameraCommand: { view: CameraView; revision: number };
  onSelect: (id: string) => void;
  onUnavailable: () => void;
};

const hash = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Canonical IDs drive persisted-farm geometry. Labels are for illustrative examples only.
 * Existing curated crop UUIDs are never remapped; new UUIDv5 crop identities are stable.
 * Crops without species-specific geometry intentionally render as unmodeled.
 */
const CROP_ID_VISUAL_KINDS: Readonly<Record<string, CropKind>> = {
  "00000000-0000-0000-0000-000000000003": "turmeric",
  "00000000-0000-0000-0000-000000000010": "maize",
  "00000000-0000-0000-0000-000000000020": "wheat",
  "00000000-0000-0000-0000-000000000031": "millet",
  "00000000-0000-0000-0000-000000000032": "millet",
  "00000000-0000-0000-0000-000000000033": "millet",
  "00000000-0000-0000-0000-000000000060": "okra",
  "3385c9da-85f7-514a-a091-9e1a3198c501": "rice",
  "a08625b8-3988-540a-9415-19043c72781a": "tomato",
};

export function cropKind(label: string, cropId?: string): CropKind {
  // Do not infer a persisted farm crop from a mutable display name.
  if (cropId) return CROP_ID_VISUAL_KINDS[cropId.toLowerCase()] ?? "unmodeled";
  const text = label.toLowerCase();
  if (text.includes("maize") || text.includes("corn")) return "maize";
  if (text.includes("wheat")) return "wheat";
  if (/\b(rice|paddy|oryza sativa)\b/.test(text)) return "rice";
  if (/\b(tomato|solanum lycopersicum)\b/.test(text)) return "tomato";
  if (text.includes("turmeric") || text.includes("haldi")) return "turmeric";
  if (text.includes("orchard")) return "orchard";
  if (text.includes("millet")) return "millet";
  if (/\b(okra|bhindi|abelmoschus esculentus)\b/.test(text)) return "okra";
  return "unmodeled";
}

/** Subtle edge relief; no exaggerated or unsupported mountain terrain. */
function terrainHeight(x: number, z: number, b: FieldBounds) {
  const outside = Math.max(b.minX - 7 - x, x - b.maxX - 7, b.minZ - 7 - z, z - b.maxZ - 7, 0);
  return Math.min(1, outside / 26) * Math.max(0,
    0.38 + 0.14 * Math.sin(x * 0.075 + z * 0.052) + 0.11 * Math.cos(z * 0.11 - x * 0.035));
}

const maizeStalk = new CylinderGeometry(0.055, 0.085, 2.7, 6);
maizeStalk.translate(0, 1.35, 0);
const maizeLeafA = new PlaneGeometry(0.95, 1.7);
maizeLeafA.translate(0, 0.7, 0);
maizeLeafA.rotateZ(-0.7);
maizeLeafA.rotateX(0.4);
maizeLeafA.translate(0.08, 1.05, 0);
const maizeLeafB = new PlaneGeometry(0.95, 1.7);
maizeLeafB.translate(0, 0.7, 0);
maizeLeafB.rotateZ(0.7);
maizeLeafB.rotateX(-0.35);
maizeLeafB.translate(-0.08, 1.15, 0);
const maizeLeafC = new PlaneGeometry(0.62, 1.2);
maizeLeafC.translate(0, 0.55, 0);
maizeLeafC.rotateZ(0.55);
maizeLeafC.rotateY(1.2);
maizeLeafC.translate(0.02, 1.55, 0);
const maizeTassel = new ConeGeometry(0.11, 0.46, 5);
maizeTassel.translate(0, 2.85, 0);

const wheatStalk = new CylinderGeometry(0.03, 0.048, 1.2, 5);
wheatStalk.translate(0, 0.6, 0);
const wheatHead = new ConeGeometry(0.1, 0.36, 5);
wheatHead.translate(0, 1.28, 0);

const turmericStem = new CylinderGeometry(0.045, 0.07, 0.42, 5);
turmericStem.translate(0, 0.21, 0);
function turmericLeaf(turn: number) {
  const leaf = new SphereGeometry(0.55, 7, 5);
  leaf.scale(1.55, 0.28, 0.72);
  leaf.translate(0, 0.46, 0.22);
  leaf.rotateY(turn);
  return leaf;
}
const turmericA = turmericLeaf(0.2);
const turmericB = turmericLeaf(2.15);
const turmericC = turmericLeaf(4.1);

const okraStem = new CylinderGeometry(0.034, 0.058, 1.46, 6);
okraStem.translate(0, 0.73, 0);

function okraLeaf(angle: number, height: number) {
  const outline = new Shape();
  outline.moveTo(0, 0);
  outline.lineTo(-0.43, 0.36);
  outline.lineTo(-0.15, 0.32);
  outline.lineTo(-0.19, 0.56);
  outline.lineTo(0, 0.44);
  outline.lineTo(0.12, 0.66);
  outline.lineTo(0.2, 0.39);
  outline.lineTo(0.41, 0.46);
  outline.closePath();
  const geometry = new ShapeGeometry(outline);
  geometry.rotateX(-1.2);
  geometry.rotateY(angle);
  geometry.translate(0, height, 0);
  return geometry;
}

const okraLeaves = [okraLeaf(0.3, 0.66), okraLeaf(2.6, 0.94), okraLeaf(4.7, 1.22)];
const okraPod = new CylinderGeometry(0.012, 0.081, 0.35, 5);
okraPod.rotateZ(-0.28);
okraPod.translate(0.19, 1.13, 0);


/** Original schematic geometry; not a photograph, measured phenotype, or growth prediction. */
const riceStalk = new CylinderGeometry(0.014, 0.026, 1.16, 5);
riceStalk.translate(0, 0.58, 0);
const riceLeafA = new PlaneGeometry(0.14, 0.95);
riceLeafA.translate(0, 0.42, 0);
riceLeafA.rotateZ(-0.56);
riceLeafA.translate(0.02, 0.28, 0);
const riceLeafB = new PlaneGeometry(0.12, 0.87);
riceLeafB.translate(0, 0.38, 0);
riceLeafB.rotateZ(0.49);
riceLeafB.translate(-0.01, 0.37, 0);
const ricePanicle = new ConeGeometry(0.1, 0.41, 6);
ricePanicle.rotateZ(-0.42);
ricePanicle.translate(0.11, 1.24, 0);

const tomatoStalk = new CylinderGeometry(0.025, 0.047, 1.08, 6);
tomatoStalk.translate(0, 0.54, 0);
function tomatoLeaf(rotation: number, y: number) {
  const leaf = new SphereGeometry(0.29, 7, 5);
  leaf.scale(1.4, 0.24, 0.52);
  leaf.translate(0.22, y, 0.08);
  leaf.rotateY(rotation);
  return leaf;
}
const tomatoLeafA = tomatoLeaf(0.3, 0.5);
const tomatoLeafB = tomatoLeaf(2.6, 0.76);
const tomatoLeafC = tomatoLeaf(4.4, 0.99);
const tomatoFruitA = new SphereGeometry(0.13, 8, 6);
tomatoFruitA.translate(0.23, 0.62, 0.1);
const tomatoFruitB = new SphereGeometry(0.105, 8, 6);
tomatoFruitB.translate(-0.24, 0.75, -0.08);

const orchardTrunk = new CylinderGeometry(0.12, 0.18, 1.35, 6);
orchardTrunk.translate(0, 0.68, 0);
const orchardCrown = new SphereGeometry(0.85, 8, 6);
orchardCrown.translate(0, 1.85, 0);

const soilNormalStrength = new Vector2(0.65, 0.65);

const ridgeGeo = new BoxGeometry(0.78, 0.14, 15.6);
ridgeGeo.translate(0, 0.08, 0);

function cropSpec(kind: CropKind, reduced: boolean) {
  const scale = reduced ? 0.58 : 1;
  const table = {
    maize: { rows: 9, along: 8, rowGap: 2.2, alongGap: 1.95 },
    wheat: { rows: 16, along: 18, rowGap: 1.28, alongGap: 0.82 },
    turmeric: { rows: 8, along: 7, rowGap: 2.4, alongGap: 2.05 },
    millet: { rows: 15, along: 16, rowGap: 1.3, alongGap: 0.9 },
    orchard: { rows: 4, along: 3, rowGap: 4.6, alongGap: 4.4 },
    okra: { rows: 8, along: 9, rowGap: 2.45, alongGap: 1.7 },
    rice: { rows: 16, along: 18, rowGap: 1.15, alongGap: 0.86 },
    tomato: { rows: 8, along: 8, rowGap: 2.4, alongGap: 1.9 },
    unmodeled: { rows: 0, along: 0, rowGap: 0, alongGap: 0 },
  }[kind];
  if (kind === "unmodeled") return table;
  return {
    rows: Math.max(2, Math.round(table.rows * scale)),
    along: Math.max(2, Math.round(table.along * scale)),
    rowGap: table.rowGap,
    alongGap: table.alongGap,
  };
}

function CameraRig({ layout, selected, cameraCommand, mode }: Props) {
  const { camera, gl, invalidate, size } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);
  const moving = useRef(false);
  const first = useRef(true);
  const position = useRef(new Vector3());
  const target = useRef(new Vector3());
  const modeRef = useRef(mode);
  const selectedRef = useRef(selected);
  const bounds = useMemo(() => fieldBounds(layout), [layout]);
  modeRef.current = mode;
  selectedRef.current = selected;

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 3;
    controls.maxDistance = 180;
    const change = () => {
      const soil = modeRef.current === "soil";
      const plot = selectedRef.current;
      const x = Math.max(bounds.minX - 8, Math.min(bounds.maxX + 8, controls.target.x));
      const z = Math.max(bounds.minZ - 8, Math.min(bounds.maxZ + 8, controls.target.z));
      const y = soil
        ? Math.max(-3.4, Math.min(2.2, controls.target.y))
        : Math.max(0, Math.min(2.4, controls.target.y));
      const next = new Vector3(x, y, z);
      const delta = next.clone().sub(controls.target);
      if (delta.lengthSq() > 0.000001) {
        camera.position.add(delta);
        controls.target.copy(next);
      }
      if (!soil && camera.position.y < 1.15) camera.position.y = 1.15;
      if (soil && camera.position.z < plot.z + 3.5) camera.position.z = plot.z + 3.5;
      invalidate();
    };
    controls.addEventListener("change", change);
    controlsRef.current = controls;
    return () => {
      controls.dispose();
      controlsRef.current = null;
      first.current = true;
    };
  }, [camera, gl, invalidate, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const focus = cameraCommand.view === "focus";
    const ground = cameraCommand.view === "ground";
    if (mode === "soil") {
      const faceZ = selected.z + 3.2;
      target.current.set(selected.x, -1.6, faceZ - 0.4);
      position.current.set(selected.x, 0.15, faceZ + 6.4);
      controls.minDistance = 4.5;
      controls.maxDistance = 28;
      controls.maxPolarAngle = Math.PI * 0.62;
    } else if (ground) {
      target.current.set(selected.x, 1.25, selected.z);
      position.current.set(selected.x + 0.15, 1.7, selected.z + plotDepth / 2 + 3.4);
      controls.minDistance = 2.4;
      controls.maxDistance = 80;
      controls.maxPolarAngle = Math.PI * 0.49;
    } else if (focus) {
      target.current.set(selected.x, 1.3, selected.z);
      position.current.set(selected.x + 8, 8.8, selected.z + 11);
      controls.minDistance = 6;
      controls.maxDistance = 90;
      controls.maxPolarAngle = Math.PI * 0.48;
    } else {
      // Keep the cultivated footprint visible on both wide and narrow screens.
      const aspect = Math.max(0.35, size.width / Math.max(1, size.height));
      const range = Math.max(24, Math.max(bounds.depth, bounds.width / aspect) * 1.12);
      target.current.set(bounds.centerX, 0.8, bounds.centerZ);
      position.current.set(bounds.centerX + range * 0.10,
        range * 0.80, bounds.centerZ + range * 0.82);
      controls.minDistance = 8;
      controls.maxDistance = Math.max(70, range * 1.8);
      controls.maxPolarAngle = Math.PI * 0.47;
    }
    if (mode === "soil" || first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      camera.position.copy(position.current);
      controls.target.copy(target.current);
      controls.update();
      first.current = false;
      moving.current = false;
    } else {
      moving.current = true;
    }
    invalidate();
  }, [camera, cameraCommand, invalidate, mode, selected.x, selected.z, bounds, size.width, size.height]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (moving.current) {
      const step = 1 - Math.exp(-6.5 * Math.min(delta, 0.08));
      camera.position.lerp(position.current, step);
      controls.target.lerp(target.current, step);
      if (camera.position.distanceToSquared(position.current) + controls.target.distanceToSquared(target.current) < 0.004) {
        camera.position.copy(position.current);
        controls.target.copy(target.current);
        moving.current = false;
      } else invalidate();
    }
    controls.update();
  });
  return null;
}

function ContextGuard({ onUnavailable }: Pick<Props, "onUnavailable">) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onUnavailable);
    return () => canvas.removeEventListener("webglcontextlost", onUnavailable);
  }, [gl, onUnavailable]);
  return null;
}

function Atmosphere() {
  const { scene } = useThree();
  useLayoutEffect(() => {
    const sky = new Sky();
    sky.scale.setScalar(420);
    const uniforms = (sky.material as ShaderMaterial).uniforms;
    uniforms.turbidity.value = 3.6;
    uniforms.rayleigh.value = 1.35;
    uniforms.mieCoefficient.value = 0.0035;
    uniforms.mieDirectionalG.value = 0.72;
    uniforms.sunPosition.value.set(-0.72, 0.22, 0.18);
    scene.add(sky);
    return () => {
      scene.remove(sky);
      sky.geometry.dispose();
      (sky.material as ShaderMaterial).dispose();
    };
  }, [scene]);
  return null;
}

/** Albedo is sRGB; roughness and OpenGL normals remain linear data.
 * All channels share UV repeats so the photographed surface stays registered.
 */
function useGroundMaterial(prefix: string, repeatX: number, repeatY: number) {
  const [map, roughnessMap, normalMap] = useLoader(TextureLoader,
    ["albedo", "roughness", "normal"].map((channel) => `${import.meta.env.BASE_URL}field/${prefix}-${channel}.webp`));
  useLayoutEffect(() => {
    map.colorSpace = SRGBColorSpace;
    for (const texture of [map, roughnessMap, normalMap]) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    }
  }, [map, roughnessMap, normalMap, repeatX, repeatY]);
  return { map, roughnessMap, normalMap, normalScale: soilNormalStrength };
}

function Landscape({ bounds, layout, reduced, pit, showPaths }: {
  bounds: FieldBounds; layout: FieldLayout[]; reduced: boolean;
  pit: { x: number; z: number } | null; showPaths: boolean;
}) {
  const groundWidth = Math.max(100, bounds.width + 84);
  const groundDepth = Math.max(100, bounds.depth + 84);
  const meadowMaterial = useGroundMaterial("meadow", Math.ceil(groundWidth / 9), Math.ceil(groundDepth / 9));
  const pathMaterial = useGroundMaterial("gravel-path", 2, Math.max(3, Math.round(bounds.depth / 6)));
  const columns = new Set(layout.map(p => p.x)).size;
  const rows = [...new Set(layout.map(p => p.z))].sort((a,b) => a - b);
  const crossingZ = rows.slice(1).map((value,index) => (value + rows[index]) / 2);
  const geometry = useMemo(() => {
    const terrain = new PlaneGeometry(groundWidth, groundDepth, reduced ? 36 : 72, reduced ? 36 : 72);
    terrain.rotateX(-Math.PI / 2);
    const vertices = terrain.getAttribute("position");
    const colors: number[] = [];
    const grass = new Color("#3f6d38");
    const grassB = new Color("#6f9348");
    const dry = new Color("#c2b07a");
    const soil = new Color("#6a5136");
    const color = new Color();
    for (let index = 0; index < vertices.count; index++) {
      const x = vertices.getX(index) + bounds.centerX;
      const z = vertices.getZ(index) + bounds.centerZ;
      const y = terrainHeight(x, z, bounds);
      const inPit = pit && Math.abs(x - pit.x) < plotWidth * 0.55 && z > pit.z - 1.2 && z < pit.z + 13;
      vertices.setY(index, inPit ? -6.2 : y);
      const worked = x > bounds.minX - 3 && x < bounds.maxX + 3
        && z > bounds.minZ - 3 && z < bounds.maxZ + 3;
      const mix = 0.35 + 0.4 * Math.sin(x * 0.11 + z * 0.07) + 0.2 * hash(index);
      if (worked && y < 0.2) color.copy(soil).lerp(grass, 0.22 + 0.15 * hash(index + 4));
      else color.copy(grass).lerp(grassB, Math.min(1, Math.max(0, mix))).lerp(dry, Math.min(0.55, y / 10));
      colors.push(color.r, color.g, color.b);
    }
    terrain.setAttribute("color", vertices.clone());
    terrain.getAttribute("color").array.set(colors);
    terrain.computeVertexNormals();
    terrain.translate(bounds.centerX, 0, bounds.centerZ);
    return terrain;
  }, [bounds, pit, reduced, groundWidth, groundDepth]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const trees = useMemo(() => {
    const list: { x: number; z: number; scale: number; pine: boolean }[] = [];
    const target = reduced ? 14 : 26;
    for (let i = 0; i < target; i++) {
      const edge = i % 4, along = hash(i * 3 + 2), offset = 10 + hash(i * 3 + 5) * 18;
      const x = edge === 0 ? bounds.minX - offset : edge === 1 ? bounds.maxX + offset
        : bounds.minX + along * bounds.width;
      const z = edge === 2 ? bounds.minZ - offset : edge === 3 ? bounds.maxZ + offset
        : bounds.minZ + along * bounds.depth;
      list.push({ x, z, scale: 0.58 + hash(i * 3 + 7) * 0.42, pine: hash(i) > 0.58 });
    }
    return list;
  }, [bounds, reduced]);

  const crowns = useRef<InstancedMesh>(null);
  const pines = useRef<InstancedMesh>(null);
  const trunks = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const crown = crowns.current;
    const pine = pines.current;
    const trunk = trunks.current;
    if (!crown || !pine || !trunk) return;
    const object = new Object3D();
    const color = new Color();
    trees.forEach(({ x, z, scale, pine: isPine }, index) => {
      const y = terrainHeight(x, z, bounds);
      object.rotation.set(0, hash(index + 9) * Math.PI, 0);
      object.position.set(x, y + 1.55 * scale, z);
      object.scale.set(isPine ? 0 : scale, isPine ? 0 : scale, isPine ? 0 : scale);
      object.updateMatrix();
      crown.setMatrixAt(index, object.matrix);
      crown.setColorAt(index, color.set(hash(index) > 0.5 ? "#3d7344" : "#4e8a46"));
      object.position.set(x, y + 1.45 * scale, z);
      object.scale.set(isPine ? scale : 0, isPine ? scale * 1.45 : 0, isPine ? scale : 0);
      object.updateMatrix();
      pine.setMatrixAt(index, object.matrix);
      pine.setColorAt(index, color.set(hash(index + 2) > 0.5 ? "#2f5e3c" : "#3f7044"));
      object.position.set(x, y + 0.7 * scale, z);
      object.scale.set(scale, scale, scale);
      object.updateMatrix();
      trunk.setMatrixAt(index, object.matrix);
    });
    [crown, pine, trunk].forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [trees, bounds]);

  const road = useMemo(() => {
    const plane = new PlaneGeometry(columns > 1 ? 2.4 : 1.8, bounds.depth + 10, 2, 24);
    plane.rotateX(-Math.PI / 2);
    return plane;
  }, [bounds.depth, columns]);
  useEffect(() => () => road.dispose(), [road]);

  return <>
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial {...meadowMaterial} vertexColors roughness={1} />
    </mesh>
    {showPaths && <mesh geometry={road}
      position={[columns > 1 ? bounds.centerX : bounds.maxX + 2, 0.035, bounds.centerZ]} receiveShadow>
      <meshStandardMaterial {...pathMaterial} roughness={1} />
    </mesh>}
    {showPaths && crossingZ.map(z => (
      <mesh key={z} rotation-x={-Math.PI / 2} position={[bounds.centerX, 0.045, z]} receiveShadow>
        <planeGeometry args={[bounds.width + 4, 1.9]} />
        <meshStandardMaterial color="#96866d" roughness={1} />
      </mesh>
    ))}
    <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} castShadow>
      <cylinderGeometry args={[0.12, 0.2, 1.35, 6]} />
      <meshStandardMaterial color="#5a4632" roughness={0.9} />
    </instancedMesh>
    <instancedMesh ref={crowns} args={[undefined, undefined, trees.length]} castShadow>
      <sphereGeometry args={[1.15, 8, 6]} />
      <meshStandardMaterial roughness={0.86} />
    </instancedMesh>
    <instancedMesh ref={pines} args={[undefined, undefined, trees.length]} castShadow>
      <coneGeometry args={[0.95, 2.8, 7]} />
      <meshStandardMaterial roughness={0.82} />
    </instancedMesh>
  </>;
}

/** Compact utility station in the illustrative preview; no fabricated saved-farm equipment. */
function PumpStation({ bounds }: { bounds: FieldBounds }) {
  return <group position={[bounds.maxX + 4.6, 0, bounds.minZ + 4]}>
    <mesh position={[0, 0.7, 0]} castShadow>
      <boxGeometry args={[2.4, 1.4, 2]} />
      <meshStandardMaterial color="#b3a58a" roughness={0.92} />
    </mesh>
    <mesh position={[0, 1.48, 0]} castShadow>
      <boxGeometry args={[2.8, 0.18, 2.35]} />
      <meshStandardMaterial color="#69685a" roughness={0.82} />
    </mesh>
    <mesh position={[1.65, 0.85, -0.2]} castShadow>
      <cylinderGeometry args={[0.76, 0.76, 1.7, 12]} />
      <meshStandardMaterial color="#5c8794" metalness={0.15} roughness={0.5} />
    </mesh>
  </group>;
}

function paint(mesh: InstancedMesh | null, index: number, object: Object3D, color: Color) {
  if (!mesh) return;
  mesh.setMatrixAt(index, object.matrix);
  mesh.setColorAt(index, color);
}

function CropPlot({
  plot, active, side, reduced, cutaway, canopyFraction, illustrative = false, onSelect,
}: {
  plot: FieldLayout;
  active: boolean;
  side: FieldSide;
  reduced: boolean;
  cutaway: boolean;
  canopyFraction?: number;
  illustrative?: boolean;
  onSelect: Props["onSelect"];
}) {
  const kind = cropKind(plot.cropName ?? plot.label, plot.cropId);
  const colorSide = illustrative ? side : "original";
  const spec = cropSpec(kind, reduced);
  const count = spec.rows * spec.along;
  const vigor = canopyFraction === undefined ? 1 : Math.sqrt(canopyFraction);
  const soilMaterial = useGroundMaterial("brown-mud", 6, 4);
  const stalk = useRef<InstancedMesh>(null);
  const leafA = useRef<InstancedMesh>(null);
  const leafB = useRef<InstancedMesh>(null);
  const leafC = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);
  const fruitB = useRef<InstancedMesh>(null);
  const blades = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const object = new Object3D();
    const color = new Color();
    const stalkColor = new Color();
    const headColor = new Color();
    let cursor = 0;
    for (let row = 0; row < spec.rows; row++) {
      for (let col = 0; col < spec.along; col++) {
        const seed = plot.index * 100000 + cursor * 17 + 3;
        const x = (row - (spec.rows - 1) / 2) * spec.rowGap + (hash(seed) - 0.5) * spec.rowGap * 0.18;
        const z = (col - (spec.along - 1) / 2) * spec.alongGap + (hash(seed + 1) - 0.5) * spec.alongGap * 0.18;
        const hidden = cutaway && z > -1;
        const height = hidden ? 0 : (0.78 + hash(seed + 2) * 0.4) * vigor;
        const bush = kind === "turmeric" ? height : kind === "orchard" ? (hidden ? 0 : 0.85 + hash(seed + 6) * 0.35) : 1;
        object.position.set(x, 0, z);
        object.rotation.set((hash(seed + 3) - 0.5) * 0.12, hash(seed + 4) * Math.PI * 2, (hash(seed + 5) - 0.5) * 0.12);
        object.scale.set(height === 0 ? 0 : bush, height === 0 ? 0 : height, height === 0 ? 0 : bush);
        object.updateMatrix();
        if (kind === "rice") {
          stalkColor.set("#598b39").multiplyScalar(0.87 + hash(seed + 8) * 0.22);
          headColor.set("#c7b15c").multiplyScalar(0.9 + hash(seed + 9) * 0.18);
        } else if (kind === "tomato") {
          stalkColor.set("#3f7c34").multiplyScalar(0.88 + hash(seed + 8) * 0.22);
          headColor.set("#d94232").multiplyScalar(0.85 + hash(seed + 9) * 0.22);
        } else if (kind === "wheat") {
          stalkColor.set("#c6a84e").lerp(new Color("#6f8a38"), colorSide === "alternative" ? 0.05 : 0.32).multiplyScalar(0.88 + hash(seed + 8) * 0.28);
          headColor.set(colorSide === "alternative" ? "#f3d56e" : "#e0c15a").multiplyScalar(0.92 + hash(seed + 9) * 0.2);
        } else if (kind === "millet") {
          stalkColor.set("#6f8f3a").multiplyScalar(0.85 + hash(seed + 8) * 0.3);
          headColor.set("#9aaa55").multiplyScalar(0.9 + hash(seed + 9) * 0.2);
        } else if (kind === "turmeric") {
          stalkColor.set("#2f8a45").lerp(new Color("#145c30"), hash(seed + 7)).multiplyScalar(0.9 + hash(seed) * 0.25);
          if (colorSide === "original") stalkColor.lerp(new Color("#a8a05a"), 0.18);
          headColor.copy(stalkColor);
        } else if (kind === "okra") {
          stalkColor.set("#498343").lerp(new Color("#285535"), hash(seed + 7));
          headColor.set("#5e9c38");
        } else if (kind === "orchard") {
          stalkColor.set("#5c4634");
          headColor.set(hash(seed) > 0.5 ? "#3d7344" : "#4e8a46");
        } else {
          stalkColor.set("#2f7a34").lerp(new Color("#d2c36a"), colorSide === "alternative" ? 0.02 : 0.12).multiplyScalar(0.86 + hash(seed + 8) * 0.28);
          headColor.set("#e6d48a").multiplyScalar(0.9 + hash(seed + 9) * 0.2);
        }
        paint(stalk.current, cursor, object, color.copy(stalkColor));
        paint(leafA.current, cursor, object, color.copy(stalkColor).multiplyScalar(0.92 + hash(seed + 11) * 0.16));
        paint(leafB.current, cursor, object, color.copy(stalkColor).multiplyScalar(0.88 + hash(seed + 12) * 0.2));
        paint(leafC.current, cursor, object, color.copy(stalkColor).multiplyScalar(1.02));
        paint(head.current, cursor, object, color.copy(headColor));
        paint(fruitB.current, cursor, object, color.copy(headColor).multiplyScalar(0.9));
        cursor += 1;
      }
    }
    [stalk.current, leafA.current, leafB.current, leafC.current, head.current, fruitB.current].forEach((mesh) => {
      if (!mesh) return;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
    const grass = blades.current;
    if (grass && kind === "maize") {
      for (let row = 0; row < spec.rows; row++) {
        const x = (row - (spec.rows - 1) / 2) * spec.rowGap;
        object.position.set(x, 0, cutaway ? -4.2 : 0);
        object.rotation.set(0, 0, 0);
        object.scale.set(1, 1, cutaway ? 0.42 : 1);
        object.updateMatrix();
        grass.setMatrixAt(row, object.matrix);
      }
      grass.instanceMatrix.needsUpdate = true;
      grass.computeBoundingSphere();
    }
  }, [colorSide, count, cutaway, kind, plot.index, spec.along, spec.alongGap, spec.rowGap, spec.rows, vigor]);

  const soil = colorSide === "alternative" ? "#4a3424" : "#6b5138";
  const tint = active ? sideColors[side] : "#c8b48a";
  const select = (event: { delta: number; stopPropagation: () => void }) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onSelect(plot.id);
  };
  return <group position={[plot.x, 0, plot.z]}>
    {!cutaway && <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]} receiveShadow onClick={select}>
      <planeGeometry args={[plotWidth, plotDepth]} />
      <meshStandardMaterial color={soil} {...soilMaterial} roughness={1} />
    </mesh>}
    {cutaway && <mesh rotation-x={-Math.PI / 2} position={[0, 0.025, -4.7]} receiveShadow onClick={select}>
      <planeGeometry args={[plotWidth, 8.4]} />
      <meshStandardMaterial color={soil} {...soilMaterial} roughness={1} />
    </mesh>}
    {kind === "maize" && <instancedMesh ref={blades} args={[ridgeGeo, undefined, spec.rows]} raycast={() => null}>
      <meshStandardMaterial color="#5a4030" roughness={1} />
    </instancedMesh>}
    {kind === "maize" && <>
      <instancedMesh ref={stalk} args={[maizeStalk, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.72} /></instancedMesh>
      <instancedMesh ref={leafA} args={[maizeLeafA, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.72} side={DoubleSide} /></instancedMesh>
      <instancedMesh ref={leafB} args={[maizeLeafB, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.72} side={DoubleSide} /></instancedMesh>
      <instancedMesh ref={leafC} args={[maizeLeafC, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.72} side={DoubleSide} /></instancedMesh>
      <instancedMesh ref={head} args={[maizeTassel, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.55} /></instancedMesh>
    </>}
    {kind === "okra" && <>
      <instancedMesh ref={stalk} args={[okraStem, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial roughness={0.8} /></instancedMesh>
      <instancedMesh ref={leafA} args={[okraLeaves[0], undefined, count]} raycast={() => null}><meshStandardMaterial side={DoubleSide} roughness={0.73} /></instancedMesh>
      <instancedMesh ref={leafB} args={[okraLeaves[1], undefined, count]} raycast={() => null}><meshStandardMaterial side={DoubleSide} roughness={0.73} /></instancedMesh>
      <instancedMesh ref={leafC} args={[okraLeaves[2], undefined, count]} raycast={() => null}><meshStandardMaterial side={DoubleSide} roughness={0.73} /></instancedMesh>
      <instancedMesh ref={head} args={[okraPod, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.65} /></instancedMesh>
    </>}

    {kind === "rice" && <>
      <instancedMesh ref={stalk} args={[riceStalk, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial roughness={0.8} /></instancedMesh>
      <instancedMesh ref={leafA} args={[riceLeafA, undefined, count]} raycast={() => null}><meshStandardMaterial side={DoubleSide} roughness={0.74} /></instancedMesh>
      <instancedMesh ref={leafB} args={[riceLeafB, undefined, count]} raycast={() => null}><meshStandardMaterial side={DoubleSide} roughness={0.74} /></instancedMesh>
      <instancedMesh ref={head} args={[ricePanicle, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.8} /></instancedMesh>
    </>}
    {kind === "tomato" && <>
      <instancedMesh ref={stalk} args={[tomatoStalk, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial roughness={0.78} /></instancedMesh>
      <instancedMesh ref={leafA} args={[tomatoLeafA, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.72} /></instancedMesh>
      <instancedMesh ref={leafB} args={[tomatoLeafB, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.72} /></instancedMesh>
      <instancedMesh ref={leafC} args={[tomatoLeafC, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.72} /></instancedMesh>
      <instancedMesh ref={head} args={[tomatoFruitA, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.37} /></instancedMesh>
      <instancedMesh ref={fruitB} args={[tomatoFruitB, undefined, count]} raycast={() => null}><meshStandardMaterial roughness={0.4} /></instancedMesh>
    </>}
    {(kind === "wheat" || kind === "millet") && <>
      <instancedMesh ref={stalk} args={[wheatStalk, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.8} /></instancedMesh>
      <instancedMesh ref={head} args={[wheatHead, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.62} /></instancedMesh>
    </>}
    {kind === "turmeric" && <>
      <instancedMesh ref={stalk} args={[turmericStem, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.75} /></instancedMesh>
      <instancedMesh ref={leafA} args={[turmericA, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.7} /></instancedMesh>
      <instancedMesh ref={leafB} args={[turmericB, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.7} /></instancedMesh>
      <instancedMesh ref={leafC} args={[turmericC, undefined, count]} raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.7} /></instancedMesh>
    </>}
    {kind === "orchard" && <>
      <instancedMesh ref={stalk} args={[orchardTrunk, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.86} /></instancedMesh>
      <instancedMesh ref={head} args={[orchardCrown, undefined, count]} castShadow raycast={() => null}><meshStandardMaterial color="#ffffff" roughness={0.8} /></instancedMesh>
    </>}
    <mesh position={[plotWidth / 2 - 0.45, 0.12, cutaway ? -4.5 : 0]} rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[0.045, 0.045, cutaway ? 8 : plotDepth * 0.92, 6]} />
      <meshStandardMaterial color="#2c5f86" emissive={colorSide === "alternative" ? "#1a6ea5" : "#000"} emissiveIntensity={colorSide === "alternative" ? 0.45 : 0} />
    </mesh>
    {[-1, 1].flatMap((direction) => [
      <mesh key={"x" + direction} position={[direction * plotWidth / 2, 0.08, 0]}>
        <boxGeometry args={[active ? 0.22 : 0.08, 0.12, plotDepth + 0.2]} />
        <meshBasicMaterial color={tint} />
      </mesh>,
      <mesh key={"z" + direction} position={[0, 0.08, direction * plotDepth / 2]}>
        <boxGeometry args={[plotWidth, 0.12, active ? 0.22 : 0.08]} />
        <meshBasicMaterial color={tint} />
      </mesh>,
    ])}
  </group>;
}

const SOIL_LAYERS = [
  { h: 0.55, color: "#6d8f3c" },
  { h: 0.72, color: "#2c1b12" },
  { h: 0.85, color: "#7a4a2e" },
  { h: 1.0, color: "#c49262" },
  { h: 1.25, color: "#edd7ae" },
];

function Specimen({ kind, side }: { kind: CropKind; side: FieldSide }) {
  const dry = side === "original";
  if (kind === "unmodeled") return null;
  if (kind === "okra") {
    return <group>
      <mesh geometry={okraStem}><meshStandardMaterial color="#498343" /></mesh>
      {okraLeaves.map((leaf) => <mesh key={leaf.uuid} geometry={leaf}>
        <meshStandardMaterial color={dry ? "#487442" : "#327544"} side={DoubleSide} />
      </mesh>)}
      <mesh geometry={okraPod}><meshStandardMaterial color="#5e9c38" /></mesh>
    </group>;
  }

  if (kind === "rice") return <group>
    <mesh geometry={riceStalk}><meshStandardMaterial color="#598b39" /></mesh>
    <mesh geometry={riceLeafA}><meshStandardMaterial color="#598b39" side={DoubleSide} /></mesh>
    <mesh geometry={riceLeafB}><meshStandardMaterial color="#598b39" side={DoubleSide} /></mesh>
    <mesh geometry={ricePanicle}><meshStandardMaterial color="#c7b15c" /></mesh>
  </group>;
  if (kind === "tomato") return <group>
    <mesh geometry={tomatoStalk}><meshStandardMaterial color="#3f7c34" /></mesh>
    {[tomatoLeafA, tomatoLeafB, tomatoLeafC].map((leaf) =>
      <mesh key={leaf.uuid} geometry={leaf}><meshStandardMaterial color="#497d3a" /></mesh>)}
    <mesh geometry={tomatoFruitA}><meshStandardMaterial color="#d94232" /></mesh>
    <mesh geometry={tomatoFruitB}><meshStandardMaterial color="#d94232" /></mesh>
  </group>;
  if (kind === "wheat" || kind === "millet") {
    const stalk = kind === "wheat" && !dry ? "#c6a84e" : "#7f9a3e";
    const head = kind === "wheat" && !dry ? "#f0d56a" : "#9aaa55";
    return <group>
      {[0, 0.14, -0.12, 0.06].map((x, index) => (
        <group key={index} position={[x, 0, (index - 1.5) * 0.07]}>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.016, 0.026, 1, 4]} />
            <meshStandardMaterial color={stalk} />
          </mesh>
          <mesh position={[0, 1.08, 0]}>
            <coneGeometry args={[0.042, 0.22, 4]} />
            <meshStandardMaterial color={head} />
          </mesh>
        </group>
      ))}
    </group>;
  }
  if (kind === "turmeric") {
    return <group>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 0.4, 5]} />
        <meshStandardMaterial color="#2f8a45" />
      </mesh>
      {[0.2, 2.2, 4.2].map((turn) => (
        <mesh key={turn} position={[Math.sin(turn) * 0.22, 0.5, Math.cos(turn) * 0.16]} rotation-y={turn} scale={[1.25, 0.32, 0.62]}>
          <sphereGeometry args={[0.42, 7, 5]} />
          <meshStandardMaterial color={dry ? "#7a9a48" : "#1f8a42"} />
        </mesh>
      ))}
    </group>;
  }
  if (kind === "orchard") {
    return <group>
      <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.1, 0.16, 1.3, 5]} /><meshStandardMaterial color="#5c4634" /></mesh>
      <mesh position={[0, 1.8, 0]}><sphereGeometry args={[0.7, 8, 6]} /><meshStandardMaterial color="#3f7a44" /></mesh>
    </group>;
  }
  const leaf = dry ? "#8aaa44" : "#2f7a34";
  return <group>
    <mesh position={[0, 1.25, 0]}>
      <cylinderGeometry args={[0.055, 0.08, 2.5, 6]} />
      <meshStandardMaterial color={leaf} />
    </mesh>
    <mesh position={[0.28, 1.7, 0]} rotation-z={-0.7}>
      <planeGeometry args={[0.55, 1.15]} />
      <meshStandardMaterial color={leaf} side={DoubleSide} />
    </mesh>
    <mesh position={[-0.28, 1.45, 0]} rotation-z={0.65}>
      <planeGeometry args={[0.55, 1.15]} />
      <meshStandardMaterial color={leaf} side={DoubleSide} />
    </mesh>
    <mesh position={[0, 2.65, 0]}>
      <coneGeometry args={[0.1, 0.4, 5]} />
      <meshStandardMaterial color="#e6d48a" />
    </mesh>
  </group>;
}

function SoilCutaway({
  plot, side, showRoots, showMoisture, soilDepth, illustrative = false, onSelect,
}: {
  plot: FieldLayout;
  side: FieldSide;
  showRoots: boolean;
  showMoisture: boolean;
  soilDepth: number;
  illustrative?: boolean;
  onSelect: Props["onSelect"];
}) {
  const kind = cropKind(plot.cropName ?? plot.label, plot.cropId);
  const shown = SOIL_LAYERS.slice(0, Math.max(2, Math.min(SOIL_LAYERS.length, soilDepth + 1)));
  let depth = 0;
  const layers = shown.map((layer) => {
    const entry = { ...layer, y: -(depth + layer.h / 2) };
    depth += layer.h;
    return entry;
  });
  const limit = depth;
  const faceZ = 3.15;
  const waterY = side === "alternative" ? Math.max(-limit + 0.15, -1.05) : Math.max(-limit + 0.15, -2.15);
  const select = (event: { delta: number; stopPropagation: () => void }) => {
    if (event.delta > 5) return;
    event.stopPropagation();
    onSelect(plot.id);
  };
  return <group position={[plot.x, 0, plot.z]}>
    {layers.map((layer) => (
      <mesh key={layer.color} position={[0, layer.y, faceZ - 2.05]} receiveShadow onClick={select}>
        <boxGeometry args={[plotWidth * 0.96, layer.h * 0.98, 4.1]} />
        <meshStandardMaterial color={layer.color} roughness={1} />
      </mesh>
    ))}
    {showMoisture && illustrative && limit > 0.5 && <>
      <mesh position={[0, waterY, faceZ + 0.08]}>
        <boxGeometry args={[plotWidth * 0.86, 0.22, 0.12]} />
        <meshStandardMaterial color="#49b0e0" emissive="#1a6ea8" emissiveIntensity={0.35} transparent opacity={side === "alternative" ? 0.9 : 0.55} />
      </mesh>
      <mesh position={[0, waterY / 2, faceZ - 0.4]}>
        <boxGeometry args={[plotWidth * 0.72, Math.max(0.2, Math.abs(waterY) * 0.55), 2.4]} />
        <meshStandardMaterial color="#2e86c1" transparent opacity={side === "alternative" ? 0.22 : 0.1} depthWrite={false} />
      </mesh>
    </>}
    {showRoots && <Roots kind={kind} limit={limit} faceZ={faceZ} vigor={illustrative ? (side === "alternative" ? 1.12 : 0.92) : 1} />}
    {Array.from({ length: 6 }, (_, index) => (
      <group key={index} position={[(index - 2.5) * 3.3, 0, 1.7]}>
        <Specimen kind={kind} side={illustrative ? side : "original"} />
      </group>
    ))}
  </group>;
}

function Roots({ kind, limit, faceZ, vigor }: { kind: CropKind; limit: number; faceZ: number; vigor: number }) {
  // A schematic section annotation: foreground soil must not hide enabled roots.
  const z = faceZ + 0.35;
  const bone = "#e4d2b4";
  if (kind === "unmodeled") return null;
  if (kind === "turmeric") {
    return <group renderOrder={2}>
      {Array.from({ length: 5 }, (_, index) => {
        const x = (index - 2) * 3.6;
        return <group key={index} position={[x, -0.55, z]}>
          {limit > 0.5 && <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.11, 0.14, 1.15, 6]} />
            <meshStandardMaterial depthTest={false} depthWrite={false} color="#d0893a" roughness={0.7} />
          </mesh>}
          {limit > 0.9 && <>
            <mesh position={[0.2, -0.45, 0]}>
              <cylinderGeometry args={[0.02, 0.012, 0.7, 4]} />
              <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
            </mesh>
            <mesh position={[-0.25, -0.4, 0]} rotation-z={0.4}>
              <cylinderGeometry args={[0.018, 0.01, 0.55, 4]} />
              <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
            </mesh>
          </>}
        </group>;
      })}
    </group>;
  }
  if (kind === "wheat" || kind === "millet") {
    const reach = Math.min(limit - 0.15, (kind === "millet" ? 1.15 : 0.95) * vigor);
    if (reach < 0.25) return null;
    return <group renderOrder={2}>
      {Array.from({ length: 18 }, (_, index) => {
        const x = (index - 8.5) * 1.15;
        const lean = (hash(index + 4) - 0.5) * 0.5;
        return <mesh key={index} position={[x, -reach / 2, z]} rotation-z={lean}>
          <cylinderGeometry args={[0.028, 0.014, reach, 4]} />
          <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
        </mesh>;
      })}
    </group>;
  }
  const rootDepth = { orchard: 1.6, maize: 2.85, okra: 1.45, rice: 0.9, tomato: 1.2 }[kind];
  const reach = Math.min(limit - 0.12, rootDepth * vigor);
  if (reach < 0.3) return null;
  return <group renderOrder={2}>
    {Array.from({ length: kind === "orchard" ? 4 : 6 }, (_, index) => {
      const x = (index - (kind === "orchard" ? 1.5 : 2.5)) * (kind === "orchard" ? 4.2 : 3.35);
      return <group key={index} position={[x, 0, z]}>
        <mesh position={[0, -reach / 2, 0]}>
          <cylinderGeometry args={[kind === "orchard" ? 0.09 : 0.07, 0.02, reach, 5]} />
          <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
        </mesh>
        {reach > 0.8 && <>
          <mesh position={[-0.28, -0.55, 0]} rotation-z={0.9}>
            <cylinderGeometry args={[0.02, 0.01, 0.7, 4]} />
            <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
          </mesh>
          <mesh position={[0.32, -0.85, 0]} rotation-z={-0.85}>
            <cylinderGeometry args={[0.02, 0.01, 0.75, 4]} />
            <meshStandardMaterial depthTest={false} depthWrite={false} color={bone} />
          </mesh>
        </>}
      </group>;
    })}
  </group>;
}

const grassTuftPlane = new PlaneGeometry(0.78, 0.86);
grassTuftPlane.translate(0, 0.43, 0);

/** Alpha-clipped instanced foliage avoids opaque cone-shaped grass placeholders. */
function GrassTufts({ reduced, bounds }: { reduced: boolean; bounds: FieldBounds }) {
  const count = reduced ? 56 : 120;
  const ref = useRef<InstancedMesh>(null);
  const cutout = useLoader(TextureLoader, `${import.meta.env.BASE_URL}field/grass-cutout.svg`);
  useLayoutEffect(() => {
    cutout.colorSpace = SRGBColorSpace;
    cutout.needsUpdate = true;
  }, [cutout]);
  const spots = useMemo(() => Array.from({ length: count }, (_, index) => {
    const edge = index % 4, along = hash(index + 1), distance = 3.2 + hash(index + 4) * 4.6;
    const x = edge === 0 ? bounds.minX - distance : edge === 1 ? bounds.maxX + distance
      : bounds.minX + along * bounds.width;
    const z = edge === 2 ? bounds.minZ - distance : edge === 3 ? bounds.maxZ + distance
      : bounds.minZ + along * bounds.depth;
    return { x, z, scale: 0.6 + hash(index + 5) };
  }), [bounds, count]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const object = new Object3D();
    const color = new Color();
    spots.forEach((spot, index) => {
      for (let crossing = 0; crossing < 2; crossing++) {
        object.position.set(spot.x, 0.02, spot.z);
        object.rotation.set(0, hash(index) * Math.PI + crossing * Math.PI / 2, 0);
        object.scale.set(spot.scale, spot.scale * (0.8 + hash(index + 6)), spot.scale);
        object.updateMatrix();
        const instance = index * 2 + crossing;
        mesh.setMatrixAt(instance, object.matrix);
        mesh.setColorAt(instance, color.set(hash(index + 7) > 0.5 ? "#7bab67" : "#669d61"));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[grassTuftPlane, undefined, count * 2]} raycast={() => null}>
    <meshStandardMaterial map={cutout} alphaTest={0.42} side={DoubleSide} roughness={0.95} />
  </instancedMesh>;
}

export default function FarmCanvas(props: Props) {
  const { layout, onSelect, reduced, selected, side, mode, showRoots, showMoisture, soilDepth } = props;
  const bounds = useMemo(() => fieldBounds(layout), [layout]);
  return <Canvas
    aria-label="Interactive three-dimensional farm"
    frameloop={reduced ? "demand" : "always"}
    dpr={reduced ? 1 : [1, 1.5]}
    shadows={!reduced}
    gl={{ alpha: false, antialias: !reduced, powerPreference: reduced ? "low-power" : "high-performance" }}
    camera={{ position: [0, 30, 40], near: 0.35, far: 350, fov: 46 }}
    fallback={<p className="lf-canvas-error">3D is unavailable. Choose 2D map to continue.</p>}
  >
    <color attach="background" args={["#c5d6e6"]} />
    <fog attach="fog" args={["#d5e2ee", 78, 250]} />
    <Atmosphere />
    <hemisphereLight args={["#e7f3ff", "#6a5438", 0.72]} />
    <ambientLight intensity={0.18} />
    <directionalLight
      castShadow={!reduced}
      position={[-48, 24, 14]}
      color="#ffe2b8"
      intensity={2.7}
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-camera-near={2}
      shadow-camera-far={130}
      shadow-camera-left={-55}
      shadow-camera-right={55}
      shadow-camera-top={55}
      shadow-camera-bottom={-55}
      shadow-bias={-0.0004}
    />
    <directionalLight position={[28, 14, 24]} color="#d5e6f8" intensity={0.38} />
    <CameraRig {...props} />
    <ContextGuard onUnavailable={props.onUnavailable} />
    <Landscape bounds={bounds} layout={layout} reduced={reduced}
      pit={mode === "soil" ? selected : null} showPaths={props.illustrative === true} />
    {props.illustrative && <PumpStation bounds={bounds} />}
    <GrassTufts reduced={reduced} bounds={bounds} />
    {layout.map((plot) => <CropPlot key={plot.id} plot={plot} active={selected.id === plot.id} side={side} reduced={reduced}
      cutaway={mode === "soil" && plot.id === selected.id}
      canopyFraction={selected.id === plot.id ? props.canopyFraction : undefined} illustrative={props.illustrative} onSelect={onSelect} />)}
    {mode === "soil" && <SoilCutaway plot={selected} side={side} showRoots={showRoots} showMoisture={showMoisture} soilDepth={soilDepth} illustrative={props.illustrative} onSelect={onSelect} />}
  </Canvas>;
}
