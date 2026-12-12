import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAINT_SWATCHES, type PaintSwatchId, type ShellMode } from '../types';

export interface SupercarShell {
  group: THREE.Group;
  setMode: (mode: ShellMode) => void;
  setPaint: (swatchId: PaintSwatchId) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * Multi-station cross-section parameters for an original, unbranded
 * mid-engine V8 GT supercar (sleek low nose, raised front fender crests,
 * sculpted waist, muscular wide rear haunches, fastback flying buttresses).
 *
 * Dimensions: 4.52 m L (z = -2.26..+2.26), 2.04 m W (x = ±1.02), 1.19 m H.
 * Wheelbase: 2.65 m (front axle z = -1.325, rear axle z = +1.325).
 */
interface BodyStation {
  z: number;
  wUnder: number;
  yUnder: number;
  wSill: number;
  ySill: number;
  wLower: number;
  yLower: number;
  wHaunch: number;
  yHaunch: number;
  wShoulder: number;
  yShoulder: number;
  wFenderPeak: number;
  yFenderPeak: number;
  yHoodValley: number;
  yCenter: number;
}

const BODY_STATIONS: readonly BodyStation[] = [
  // Sharp low front nose & sculpted bumper chin
  { z: -2.26, wUnder: 0.44, yUnder: 0.14, wSill: 0.50, ySill: 0.17, wLower: 0.56, yLower: 0.23, wHaunch: 0.54, yHaunch: 0.28, wShoulder: 0.46, yShoulder: 0.32, wFenderPeak: 0.34, yFenderPeak: 0.34, yHoodValley: 0.33, yCenter: 0.32 },
  { z: -2.14, wUnder: 0.68, yUnder: 0.14, wSill: 0.76, ySill: 0.18, wLower: 0.84, yLower: 0.27, wHaunch: 0.85, yHaunch: 0.36, wShoulder: 0.78, yShoulder: 0.43, wFenderPeak: 0.60, yFenderPeak: 0.47, yHoodValley: 0.42, yCenter: 0.40 },
  { z: -1.92, wUnder: 0.78, yUnder: 0.14, wSill: 0.86, ySill: 0.19, wLower: 0.94, yLower: 0.31, wHaunch: 0.96, yHaunch: 0.46, wShoulder: 0.90, yShoulder: 0.57, wFenderPeak: 0.72, yFenderPeak: 0.63, yHoodValley: 0.53, yCenter: 0.50 },
  // Prominent raised front fender crest over front axle (z = -1.325)
  { z: -1.58, wUnder: 0.82, yUnder: 0.15, wSill: 0.90, ySill: 0.20, wLower: 0.98, yLower: 0.36, wHaunch: 1.00, yHaunch: 0.54, wShoulder: 0.94, yShoulder: 0.68, wFenderPeak: 0.77, yFenderPeak: 0.75, yHoodValley: 0.61, yCenter: 0.59 },
  { z: -1.325, wUnder: 0.82, yUnder: 0.15, wSill: 0.90, ySill: 0.20, wLower: 0.99, yLower: 0.38, wHaunch: 1.01, yHaunch: 0.56, wShoulder: 0.95, yShoulder: 0.71, wFenderPeak: 0.78, yFenderPeak: 0.77, yHoodValley: 0.64, yCenter: 0.63 },
  { z: -1.04, wUnder: 0.80, yUnder: 0.15, wSill: 0.88, ySill: 0.19, wLower: 0.95, yLower: 0.36, wHaunch: 0.96, yHaunch: 0.53, wShoulder: 0.90, yShoulder: 0.69, wFenderPeak: 0.76, yFenderPeak: 0.74, yHoodValley: 0.68, yCenter: 0.68 },
  // Taut sculpted door waist with undercut
  { z: -0.68, wUnder: 0.79, yUnder: 0.15, wSill: 0.86, ySill: 0.18, wLower: 0.89, yLower: 0.34, wHaunch: 0.91, yHaunch: 0.52, wShoulder: 0.86, yShoulder: 0.71, wFenderPeak: 0.74, yFenderPeak: 0.74, yHoodValley: 0.72, yCenter: 0.72 },
  { z: -0.22, wUnder: 0.79, yUnder: 0.15, wSill: 0.86, ySill: 0.18, wLower: 0.89, yLower: 0.35, wHaunch: 0.91, yHaunch: 0.54, wShoulder: 0.87, yShoulder: 0.74, wFenderPeak: 0.74, yFenderPeak: 0.77, yHoodValley: 0.75, yCenter: 0.75 },
  // Dramatic rear hip flare beginning behind the door intake
  { z: 0.22, wUnder: 0.82, yUnder: 0.15, wSill: 0.89, ySill: 0.19, wLower: 0.95, yLower: 0.38, wHaunch: 0.98, yHaunch: 0.58, wShoulder: 0.93, yShoulder: 0.79, wFenderPeak: 0.78, yFenderPeak: 0.86, yHoodValley: 0.82, yCenter: 0.82 },
  { z: 0.68, wUnder: 0.85, yUnder: 0.16, wSill: 0.93, ySill: 0.20, wLower: 1.00, yLower: 0.41, wHaunch: 1.03, yHaunch: 0.62, wShoulder: 0.98, yShoulder: 0.85, wFenderPeak: 0.80, yFenderPeak: 0.93, yHoodValley: 0.88, yCenter: 0.88 },
  // Muscular 2.04 m wide rear haunch crest over rear axle (z = +1.325)
  { z: 1.06, wUnder: 0.86, yUnder: 0.17, wSill: 0.94, ySill: 0.21, wLower: 1.02, yLower: 0.42, wHaunch: 1.04, yHaunch: 0.63, wShoulder: 0.99, yShoulder: 0.86, wFenderPeak: 0.78, yFenderPeak: 0.94, yHoodValley: 0.90, yCenter: 0.90 },
  { z: 1.325, wUnder: 0.86, yUnder: 0.18, wSill: 0.94, ySill: 0.22, wLower: 1.02, yLower: 0.42, wHaunch: 1.04, yHaunch: 0.62, wShoulder: 0.98, yShoulder: 0.85, wFenderPeak: 0.76, yFenderPeak: 0.92, yHoodValley: 0.88, yCenter: 0.88 },
  { z: 1.66, wUnder: 0.82, yUnder: 0.21, wSill: 0.90, ySill: 0.25, wLower: 0.97, yLower: 0.43, wHaunch: 0.98, yHaunch: 0.60, wShoulder: 0.93, yShoulder: 0.81, wFenderPeak: 0.72, yFenderPeak: 0.87, yHoodValley: 0.84, yCenter: 0.84 },
  // Tapered ducktail / Kamm-tail rear deck
  { z: 1.98, wUnder: 0.76, yUnder: 0.25, wSill: 0.84, ySill: 0.29, wLower: 0.90, yLower: 0.44, wHaunch: 0.91, yHaunch: 0.59, wShoulder: 0.86, yShoulder: 0.76, wFenderPeak: 0.66, yFenderPeak: 0.81, yHoodValley: 0.79, yCenter: 0.79 },
  { z: 2.18, wUnder: 0.68, yUnder: 0.29, wSill: 0.76, ySill: 0.34, wLower: 0.82, yLower: 0.47, wHaunch: 0.83, yHaunch: 0.59, wShoulder: 0.79, yShoulder: 0.73, wFenderPeak: 0.60, yFenderPeak: 0.77, yHoodValley: 0.76, yCenter: 0.76 },
];

function wheelArchProfileY(z: number): number {
  const archR = 0.392; // tight 4.2 cm track-stance gap over 0.35 m tyres
  const axleY = 0.35;
  let lift = 0;
  for (const axleZ of [-1.325, 1.325]) {
    const dz = Math.abs(z - axleZ);
    if (dz < archR) {
      const y = axleY + Math.sqrt(Math.max(0, archR * archR - dz * dz));
      lift = Math.max(lift, y);
    }
  }
  return lift;
}

function mergeClean(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    if (ni.attributes.uv) ni.deleteAttribute('uv');
    return ni;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of geos) g.dispose();
  for (const g of normalized) if (!geos.includes(g)) g.dispose();
  if (!merged) throw new Error('Failed to merge supercar shell geometry');
  return merged;
}

