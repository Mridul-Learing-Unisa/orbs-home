/*
 * The house as a small 3D model, projected once (at module load) into SVG points.
 *
 * World units are metres: x to the right, y up, z toward the viewer. The street
 * facade faces +z. The camera stands front-right at drone height and looks across
 * the house with a level gaze, like an architectural photo taken with a shift lens:
 * vertical lines stay vertical and the horizon sits at eye height (screen y = 0).
 *
 * Solid volumes are axis-aligned boxes. Their faces are back-face culled and drawn
 * far to near (painter's algorithm), which is exact for this arrangement of
 * non-intersecting boxes. Rooms are hollow boxes seen through their glazing.
 */

export type V3 = readonly [number, number, number];
type V2 = readonly [number, number];

/* ---------- Camera ---------- */

const EYE: V3 = [22, 5.5, 26];
const LOOK_AT_XZ: V2 = [7, -3];
const FOCAL = 1000;

const fwdLen = Math.hypot(LOOK_AT_XZ[0] - EYE[0], LOOK_AT_XZ[1] - EYE[2]);
const FWD: V2 = [(LOOK_AT_XZ[0] - EYE[0]) / fwdLen, (LOOK_AT_XZ[1] - EYE[2]) / fwdLen];
const RIGHT: V2 = [-FWD[1], FWD[0]];

/** Distance in front of the camera, along its line of sight. */
function viewDepth([x, , z]: V3) {
  return (x - EYE[0]) * FWD[0] + (z - EYE[2]) * FWD[1];
}

export function project(p: V3): V2 {
  const [x, y, z] = p;
  const X = (x - EYE[0]) * RIGHT[0] + (z - EYE[2]) * RIGHT[1];
  const Z = viewDepth(p);
  return [(FOCAL * X) / Z, (-FOCAL * (y - EYE[1])) / Z];
}

/** Screen pixels per metre at a point (for things drawn flat, like trees). */
export const scaleAt = (p: V3) => FOCAL / viewDepth(p);

const r1 = (n: number) => Math.round(n * 10) / 10;
export const pts = (ps: readonly V3[]) =>
  ps
    .map(project)
    .map(([x, y]) => `${r1(x)},${r1(y)}`)
    .join(' ');
export const at = (p: V3) => project(p).map(r1) as unknown as V2;

const dist = (p: V3) => Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]);
const centroid = (ps: readonly V3[]): V3 => {
  const n = ps.length;
  return [ps.reduce((s, p) => s + p[0], 0) / n, ps.reduce((s, p) => s + p[1], 0) / n, ps.reduce((s, p) => s + p[2], 0) / n];
};

/** Axis-aligned quad on a plane, from two opposite corners (one coordinate shared). */
export function rect(a: V3, b: V3): V3[] {
  if (a[2] === b[2]) return [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]], [a[0], b[1], a[2]]]; // z-plane
  if (a[0] === b[0]) return [[a[0], a[1], a[2]], [a[0], a[1], b[2]], [a[0], b[1], b[2]], [a[0], b[1], a[2]]]; // x-plane
  return [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]]; // y-plane
}

/* ---------- Boxes and faces ---------- */

export interface Material {
  front: string;
  side: string;
  top: string;
}

interface Box {
  id: string;
  min: V3;
  max: V3;
  mat: Material;
}

export interface Face {
  /** `${box id}-${side}`, used to attach details (windows, doors…) to a face. */
  id: string;
  points: string;
  fill: string;
  dist: number;
}

type Side = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

function boxQuads({ min: [x0, y0, z0], max: [x1, y1, z1] }: Pick<Box, 'min' | 'max'>): Record<Side, { q: V3[]; n: V3 }> {
  return {
    front: { q: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1] },
    back: { q: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1] },
    right: { q: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0] },
    left: { q: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0] },
    top: { q: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0] },
    bottom: { q: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0] },
  };
}

const faces = (q: V3[], n: V3, sign = 1) => {
  const c = centroid(q);
  return sign * (n[0] * (EYE[0] - c[0]) + n[1] * (EYE[1] - c[1]) + n[2] * (EYE[2] - c[2])) > 0;
};