/**
 * High-resolution Catmull-Rom lofted main body shell with sculpted front fender
 * crests, central bonnet valley, wheel-arch cutouts, and recessed engine deck.
 */
function buildMainBodyGeometry(): THREE.BufferGeometry {
  const numSlices = 96;
  const curveOf = (fn: (s: BodyStation) => number) =>
    new THREE.CatmullRomCurve3(
      BODY_STATIONS.map((s) => new THREE.Vector3(s.z, fn(s), 0)),
      false,
      'centripetal'
    );

  const cWUnder = curveOf((s) => s.wUnder);
  const cYUnder = curveOf((s) => s.yUnder);
  const cWSill = curveOf((s) => s.wSill);
  const cYSill = curveOf((s) => s.ySill);
  const cWLower = curveOf((s) => s.wLower);
  const cYLower = curveOf((s) => s.yLower);
  const cWHaunch = curveOf((s) => s.wHaunch);
  const cYHaunch = curveOf((s) => s.yHaunch);
  const cWShoulder = curveOf((s) => s.wShoulder);
  const cYShoulder = curveOf((s) => s.yShoulder);
  const cWPeak = curveOf((s) => s.wFenderPeak);
  const cYPeak = curveOf((s) => s.yFenderPeak);
  const cYValley = curveOf((s) => s.yHoodValley);
  const cYCenter = curveOf((s) => s.yCenter);

  const rings: THREE.Vector3[][] = [];

  for (let i = 0; i <= numSlices; i++) {
    const t = i / numSlices;
    const z = cWSill.getPoint(t).x;

    const wUnder = cWUnder.getPoint(t).y;
    const yUnderBase = cYUnder.getPoint(t).y;
    const wSill = cWSill.getPoint(t).y;
    const ySillBase = cYSill.getPoint(t).y;
    const wLower = cWLower.getPoint(t).y;
    const yLowerBase = cYLower.getPoint(t).y;
    const wHaunchBase = cWHaunch.getPoint(t).y;
    const yHaunchBase = cYHaunch.getPoint(t).y;
    const wShoulder = cWShoulder.getPoint(t).y;
    const yShoulder = cYShoulder.getPoint(t).y;
    const wPeak = cWPeak.getPoint(t).y;
    const yPeak = cYPeak.getPoint(t).y;
    const yValley = cYValley.getPoint(t).y;
    const yCenterBase = cYCenter.getPoint(t).y;

    // Smooth wheel-arch cutout over front & rear tyres
    const archY = wheelArchProfileY(z);
    const yUnder = archY > 0 ? Math.max(yUnderBase, archY - 0.04) : yUnderBase;
    const ySill = archY > 0 ? Math.max(ySillBase, archY - 0.01) : ySillBase;
    const yLower = archY > 0 ? Math.max(yLowerBase, archY + 0.015) : yLowerBase;
    const yHaunch = archY > 0 ? Math.max(yHaunchBase, archY + 0.03) : yHaunchBase;

    // Sleek side-door aero undercut leading into the rear side intake
    let doorScallop = 0;
    if (z > -0.95 && z < 0.42) {
      const u = (z + 0.95) / 1.37;
      doorScallop = Math.sin(u * Math.PI) * 0.055;
    }

    const wL = wLower - doorScallop;
    const wH = wHaunchBase - doorScallop * 0.55;

    // Slight sculpted recess along center of rear engine deck
    let deckRecess = 0;
    if (z > 0.45 && z < 1.55) {
      const u = (z - 0.45) / 1.1;
      deckRecess = Math.sin(u * Math.PI) * 0.03;
    }

    // 15 symmetric cross-section points for butter-smooth clearcoat highlights
    const ring: THREE.Vector3[] = [
      new THREE.Vector3(-wUnder, yUnder, z),
      new THREE.Vector3(-wSill, ySill, z),
      new THREE.Vector3(-wL, yLower, z),
      new THREE.Vector3(-wH, yHaunch, z),
      new THREE.Vector3(-wShoulder, yShoulder, z),
      new THREE.Vector3(-wPeak, yPeak, z),
      new THREE.Vector3(-wPeak * 0.48, yValley - deckRecess * 0.5, z),
      new THREE.Vector3(0, yCenterBase - deckRecess, z),
      new THREE.Vector3(wPeak * 0.48, yValley - deckRecess * 0.5, z),
      new THREE.Vector3(wPeak, yPeak, z),
      new THREE.Vector3(wShoulder, yShoulder, z),
      new THREE.Vector3(wH, yHaunch, z),
      new THREE.Vector3(wL, yLower, z),
      new THREE.Vector3(wSill, ySill, z),
      new THREE.Vector3(wUnder, yUnder, z),
    ];
    rings.push(ring);
  }

  const cols = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const r of rings) {
    for (const p of r) positions.push(p.x, p.y, p.z);
  }

  for (let r = 0; r < numSlices; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  // Cap nose tip smoothly
  const noseIdx = positions.length / 3;
  positions.push(0, 0.22, -2.28);
  for (let c = 0; c < cols - 1; c++) {
    indices.push(noseIdx, c, c + 1);
  }

  // Cap rear fascia cleanly (recessed behind the dark rear grille & full-width LED tail bar)
  const tailStart = numSlices * cols;
  const tailIdx = positions.length / 3;
  positions.push(0, 0.54, 2.13);
  for (let c = 0; c < cols - 1; c++) {
    indices.push(tailIdx, tailStart + c + 1, tailStart + c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted painted roof panel + twin sweeping Porsche/GT-style fastback
 * C-pillar flying buttresses that blend smoothly into the rear haunches!
 */
function buildPaintedRoofAndButtressesGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // 1. Sleek curved painted roof cap over the cabin
  const roofStations = [
    { z: -0.44, w: 0.56, yEdge: 1.07, yCenter: 1.12 },
    { z: -0.18, w: 0.58, yEdge: 1.14, yCenter: 1.195 },
    { z: 0.12, w: 0.56, yEdge: 1.14, yCenter: 1.19 },
    { z: 0.36, w: 0.50, yEdge: 1.09, yCenter: 1.14 },
  ];
  const rSlices = 20;
  const cW = new THREE.CatmullRomCurve3(roofStations.map((s) => new THREE.Vector3(s.z, s.w, 0)));
  const cYE = new THREE.CatmullRomCurve3(roofStations.map((s) => new THREE.Vector3(s.z, s.yEdge, 0)));
  const cYC = new THREE.CatmullRomCurve3(roofStations.map((s) => new THREE.Vector3(s.z, s.yCenter, 0)));

  const roofRings: THREE.Vector3[][] = [];
  for (let i = 0; i <= rSlices; i++) {
    const t = i / rSlices;
    const z = cW.getPoint(t).x;
    const w = cW.getPoint(t).y;
    const ye = cYE.getPoint(t).y;
    const yc = cYC.getPoint(t).y;
    roofRings.push([
      new THREE.Vector3(-w, ye, z),
      new THREE.Vector3(-w * 0.55, (ye + yc) * 0.5 + 0.015, z),
      new THREE.Vector3(0, yc, z),
      new THREE.Vector3(w * 0.55, (ye + yc) * 0.5 + 0.015, z),
      new THREE.Vector3(w, ye, z),
    ]);
  }

  const rPos: number[] = [];
  const rIdx: number[] = [];
  for (const r of roofRings) for (const p of r) rPos.push(p.x, p.y, p.z);
  for (let r = 0; r < rSlices; r++) {
    for (let c = 0; c < 4; c++) {
      const a = r * 5 + c;
      const b = a + 1;
      const d = (r + 1) * 5 + c;
      const e = d + 1;
      rIdx.push(a, d, b, b, d, e);
    }
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roofGeo.setIndex(rIdx);
  roofGeo.computeVertexNormals();
  geos.push(roofGeo);

  // 2. Twin sweeping painted fastback flying buttresses (left & right)
  for (const s of [-1, 1] as const) {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.53, 1.11, 0.24),
      new THREE.Vector3(s * 0.56, 1.04, 0.65),
      new THREE.Vector3(s * 0.62, 0.94, 1.15),
      new THREE.Vector3(s * 0.64, 0.84, 1.68),
      new THREE.Vector3(s * 0.60, 0.78, 2.04),
    ]);
    const buttress = new THREE.TubeGeometry(bCurve, 28, 0.068, 12, false);
    // Flatten slightly into a sleek automotive sail pillar
    buttress.scale(1.0, 0.72, 1.0);
    buttress.translate(0, 0.26, 0);
    geos.push(buttress);
  }

  // 3. Flared sculpted fender wheel-arch lips around all 4 wheels
  const archDef: Array<{ x: number; z: number; s: -1 | 1 }> = [
    { x: -0.985, z: -1.325, s: -1 },
    { x: 0.985, z: -1.325, s: 1 },
    { x: -1.015, z: 1.325, s: -1 },
    { x: 1.015, z: 1.325, s: 1 },
  ];
  for (const a of archDef) {
    const archLip = new THREE.TorusGeometry(0.398, 0.028, 10, 28, Math.PI * 1.04);
    archLip.rotateY(Math.PI / 2);
    archLip.rotateX(-0.02);
    archLip.translate(a.x, 0.35, a.z);
    geos.push(archLip);
  }

  return mergeClean(geos);
}