function shade(mat: Material, side: Side) {
  if (side === 'top') return mat.top;
  if (side === 'front' || side === 'back') return mat.front;
  return mat.side;
}

/** Visible outward faces of the boxes, far to near. */
function solidFaces(boxes: Box[]): Face[] {
  const out: Face[] = [];
  for (const b of boxes) {
    for (const [side, { q, n }] of Object.entries(boxQuads(b)) as [Side, { q: V3[]; n: V3 }][]) {
      if (!faces(q, n)) continue;
      out.push({ id: `${b.id}-${side}`, points: pts(q), fill: shade(b.mat, side), dist: dist(centroid(q)) });
    }
  }
  return out.sort((a, b) => b.dist - a.dist);
}

/** Inside surfaces of a hollow room (walls, floor, ceiling) visible from the camera. */
function roomShell(min: V3, max: V3, colours: { wall: string; side: string; floor: string; ceiling: string }): Face[] {
  const quads = boxQuads({ min, max });
  const out: Face[] = [];
  const surfaces: [Side, string][] = [
    ['back', colours.wall],
    ['left', colours.side],
    ['right', colours.side],
    ['bottom', colours.floor],
    ['top', colours.ceiling],
  ];
  for (const [side, fill] of surfaces) {
    const { q, n } = quads[side];
    // Seen from inside, so the surface faces the opposite way to the box's outer face.
    if (!faces(q, n, -1)) continue;
    out.push({ id: side, points: pts(q), fill, dist: dist(centroid(q)) });
  }
  return out.sort((a, b) => b.dist - a.dist);
}

/* ---------- Materials ---------- */

const CONCRETE: Material = { front: '#e4e1db', side: '#aeaaa3', top: '#eeece7' };
const STONE: Material = { front: '#c7c2b9', side: '#a29d94', top: '#d8d4cc' };
const SLAB: Material = { front: '#f2f0eb', side: '#c9c6bf', top: '#e7e5e0' };
const TIMBER: Material = { front: '#7a5236', side: '#523624', top: '#8a6446' };
const HEDGE: Material = { front: '#33402f', side: '#273225', top: '#3e4c39' };

/* ---------- Exterior ---------- */

const BOXES: Box[] = [
  { id: 'blade', min: [-1.4, 0, -10], max: [-0.8, 4.6, 2.6], mat: CONCRETE },
  { id: 'terraceL', min: [-0.8, 0, 0], max: [9, 0.25, 5], mat: STONE },
  { id: 'terraceR', min: [9, 0, -1.2], max: [18.4, 0.25, 5], mat: STONE },
  { id: 'living', min: [0, 0.25, -9], max: [9, 3.6, 0], mat: CONCRETE },
  { id: 'livingRoof', min: [-0.6, 3.6, -9.4], max: [9.6, 3.95, 0.9], mat: SLAB },
  { id: 'kitchen', min: [9, 0.25, -9], max: [17, 3.6, -1.2], mat: CONCRETE },
  { id: 'kitchenRoof', min: [8.8, 3.6, -9.4], max: [17.5, 3.95, -0.6], mat: SLAB },
  { id: 'upper', min: [1.5, 3.95, -8], max: [11.5, 7, 1.6], mat: TIMBER },
  { id: 'upperRoof', min: [1.3, 7, -8.2], max: [11.7, 7.25, 1.8], mat: SLAB },
  { id: 'hedgeL', min: [-6.5, 0, -6], max: [-1.6, 1, 3], mat: HEDGE },
  { id: 'hedgeR', min: [19, 0, -8], max: [24, 1.1, 2], mat: HEDGE },
];

export const FACES = solidFaces(BOXES);

/* ---------- Rooms (seen through the glass) ---------- */

export interface Room {
  /** Index into useHome().lights. */
  light: 0 | 1 | 2;
  glass: string;
  /** Mullion lines as [x1, y1, x2, y2]. */
  mullions: [number, number, number, number][];
  shell: Face[];
  /** Flat décor on walls and floor (rugs, art), drawn before furniture. */
  flats: Face[];
  furniture: Face[];
  /** Screen point the room's light comes from, and how far it reaches. */
  lamp: V2;
  lampReach: number;
  /** Lamp shades, pendants: drawn glowing over the room at full brightness. */
  glowing: Face[];
}

const line = (a: V3, b: V3): [number, number, number, number] => {
  const [x1, y1] = at(a);
  const [x2, y2] = at(b);
  return [x1, y1, x2, y2];
};

const mat = (front: string, side: string, top: string): Material => ({ front, side, top });
const LINEN = mat('#cfc3b2', '#b3a691', '#ddd2c2');
const WALNUT = mat('#5c3f2b', '#432d1f', '#6e4c34');
const LAMP = mat('#ffe2b3', '#f3c98d', '#fff0d6');

function room(
  light: Room['light'],
  glassA: V3,
  glassB: V3,
  mullionXs: number[],
  shell: { min: V3; max: V3; wall: string; side: string; floor: string; ceiling: string },
  flats: { q: V3[]; fill: string }[],
  furniture: Box[],
  glowing: Box[],
  lamp: V3,
  lampReachM: number,
): Room {
  const z = glassA[2];
  return {
    light,
    glass: pts(rect(glassA, glassB)),
    mullions: mullionXs.map((x) => line([x, glassA[1], z], [x, glassB[1], z])),
    shell: roomShell(shell.min, shell.max, shell),
    flats: flats.map((f, i) => ({ id: `flat-${i}`, points: pts(f.q), fill: f.fill, dist: 0 })),
    furniture: solidFaces(furniture),
    lamp: at(lamp),
    lampReach: lampReachM * scaleAt(lamp),
    glowing: solidFaces(glowing),
  };
}