/**
 * Wrap-around panoramic tinted windshield + curved side windows + recessed fastback rear glass.
 */
function buildGreenhouseGlassGeometry(): THREE.BufferGeometry {
  const stations = [
    { z: -1.04, wBase: 0.68, yBase: 0.69, wTop: 0.42, yTop: 0.74 },
    { z: -0.74, wBase: 0.73, yBase: 0.72, wTop: 0.54, yTop: 0.96 },
    { z: -0.44, wBase: 0.74, yBase: 0.74, wTop: 0.56, yTop: 1.09 },
    { z: -0.10, wBase: 0.73, yBase: 0.76, wTop: 0.57, yTop: 1.15 },
    { z: 0.26, wBase: 0.68, yBase: 0.80, wTop: 0.52, yTop: 1.12 },
    { z: 0.62, wBase: 0.58, yBase: 0.86, wTop: 0.45, yTop: 1.02 },
    { z: 1.08, wBase: 0.50, yBase: 0.90, wTop: 0.40, yTop: 0.93 },
  ];

  const slices = 34;
  const cWB = new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s.z, s.wBase, 0)));
  const cYB = new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s.z, s.yBase, 0)));
  const cWT = new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s.z, s.wTop, 0)));
  const cYT = new THREE.CatmullRomCurve3(stations.map((s) => new THREE.Vector3(s.z, s.yTop, 0)));

  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= slices; i++) {
    const t = i / slices;
    const z = cWB.getPoint(t).x;
    const wb = cWB.getPoint(t).y;
    const yb = cYB.getPoint(t).y;
    const wt = cWT.getPoint(t).y;
    const yt = cYT.getPoint(t).y;

    rings.push([
      new THREE.Vector3(-wb, yb, z),
      new THREE.Vector3(-wt, yt - 0.015, z),
      new THREE.Vector3(0, yt + 0.015, z),
      new THREE.Vector3(wt, yt - 0.015, z),
      new THREE.Vector3(wb, yb, z),
    ]);
  }

  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let r = 0; r < slices; r++) {
    for (let c = 0; c < 4; c++) {
      const a = r * 5 + c;
      const b = a + 1;
      const d = (r + 1) * 5 + c;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted carbon-fiber track aero package:
 * - Front chin splitter with curved endplates + recessed front radiator grille vanes
 * - Inner dark wheel-well liners (zero hollow gaps behind tyres!)
 * - Sculpted side skirts & teardrop side intake scoops with horizontal aero splitters
 * - Curved A-pillar trim & aerodynamic teardrop side mirrors
 * - Multi-fin rear diffuser + dark recessed rear fascia mesh
 * - Swan-neck GT airfoil rear wing with endplates
 * - Louvered rear engine-deck slats
 */
function buildCarbonAeroAndTrimGeometry(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // 1. Curved front carbon splitter + side aero flicks
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.88, 0.22);
  splitterShape.quadraticCurveTo(-0.92, -0.05, -0.58, -0.18);
  splitterShape.quadraticCurveTo(0, -0.25, 0.58, -0.18);
  splitterShape.quadraticCurveTo(0.92, -0.05, 0.88, 0.22);
  splitterShape.lineTo(-0.88, 0.22);
  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  splitterGeo.rotateX(Math.PI / 2);
  splitterGeo.translate(0, 0.135, -2.07);
  geos.push(splitterGeo);

  // Recessed front grille air dam & horizontal aero strakes
  const frontGrille = new THREE.BoxGeometry(1.16, 0.14, 0.08);
  frontGrille.translate(0, 0.22, -2.18);
  geos.push(frontGrille);

  for (const s of [-1, 1] as const) {
    // Front splitter endplate
    const fEnd = new THREE.BoxGeometry(0.018, 0.11, 0.26);
    fEnd.translate(s * 0.91, 0.18, -2.04);
    geos.push(fEnd);

    // Sculpted side skirt blade + rear shark-fin aero vane
    const skirt = new THREE.BoxGeometry(0.11, 0.028, 1.88);
    skirt.translate(s * 0.87, 0.135, 0.0);
    geos.push(skirt);

    const skirtFin = new THREE.BoxGeometry(0.02, 0.14, 0.22);
    skirtFin.translate(s * 0.91, 0.20, 0.78);
    geos.push(skirtFin);

    // Deep sculpted side air intake frame + horizontal twin splitters behind door
    const intakeBack = new THREE.BoxGeometry(0.08, 0.28, 0.44);
    intakeBack.rotateY(s * 0.14);
    intakeBack.translate(s * 0.935, 0.49, 0.28);
    geos.push(intakeBack);

    for (const iy of [0.44, 0.53]) {
      const vane = new THREE.BoxGeometry(0.11, 0.014, 0.38);
      vane.rotateY(s * 0.14);
      vane.translate(s * 0.955, iy, 0.28);
      geos.push(vane);
    }

    // Gloss-black curved A-pillar frame
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.69, 0.71, -0.98),
      new THREE.Vector3(s * 0.63, 0.94, -0.68),
      new THREE.Vector3(s * 0.56, 1.11, -0.36),
    ]);
    geos.push(new THREE.TubeGeometry(aPillarCurve, 14, 0.022, 8, false));

    // Aerodynamic teardrop side mirror on swept stalk
    const stalk = new THREE.CylinderGeometry(0.01, 0.013, 0.11, 8);
    stalk.rotateZ(s * -0.95);
    stalk.translate(s * 0.87, 0.76, -0.60);
    geos.push(stalk);

    const mirrorCap = new THREE.SphereGeometry(0.062, 14, 10);
    mirrorCap.scale(1.35, 0.62, 0.88);
    mirrorCap.translate(s * 0.95, 0.80, -0.60);
    geos.push(mirrorCap);

    // Recessed dark headlight buckets flush in the front fender crests
    const hlBucket = new THREE.SphereGeometry(0.105, 14, 10);
    hlBucket.scale(0.85, 0.38, 1.8);
    hlBucket.rotateX(0.32);
    hlBucket.rotateY(s * -0.18);
    hlBucket.translate(s * 0.69, 0.505, -1.94);
    geos.push(hlBucket);
  }

  // 2. Dark inner wheel-well arch liners (closes visual gap behind tyres cleanly!)
  const linerCoords: Array<[number, number, number]> = [
    [-0.86, 0.35, -1.325],
    [0.86, 0.35, -1.325],
    [-0.88, 0.35, 1.325],
    [0.88, 0.35, 1.325],
  ];
  for (const [lx, ly, lz] of linerCoords) {
    const liner = new THREE.CylinderGeometry(0.382, 0.382, 0.24, 24, 1, true, -Math.PI * 0.52, Math.PI * 1.04);
    liner.rotateZ(Math.PI / 2);
    liner.translate(lx, ly, lz);
    geos.push(liner);
  }

  // 3. Recessed dark rear mesh grille fascia (frames the full-width LED tail bar cleanly)
  const rearGrille = new THREE.BoxGeometry(1.52, 0.22, 0.055);
  rearGrille.translate(0, 0.585, 2.178);
  geos.push(rearGrille);

  // 4. Aggressive multi-fin carbon rear diffuser framing quad tailpipes
  const diffFloor = new THREE.BoxGeometry(1.56, 0.026, 0.38);
  diffFloor.rotateX(0.16);
  diffFloor.translate(0, 0.20, 2.04);
  geos.push(diffFloor);

  for (const fx of [-0.66, -0.46, -0.07, 0.07, 0.46, 0.66]) {
    const fin = new THREE.BoxGeometry(0.018, 0.16, 0.32);
    fin.translate(fx, 0.23, 2.06);
    geos.push(fin);
  }

  // 5. Sculpted Swan-Neck GT Rear Wing (airfoil profile + curved endplates + twin pylons)
  const wingProfile = new THREE.Shape();
  wingProfile.moveTo(0, 0);
  wingProfile.quadraticCurveTo(0.09, 0.028, 0.24, 0.008);
  wingProfile.quadraticCurveTo(0.12, -0.012, 0, 0);
  const wingSpan = 1.66;
  const wingBlade = new THREE.ExtrudeGeometry(wingProfile, {
    depth: wingSpan,
    bevelEnabled: false,
  });
  wingBlade.rotateY(Math.PI / 2);
  wingBlade.rotateX(-0.08);
  wingBlade.translate(-wingSpan / 2, 0.99, 1.98);
  geos.push(wingBlade);

  for (const s of [-1, 1] as const) {
    // Wing endplate
    const epShape = new THREE.Shape();
    epShape.moveTo(-0.14, -0.07);
    epShape.lineTo(0.18, -0.05);
    epShape.lineTo(0.15, 0.07);
    epShape.lineTo(-0.11, 0.04);
    epShape.closePath();
    const ep = new THREE.ExtrudeGeometry(epShape, { depth: 0.014, bevelEnabled: false });
    ep.rotateY(Math.PI / 2);
    ep.translate(s * (wingSpan / 2 + 0.004), 0.99, 2.09);
    geos.push(ep);

    // Swept swan-neck pylon mounting from top of airfoil down to rear deck
    const pylonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.32, 0.80, 1.86),
      new THREE.Vector3(s * 0.32, 0.98, 1.94),
      new THREE.Vector3(s * 0.32, 1.03, 2.04),
      new THREE.Vector3(s * 0.32, 1.00, 2.06),
    ]);
    geos.push(new THREE.TubeGeometry(pylonCurve, 14, 0.016, 8, false));
  }

  // 6. Sculpted engine-deck slatted louvers over the mid-engine V8
  for (let i = 0; i < 6; i++) {
    const louver = new THREE.BoxGeometry(0.68 - i * 0.025, 0.01, 0.036);
    louver.rotateX(-0.24);
    louver.translate(0, 0.975 - i * 0.022, 0.56 + i * 0.175);
    geos.push(louver);
  }

  return mergeClean(geos);
}

/**
 * Custom Fresnel rim-lit X-Ray ShaderMaterial for crisp translucent engineering view.
 */
function createXRayMaterial(baseHex: number, rimHex: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
      uRimPower: { value: 2.35 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      uniform float uRimPower;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndotv = abs(dot(N, V));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uRimPower);
        vec3 color = mix(uBaseColor, uRimColor, fresnel * 0.76);
        float alpha = clamp(uOpacity + fresnel * 0.45, 0.0, 0.72);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createSupercarShell(): SupercarShell {
  const group = new THREE.Group();
  group.name = 'SupercarShell';

  const defaultSwatch = PAINT_SWATCHES[0];

  // Rich automotive clearcoat paint material
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(defaultSwatch.hex),
    metalness: defaultSwatch.metalness,
    roughness: defaultSwatch.roughness,
    clearcoat: defaultSwatch.clearcoat,
    clearcoatRoughness: defaultSwatch.clearcoatRoughness,
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });

  // Single-pass tinted automotive glass (keeps 60 fps + low draw calls!)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09101a,
    metalness: 0.25,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Satin matte carbon-fiber aero material
  const carbonAeroMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    metalness: 0.3,
    roughness: 0.36,
    envMapIntensity: 1.15,
  });

  // Crisp LED DRL front signature (ice white)
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xe8f6ff });

  // Vivid crimson 3D full-width rear LED tail-light bar
  const tailLedMat = new THREE.MeshBasicMaterial({ color: 0xff1e34 });

  // Fresnel X-Ray materials
  const xrayBodyMat = createXRayMaterial(0x9b2c2c, 0x7dd3fc, 0.13);
  const xrayGlassMat = createXRayMaterial(0x1e293b, 0x38bdf8, 0.08);

  // 1. Main sculpted body hull (painted)
  const bodyGeo = buildMainBodyGeometry();
  const bodyMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
    bodyGeo,
    paintMat
  );
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 2. Painted roof dome, twin fastback flying buttresses & flared fender arch lips
  const roofButtressGeo = buildPaintedRoofAndButtressesGeometry();
  const roofButtressMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
    roofButtressGeo,
    paintMat
  );
  roofButtressMesh.castShadow = true;
  roofButtressMesh.receiveShadow = true;
  group.add(roofButtressMesh);

  // 3. Wrap-around tinted glass canopy & fastback engine window
  const canopyGeo = buildGreenhouseGlassGeometry();
  const canopyMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
    canopyGeo,
    glassMat
  );
  group.add(canopyMesh);

  // 4. Carbon aero package, side mirrors, wheel-well liners, grilles, GT swan-neck wing & louvers
  const aeroGeo = buildCarbonAeroAndTrimGeometry();
  const aeroMesh = new THREE.Mesh(aeroGeo, carbonAeroMat);
  aeroMesh.castShadow = true;
  aeroMesh.receiveShadow = true;
  group.add(aeroMesh);

  // 5. Front 4-point GT LED DRL headlight signatures (flush inside the sculpted fender buckets)
  const drlGeos: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    // Primary swept DRL light blade
    const mainBlade = new THREE.BoxGeometry(0.13, 0.014, 0.22);
    mainBlade.rotateX(0.32);
    mainBlade.rotateY(s * -0.18);
    mainBlade.translate(s * 0.695, 0.53, -1.96);
    drlGeos.push(mainBlade);

    // Lower bumper accent DRL strip
    const lowerStrip = new THREE.BoxGeometry(0.24, 0.012, 0.025);
    lowerStrip.rotateY(s * -0.28);
    lowerStrip.translate(s * 0.64, 0.30, -2.14);
    drlGeos.push(lowerStrip);
  }
  const drlMesh = new THREE.Mesh(mergeClean(drlGeos), drlMat);
  group.add(drlMesh);

  // 6. Full-width 3D rear LED light bar + sculpted side light hooks + central high-mount brake light
  const tailGeos: THREE.BufferGeometry[] = [];
  const mainBar = new THREE.BoxGeometry(1.52, 0.024, 0.032);
  mainBar.translate(0, 0.635, 2.212);
  tailGeos.push(mainBar);

  for (const s of [-1, 1] as const) {
    const hook = new THREE.BoxGeometry(0.18, 0.044, 0.034);
    hook.rotateY(s * 0.22);
    hook.translate(s * 0.72, 0.635, 2.192);
    tailGeos.push(hook);
  }
  const thirdBrake = new THREE.BoxGeometry(0.24, 0.016, 0.024);
  thirdBrake.translate(0, 0.785, 2.175);
  tailGeos.push(thirdBrake);

  const tailMesh = new THREE.Mesh(mergeClean(tailGeos), tailLedMat);
  group.add(tailMesh);

  let currentMode: ShellMode = 'xray';

  const setMode = (mode: ShellMode) => {
    currentMode = mode;
    if (mode === 'off') {
      group.visible = false;
      return;
    }

    group.visible = true;
    const isXray = mode === 'xray';

    bodyMesh.material = isXray ? xrayBodyMat : paintMat;
    bodyMesh.castShadow = !isXray;
    bodyMesh.receiveShadow = !isXray;

    roofButtressMesh.material = isXray ? xrayBodyMat : paintMat;
    roofButtressMesh.castShadow = !isXray;
    roofButtressMesh.receiveShadow = !isXray;

    canopyMesh.material = isXray ? xrayGlassMat : glassMat;

    aeroMesh.visible = !isXray;
    drlMesh.visible = !isXray;
    tailMesh.visible = !isXray;
  };

  const setPaint = (swatchId: PaintSwatchId) => {
    const swatch = PAINT_SWATCHES.find((s) => s.id === swatchId) ?? PAINT_SWATCHES[0];
    paintMat.color.set(swatch.hex);
    paintMat.metalness = swatch.metalness;
    paintMat.roughness = swatch.roughness;
    paintMat.clearcoat = swatch.clearcoat;
    paintMat.clearcoatRoughness = swatch.clearcoatRoughness;
    xrayBodyMat.uniforms.uBaseColor.value.set(swatch.hex);
  };

  const update = (_dt: number) => {
    void currentMode;
  };

  setMode('xray');

  const dispose = () => {
    bodyGeo.dispose();
    roofButtressGeo.dispose();
    canopyGeo.dispose();
    aeroGeo.dispose();
    drlMesh.geometry.dispose();
    tailMesh.geometry.dispose();
    paintMat.dispose();
    glassMat.dispose();
    carbonAeroMat.dispose();
    drlMat.dispose();
    tailLedMat.dispose();
    xrayBodyMat.dispose();
    xrayGlassMat.dispose();
  };

  return { group, setMode, setPaint, update, dispose };
}