export const ROOMS: Record<'living' | 'kitchen' | 'bedroom', Room> = {
  living: room(
    0,
    [0.35, 0.3, 0],
    [8.65, 3.45, 0],
    [2.4, 4.5, 6.55],
    { min: [0.35, 0.25, -8.6], max: [8.65, 3.55, 0], wall: '#efe4d4', side: '#e1d4c1', floor: '#b48a62', ceiling: '#f4ece0' },
    [
      { q: rect([2.2, 0.26, -6.6], [5.8, 0.26, -3.9]), fill: '#d9cebd' },
      { q: rect([3.0, 1.6, -8.58], [5.0, 2.8, -8.58]), fill: '#c48d5a' },
      { q: rect([5.3, 1.9, -8.58], [6.1, 2.8, -8.58]), fill: '#556a73' },
    ],
    [
      { id: 'sofa', min: [1.8, 0.25, -8.0], max: [6.2, 0.75, -6.9], mat: LINEN },
      { id: 'sofaBack', min: [1.8, 0.75, -8.0], max: [6.2, 1.25, -7.6], mat: LINEN },
      { id: 'table', min: [3.2, 0.25, -5.6], max: [4.8, 0.62, -4.6], mat: WALNUT },
      { id: 'pole', min: [7.4, 0.25, -7.6], max: [7.48, 1.7, -7.52], mat: mat('#2a2522', '#1e1a18', '#2a2522') },
      { id: 'plant', min: [0.8, 0.25, -8.1], max: [1.3, 1.7, -7.6], mat: mat('#4f6342', '#3c4c33', '#5d7350') },
    ],
    [{ id: 'shade', min: [7.15, 1.6, -7.85], max: [7.75, 2.05, -7.25], mat: LAMP }],
    [7.45, 1.8, -7.55],
    7,
  ),
  kitchen: room(
    1,
    [12.0, 0.3, -1.2],
    [16.7, 3.45, -1.2],
    [14.35],
    { min: [9.3, 0.25, -8.6], max: [16.7, 3.55, -1.2], wall: '#e9e2d8', side: '#dcd2c5', floor: '#9c8a76', ceiling: '#f2ede6' },
    [{ q: rect([12.4, 1.5, -8.58], [16.5, 2.25, -8.58]), fill: '#cfc9c0' }],
    [
      { id: 'cabinets', min: [9.3, 0.25, -8.6], max: [16.7, 1.45, -8.0], mat: mat('#3f3a35', '#2e2a26', '#d8d2c9') },
      { id: 'island', min: [12.4, 0.25, -5.4], max: [15.8, 0.95, -4.4], mat: mat('#2e2b28', '#24211f', '#e8e4dd') },
      { id: 'top', min: [12.3, 0.95, -5.5], max: [15.9, 1.02, -4.3], mat: mat('#efebe4', '#d9d4cb', '#f6f3ee') },
      ...[12.9, 14.1, 15.3].map((x, i) => ({ id: `stool${i}`, min: [x - 0.18, 0.25, -4.25] as V3, max: [x + 0.18, 1.0, -3.9] as V3, mat: mat('#2b2b2b', '#1f1f1f', '#3a3a3a') })),
    ],
    [13.1, 14.1, 15.1].map((x, i) => ({ id: `pendant${i}`, min: [x - 0.15, 2.35, -5.05] as V3, max: [x + 0.15, 2.6, -4.75] as V3, mat: LAMP })),
    [14.1, 2.4, -4.9],
    5,
  ),
  bedroom: room(
    2,
    [2.8, 4.55, 1.6],
    [10.6, 6.55, 1.6],
    [5.4, 8.0],
    { min: [1.8, 3.95, -7.7], max: [11.2, 6.95, 1.6], wall: '#e2d3c0', side: '#d2c1aa', floor: '#9a7656', ceiling: '#efe6da' },
    [{ q: rect([4.6, 5.5, -7.68], [7.4, 6.3, -7.68]), fill: '#9fb0b6' }],
    [
      { id: 'headboard', min: [3.6, 3.95, -7.7], max: [8.4, 5.2, -7.45], mat: mat('#8c7a66', '#6e5f4f', '#9a8873') },
      { id: 'bed', min: [3.8, 3.95, -7.45], max: [8.2, 4.5, -5.2], mat: mat('#e8e2d8', '#cfc7ba', '#f2ede5') },
      { id: 'throw', min: [3.8, 4.5, -6.2], max: [8.2, 4.56, -5.2], mat: mat('#6d7f8c', '#55646f', '#7d909e') },
      { id: 'sideL', min: [2.9, 3.95, -7.6], max: [3.5, 4.5, -7.0], mat: WALNUT },
      { id: 'sideR', min: [8.5, 3.95, -7.6], max: [9.1, 4.5, -7.0], mat: WALNUT },
    ],
    [3.2, 8.8].map((x, i) => ({ id: `sconce${i}`, min: [x - 0.15, 5.0, -7.68] as V3, max: [x + 0.15, 5.3, -7.6] as V3, mat: LAMP })),
    [6, 5.1, -7.4],
    6,
  ),
};

/* ---------- Details on faces ---------- */

/** Vertical lines across a z-plane (front) or x-plane (side) face, e.g. timber boards. */
function boards(from: V3, to: V3, step: number, skip?: (u: number, y0: number, y1: number) => [number, number][]) {
  const out: [number, number, number, number][] = [];
  const alongX = from[2] === to[2];
  const u0 = alongX ? from[0] : from[2];
  const u1 = alongX ? to[0] : to[2];
  for (let u = Math.min(u0, u1) + step; u < Math.max(u0, u1) - 0.01; u += step) {
    const spans = skip ? skip(u, from[1], to[1]) : [[from[1], to[1]] as [number, number]];
    for (const [ya, yb] of spans) {
      const a: V3 = alongX ? [u, ya, from[2]] : [from[0], ya, u];
      const b: V3 = alongX ? [u, yb, from[2]] : [from[0], yb, u];
      out.push(line(a, b));
    }
  }
  return out;
}

const BED_WIN = { x0: 2.8, x1: 10.6, y0: 4.55, y1: 6.55 };
export const UPPER_FRONT_BOARDS = boards([1.5, 3.95, 1.601], [11.5, 7, 1.601], 0.22, (u, y0, y1) =>
  u > BED_WIN.x0 && u < BED_WIN.x1 ? [[y0, BED_WIN.y0], [BED_WIN.y1, y1]] : [[y0, y1]],
);
export const UPPER_SIDE_BOARDS = boards([11.501, 3.95, -8], [11.501, 7, 1.6], 0.22);
export const BLADE_JOINTS = [1.15, 2.3, 3.45].flatMap((y) => [
  line([-0.799, y, -10], [-0.799, y, 2.6]),
  line([-1.4, y, 2.601], [-0.8, y, 2.601]),
]);

export const DETAILS = {
  livingSoffit: pts(rect([0, 2.9, 0.001], [9, 3.6, 0.001])),
  kitchenSoffit: pts(rect([9, 2.9, -1.199], [17, 3.6, -1.199])),
  upperSoffit: pts(rect([1.5, 6.55, 1.601], [11.5, 7, 1.601])),
  aoL: pts(rect([0, 0.251, 0], [9, 0.251, 0.9])),
  aoR: pts(rect([9, 0.251, -1.2], [17, 0.251, -0.3])),
  spillLiving: pts([[0.6, 0.252, 0], [8.4, 0.252, 0], [9.4, 0.252, 4.6], [-0.4, 0.252, 4.6]]),
  spillKitchen: pts([[12.1, 0.252, -1.2], [16.6, 0.252, -1.2], [17.4, 0.252, 2.6], [11.4, 0.252, 2.6]]),
  door: pts(rect([10.0, 0.25, -1.199], [11.2, 3.25, -1.199])),
  doorHandle: line([11.0, 1.0, -1.198], [11.0, 2.0, -1.198]),
  led: at([11.45, 1.55, -1.198]),
  battery: pts(rect([17.001, 0.9, -6.2], [17.001, 2.0, -5.4])),
  energy: line([17.002, 3.6, -5.8], [17.002, 2.0, -5.8]),
  bladeWash: pts(rect([-0.799, 0, -1.5], [-0.799, 4.6, 2.6])),
  bladeWashFront: pts(rect([-1.4, 0, 2.601], [-0.8, 4.6, 2.601])),
  sweep: pts([[-0.8, 0.27, 0.05], [9.05, 0.27, 0.05], [9.05, 0.27, -1.15], [17.05, 0.27, -1.15], [17.05, 0.27, -9]]),
};

/* ---------- Solar array on the kitchen roof (tilted toward the front) ---------- */

const SOLAR_COLS = [12.0, 13.75, 15.5];
const SOLAR_ROWS = [-1.6, -3.9, -6.2];
export const SOLAR = SOLAR_ROWS.flatMap((zf) =>
  SOLAR_COLS.map((x) => {
    const q: V3[] = [[x, 3.98, zf], [x + 1.6, 3.98, zf], [x + 1.6, 4.62, zf - 1.15], [x, 4.62, zf - 1.15]];
    return {
      points: pts(q),
      cells: [
        line([x + 0.53, 3.98, zf], [x + 0.53, 4.62, zf - 1.15]),
        line([x + 1.07, 3.98, zf], [x + 1.07, 4.62, zf - 1.15]),
        line([x, 4.3, zf - 0.575], [x + 1.6, 4.3, zf - 0.575]),
      ],
    };
  }),
).reverse(); // back rows first

const solarXs = SOLAR.flatMap((s) => s.points.split(' ').map((p) => Number(p.split(',')[0])));
const solarYs = SOLAR.flatMap((s) => s.points.split(' ').map((p) => Number(p.split(',')[1])));
export const SOLAR_BOUNDS = {
  x: Math.min(...solarXs),
  y: Math.min(...solarYs),
  w: Math.max(...solarXs) - Math.min(...solarXs),
  h: Math.max(...solarYs) - Math.min(...solarYs),
};

/* ---------- Pool ---------- */

const WATER_Y = -0.12;
export const POOL = {
  coping: pts(rect([0.8, 0.01, 6.1], [13.2, 0.01, 10.9])),
  farWall: pts(rect([1.2, WATER_Y, 6.5], [12.8, 0.01, 6.5])),
  leftWall: pts(rect([1.2, WATER_Y, 6.5], [1.2, 0.01, 10.5])),
  water: pts(rect([1.2, WATER_Y, 6.5], [12.8, WATER_Y, 10.5])),
};

/** A shape mirrored in the water surface. */
const mirror = (q: V3[]) => q.map(([x, y, z]) => [x, 2 * WATER_Y - y, z] as V3);
export const REFLECTIONS = {
  living: pts(mirror(rect([0.35, 0.3, 0], [8.65, 3.45, 0]))),
  kitchen: pts(mirror(rect([12.0, 0.3, -1.2], [16.7, 3.45, -1.2]))),
  bedroom: pts(mirror(rect([2.8, 4.55, 1.6], [10.6, 6.55, 1.6]))),
  body: pts(mirror([[-0.6, 0.25, 0.9], [17.5, 0.25, -0.6], [17.5, 3.95, -0.6], [11.7, 3.95, 1.8], [11.7, 7.25, 1.8], [1.3, 7.25, 1.8], [1.3, 3.95, 0.9], [-0.6, 3.95, 0.9]])),
};

/* ---------- Garden lights ---------- */

export const BOLLARDS = ([[0.1, 7], [0.1, 10], [13.9, 7], [13.9, 10], [18.9, 4.2]] as V2[]).map(([x, z]) => ({
  post: pts(rect([x - 0.06, 0, z + 0.06], [x + 0.06, 0.6, z + 0.06])),
  head: at([x, 0.6, z]),
  scale: scaleAt([x, 0, z]),
}));

/* ---------- Landscape ---------- */

/** Trees as flat silhouettes: base point, height and pixels per metre there. */
export const TREES = ([[-6, -14, 9], [21, -13, 7.5], [-10, -5, 6.5], [26, -2, 5.5]] as [number, number, number][]).map(([x, z, h]) => ({
  base: at([x, 0, z]),
  h,
  scale: scaleAt([x, 0, z]),
}));

/* TREELINE is defined after VIEW, below: it's drawn in screen space. */

/* ---------- Framing ---------- */

const framePts = FACES.filter((f) => !f.id.startsWith('hedge')).flatMap((f) => f.points.split(' ').map((p) => p.split(',').map(Number)));
const fx = framePts.map((p) => p[0]);
const fy = framePts.map((p) => p[1]);
const FRAME = { x0: Math.min(...fx), x1: Math.max(...fx), y0: Math.min(...fy), y1: Math.max(...fy) };
const PAD = 0.08 * (FRAME.x1 - FRAME.x0);

/** viewBox around the house, with room around it. The sky and ground run past it. */
export const VIEW = {
  x: FRAME.x0 - PAD,
  y: FRAME.y0 - PAD,
  w: FRAME.x1 - FRAME.x0 + PAD * 2,
  h: FRAME.y1 - FRAME.y0 + PAD * 2,
};

/**
 * A soft band of distant woodland sitting on the horizon. Drawn straight in screen
 * space, as if at a constant great distance, so it never distorts near the edges.
 */
export const TREELINE = (() => {
  const x0 = VIEW.x - VIEW.w * 2;
  const x1 = VIEW.x + VIEW.w * 3;
  const step = VIEW.w / 160;
  const ps: string[] = [`${r1(x0)},${r1(VIEW.h * 0.02)}`];
  for (let x = x0; x <= x1; x += step) {
    const u = x / VIEW.w;
    const h = 0.022 + 0.008 * Math.sin(u * 23) + 0.006 * Math.sin(u * 61 + 1.3) + 0.004 * Math.sin(u * 157);
    ps.push(`${r1(x)},${r1(-h * VIEW.h)}`);
  }
  ps.push(`${r1(x1)},${r1(VIEW.h * 0.02)}`);
  return ps.join(' ');
})();
