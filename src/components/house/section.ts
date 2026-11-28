/*
 * The interior: a "dollhouse" section through the same house.
 *
 * The building is cut by a vertical plane just behind the street facade (z = CUT).
 * Walls and slabs the plane slices through are drawn solid (architectural poché);
 * behind them the three rooms open up: living and kitchen side by side on the
 * ground floor, the bedroom above. Windows sit in the back walls.
 *
 * Everything is built for a given camera, because stepping inside is a real camera
 * move: it starts from the exterior's corner view (so the cut-open house lines up
 * exactly with the house you were looking at) and orbits round to face the section
 * square-on. SECTION is the settled, square-on view; sectionAt(t) is any point on
 * that flight.
 */
import { bounds, makeCamera, rect } from './camera';
import type { Box, Face, Line, Material, ShellColours, V2, V3 } from './camera';
import { EXTERIOR_CAMERA, VIEW as EXTERIOR_VIEW } from './geometry';

type Camera = ReturnType<typeof makeCamera>;

/** The section plane. Everything in front of it is cut away. */
const CUT = -0.9;
const BACK_L = -8.7; // ground-floor back wall
const BACK_U = -7.7; // upper-floor back wall
const WALL_L = BACK_L + 0.02;

const mat = (front: string, side: string, top: string): Material => ({ front, side, top });
const LINEN = mat('#cfc3b2', '#b3a691', '#ddd2c2');
const WALNUT = mat('#5c3f2b', '#432d1f', '#6e4c34');
const DARK = mat('#2b2b2e', '#202023', '#38383c');
const LAMP = mat('#ffe2b3', '#f3c98d', '#fff0d6');

export type RoomId = 'living' | 'kitchen' | 'bedroom';
export type WindowId = 'living' | 'kitchen' | 'bedHigh' | 'bedSide';

/* ---------- The model, in world space ---------- */

interface RoomModel {
  id: RoomId;
  light: 0 | 1 | 2;
  min: V3;
  max: V3;
  colours: ShellColours;
  flats: { id: string; q: V3[]; fill: string }[];
  furniture: Box[];
  glowing: Box[];
  windows: { id: WindowId; a: V3; b: V3; mullions: number[] }[];
  lamp: V3;
  reach: number;
}

const ROOM_MODELS: RoomModel[] = [
  {
    id: 'living',
    light: 0,
    min: [0.3, 0.25, BACK_L],
    max: [8.85, 3.6, CUT],
    colours: { wall: '#efe4d4', side: '#e1d4c1', floor: '#b48a62', ceiling: '#f4ece0' },
    flats: [{ id: 'rug', q: rect([1.9, 0.26, -6.9], [6.9, 0.26, -2.4]), fill: '#d9cebd' }],
    furniture: [
      { id: 'console', min: [2.2, 0.25, -8.7], max: [6.4, 0.6, -8.25], mat: WALNUT },
      { id: 'spkL', min: [1.0, 0.25, -8.6], max: [1.5, 1.55, -8.15], mat: DARK },
      { id: 'spkR', min: [7.05, 0.25, -8.6], max: [7.55, 1.55, -8.15], mat: DARK },
      { id: 'plant', min: [0.6, 0.25, -6.6], max: [1.05, 1.55, -6.15], mat: mat('#4f6342', '#3c4c33', '#5d7350') },
      { id: 'table', min: [3.4, 0.25, -6.2], max: [5.2, 0.58, -5.3], mat: WALNUT },
      // The sofa faces the screen on the back wall: seen from behind.
      { id: 'seat', min: [2.2, 0.25, -4.4], max: [6.4, 0.7, -3.4], mat: LINEN },
      { id: 'armL', min: [2.0, 0.25, -4.4], max: [2.2, 0.95, -3.05], mat: LINEN },
      { id: 'armR', min: [6.4, 0.25, -4.4], max: [6.6, 0.95, -3.05], mat: LINEN },
      { id: 'back', min: [2.2, 0.25, -3.4], max: [6.4, 1.25, -3.05], mat: LINEN },
      { id: 'pole', min: [7.9, 0.25, -4.0], max: [7.96, 1.75, -3.94], mat: DARK },
      { id: 'projector', min: [4.05, 3.38, -2.3], max: [4.6, 3.55, -1.85], mat: DARK },
    ],
    glowing: [{ id: 'shade', min: [7.65, 1.7, -4.25], max: [8.2, 2.15, -3.7], mat: LAMP }],
    windows: [{ id: 'living', a: [1.9, 0.75, BACK_L + 0.01], b: [6.7, 3.25, BACK_L + 0.01], mullions: [3.5, 5.1] }],
    lamp: [7.9, 1.9, -4.0],
    reach: 6,
  },
  {
    id: 'kitchen',
    light: 1,
    min: [9.15, 0.25, BACK_L],
    max: [16.7, 3.6, CUT],
    colours: { wall: '#e9e2d8', side: '#dcd2c5', floor: '#9c8a76', ceiling: '#f2ede6' },
    flats: [],
    furniture: [
      { id: 'pantry', min: [9.15, 0.25, -8.7], max: [10.5, 3.4, -8.1], mat: mat('#4a3f35', '#3a3129', '#5a4d41') },
      { id: 'base', min: [10.5, 0.25, -8.7], max: [16.7, 1.12, -8.1], mat: mat('#3f3a35', '#2e2a26', '#3f3a35') },
      { id: 'counter', min: [10.5, 1.12, -8.75], max: [16.7, 1.2, -8.0], mat: mat('#efebe4', '#d9d4cb', '#f6f3ee') },
      { id: 'island', min: [11.4, 0.25, -5.4], max: [14.9, 0.95, -4.4], mat: mat('#2e2b28', '#24211f', '#e8e4dd') },
      { id: 'top', min: [11.3, 0.95, -5.5], max: [15.0, 1.02, -4.3], mat: mat('#efebe4', '#d9d4cb', '#f6f3ee') },
      ...[11.9, 13.15, 14.4].map((x, i) => ({
        id: `stool${i}`,
        min: [x - 0.18, 0.25, -4.2] as V3,
        max: [x + 0.18, 0.95, -3.85] as V3,
        mat: DARK,
      })),
    ],
    glowing: [12.15, 13.15, 14.15].map((x, i) => ({
      id: `pendant${i}`,
      min: [x - 0.15, 2.35, -5.05] as V3,
      max: [x + 0.15, 2.6, -4.75] as V3,
      mat: LAMP,
    })),
    windows: [{ id: 'kitchen', a: [10.9, 1.55, BACK_L + 0.01], b: [15.6, 3.05, BACK_L + 0.01], mullions: [13.25] }],
    lamp: [13.15, 2.4, -4.9],
    reach: 5,
  },
  {
    id: 'bedroom',
    light: 2,
    min: [1.8, 3.95, BACK_U],
    max: [11.2, 7.0, CUT],
    colours: { wall: '#e2d3c0', side: '#d2c1aa', floor: '#9a7656', ceiling: '#efe6da' },
    flats: [{ id: 'rug', q: rect([3.8, 3.96, -6.2], [9.2, 3.96, -3.4]), fill: '#cbbfae' }],
    furniture: [
      { id: 'wardrobe', min: [1.8, 3.95, -7.7], max: [3.2, 6.6, -6.9], mat: mat('#8a7560', '#6c5b49', '#97826c') },
      { id: 'headboard', min: [4.4, 3.95, -7.7], max: [8.6, 5.1, -7.45], mat: mat('#8c7a66', '#6e5f4f', '#9a8873') },
      { id: 'bed', min: [4.6, 3.95, -7.45], max: [8.4, 4.5, -5.2], mat: mat('#e8e2d8', '#cfc7ba', '#f2ede5') },
      { id: 'pillowL', min: [4.9, 4.5, -7.4], max: [6.3, 4.75, -7.0], mat: mat('#f4f0ea', '#ddd7ce', '#fbf8f4') },
      { id: 'pillowR', min: [6.7, 4.5, -7.4], max: [8.1, 4.75, -7.0], mat: mat('#f4f0ea', '#ddd7ce', '#fbf8f4') },
      { id: 'throw', min: [4.6, 4.5, -6.2], max: [8.4, 4.56, -5.2], mat: mat('#6d7f8c', '#55646f', '#7d909e') },
      { id: 'sideL', min: [3.6, 3.95, -7.6], max: [4.2, 4.5, -7.0], mat: WALNUT },
      { id: 'sideR', min: [8.8, 3.95, -7.6], max: [9.4, 4.5, -7.0], mat: WALNUT },
    ],
    glowing: [3.9, 9.1].map((x, i) => ({
      id: `sconce${i}`,
      min: [x - 0.15, 5.0, -7.68] as V3,
      max: [x + 0.15, 5.3, -7.6] as V3,
      mat: LAMP,
    })),
    windows: [
      { id: 'bedHigh', a: [4.6, 5.65, BACK_U + 0.01], b: [8.4, 6.7, BACK_U + 0.01], mullions: [6.5] },
      { id: 'bedSide', a: [9.6, 4.3, BACK_U + 0.01], b: [10.9, 6.7, BACK_U + 0.01], mullions: [] },
    ],
    lamp: [6.5, 5.2, -7.3],
    reach: 5.5,
  },
];

/**
 * Walls and slabs whose outer faces show when seen from an angle. Front faces are the
 * cut. Each is pulled in by a few centimetres from the exterior's matching volume, so
 * at the start of stepping inside (when the cutaway lies exactly under the exterior)
 * nothing of it can peek past the exterior's outline, not even an anti-aliased edge.
 */
const CUT_FILL = '#121215';
const IN = 0.04;
const STRUCTURE: Box[] = [
  { id: 'kwall', min: [16.7, 0.25, -9 + IN], max: [17 - IN, 3.6, CUT], mat: mat(CUT_FILL, '#aeaaa3', '#c9c6bf') },
  { id: 'uwall', min: [11.2, 3.95, -8 + IN], max: [11.5 - IN, 7 - IN, CUT], mat: mat(CUT_FILL, '#523624', '#8a6446') },
  { id: 'kroof', min: [11.5, 3.6 + IN, -9.4 + IN], max: [17.5 - IN, 3.95 - IN, CUT], mat: mat(CUT_FILL, '#c9c6bf', '#e7e5e0') },
  { id: 'roof', min: [1.3 + IN, 7 + IN, -8.2 + IN], max: [11.7 - IN, 7.25 - IN, CUT], mat: mat(CUT_FILL, '#c9c6bf', '#e7e5e0') },
  // Only its cut face is drawn: the exterior has no slab below ground to hide its sides.
  { id: 'base', min: [-0.6, -0.45, -9.4], max: [17, 0.25, CUT], mat: mat(CUT_FILL, '#8f8b84', '#8f8b84') },
];

/** Sections through walls and slabs on the cut plane: [x0, y0, x1, y1]. */
const CUTS: [number, number, number, number][] = [
  [-0.6, -0.45, 17.5, 0.25], // ground slab
  [0, 0.25, 0.3, 3.6], // living outer wall
  [8.85, 0.25, 9.15, 3.6], // party wall
  [16.7, 0.25, 17.0, 3.6], // kitchen outer wall
  [-0.6, 3.6, 17.5, 3.95], // first-floor slab / kitchen roof
  [1.5, 3.95, 1.8, 7.0], // bedroom walls
  [11.2, 3.95, 11.5, 7.0],
  [1.3, 7.0, 11.7, 7.25], // roof
];

const OUTLINE_XY: [number, number][] = [
  [-0.6, 0.25], [-0.6, 3.95], [1.3, 3.95], [1.3, 7.25], [11.7, 7.25],
  [11.7, 3.95], [17.5, 3.95], [17.5, 0.25], [-0.6, 0.25],
];

const SCREEN_RECT: [V3, V3] = [[2.3, 0.85, -8.6], [6.3, 3.1, -8.6]];

const SENSOR_CORNERS: { room: 0 | 1 | 2; at: V3; dir: 1 | -1 }[] = [
  { room: 0, at: [0.5, 3.45, -8.5], dir: 1 },
  { room: 1, at: [16.5, 3.45, -8.5], dir: -1 },
  { room: 2, at: [10.95, 6.85, -7.5], dir: -1 },
];

/* ---------- Projection ---------- */

export interface Win {
  id: WindowId;
  points: string;
  /** Screen bounding box: sky gradient, sun/moon placement and blind pivot use it. */
  box: { x: number; y: number; w: number; h: number };
  mullions: Line[];
}

export interface InteriorRoom {
  id: RoomId;
  light: 0 | 1 | 2;
  /** The room's opening on the section plane: its darkness and spotlight veil. */
  opening: string;
  box: { x: number; y: number; w: number; h: number };
  shell: Face[];
  flats: { id: string; points: string; fill: string }[];
  furniture: Face[];
  glowing: Face[];
  windows: Win[];
  lamp: V2;
  lampReach: number;
}

/** Convex hull of screen points (for the projector's beam at any angle). */
function hull(points: V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: V2[]) => {
    const out: V2[] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

export function buildSection(cam: Camera) {
  const { pts, at, line, scaleAt, solidFaces, roomShell } = cam;
  const spot = (p: V3) => {
    const [x, y] = at(p);
    return { x, y, s: scaleAt(p) };
  };
  const cut = (x0: number, y0: number, x1: number, y1: number) => pts(rect([x0, y0, CUT], [x1, y1, CUT]));

  const rooms = Object.fromEntries(
    ROOM_MODELS.map((m) => {
      const opening = pts(rect([m.min[0], m.min[1], CUT], [m.max[0], m.max[1], CUT]));
      const room: InteriorRoom = {
        id: m.id,
        light: m.light,
        opening,
        box: bounds([opening]),
        shell: roomShell(m.min, m.max, m.colours),
        flats: m.flats.map((f) => ({ id: f.id, points: pts(f.q), fill: f.fill })),
        furniture: solidFaces(m.furniture),
        glowing: solidFaces(m.glowing),
        windows: m.windows.map((w) => {
          const points = pts(rect(w.a, w.b));
          return {
            id: w.id,
            points,
            box: bounds([points]),
            mullions: w.mullions.map((x) => line([x, w.a[1], w.a[2]], [x, w.b[1], w.a[2]])),
          };
        }),
        lamp: at(m.lamp),
        lampReach: m.reach * scaleAt(m.lamp),
      };
      return [m.id, room];
    }),
  ) as Record<RoomId, InteriorRoom>;

  const lens = at([4.32, 3.42, -2.3]);
  const figure = (x: number, z: number, y: number, h: number) => ({ ...spot([x, y, z]), h });
  const poche = CUTS.map((c) => cut(...c));
  const lock = spot([17.85, 1.6, CUT]);

  return {
    rooms,
    windows: Object.values(rooms).flatMap((r) => r.windows),
    /** Outer faces of cut walls and slabs (their cut faces are drawn as poché). */
    structure: solidFaces(STRUCTURE).filter((f) => !f.id.startsWith('base-') || f.id === 'base-front'),
    poche,
    outline: pts(OUTLINE_XY.map(([x, y]) => [x, y, CUT] as V3)),
    solar: [-1.6, -3.9, -6.2].flatMap((zf) =>
      [12.0, 13.75, 15.5].map((x) =>
        pts([[x, 3.98, zf], [x + 1.6, 3.98, zf], [x + 1.6, 4.62, zf - 1.15], [x, 4.62, zf - 1.15]]),
      ),
    ),
    thermostat: spot([8.05, 1.95, WALL_L]),
    vent: pts(rect([6.95, 3.28, WALL_L], [8.35, 3.44, WALL_L])),
    /** Three wavy lines drifting down from the vent. */
    airflow: [7.2, 7.65, 8.1].map((x0) => {
      const ps: V3[] = [];
      for (let k = 0; k <= 12; k++) ps.push([x0 + Math.sin(k * 0.9) * 0.08, 3.26 - k * 0.12, WALL_L + k * 0.05]);
      return 'M' + ps.map((p) => at(p).join(',')).join(' L');
    }),
    speakers: [1.25, 7.3].map((x) => ({
      cones: [0.65, 1.15].map((y) => ({ c: at([x, y, -8.14]), r: 0.17 * scaleAt([x, y, -8.14]) })),
      waves: { c: at([x, 1.0, -8.14]), r: 0.5 * scaleAt([x, 1.0, -8.14]) },
    })),
    battery: pts(rect([16.69, 0.6, -6.4], [16.69, 1.9, -5.4])),
    batteryLevel: pts(rect([16.68, 0.7, -6.25], [16.68, 1.8, -5.55])),
    energy: line([16.68, 3.6, -5.9], [16.68, 1.9, -5.9]),
    sideDoor: pts(rect([16.69, 0.25, -3.6], [16.69, 2.6, -2.4])),
    lock,
    screen: pts(rect(...SCREEN_RECT)),
    lens,
    beam: hull([lens, ...rect(...SCREEN_RECT).map(at)])
      .map(([x, y]) => `${x},${y}`)
      .join(' '),
    beams: {
      living: pts([[2.0, 0.26, BACK_L], [6.6, 0.26, BACK_L], [8.2, 0.26, -3.2], [3.6, 0.26, -3.2]]),
      kitchen: pts([[10.9, 1.21, -8.0], [15.6, 1.21, -8.0], [16.2, 0.26, -4.2], [11.5, 0.26, -4.2]]),
      bedroom: pts([[9.6, 3.96, BACK_U], [10.9, 3.96, BACK_U], [9.0, 3.96, -3.4], [7.4, 3.96, -3.4]]),
    },
    guests: [figure(10.4, -3.3, 0.25, 1.74), figure(15.6, -3.6, 0.25, 1.68), figure(7.6, -6.6, 0.25, 1.62)],
    glasses: [11.8, 12.5, 13.9, 14.5].map((x) => figure(x, -4.9, 1.02, 0.2)),
    nightLight: spot([4.0, 4.15, -6.95]),
    sensors: SENSOR_CORNERS.map(({ room: light, at: p, dir }) => {
      const [cx, cy] = at(p);
      const reach = Object.values(rooms).find((r) => r.light === light)!.box.w * 0.7;
      const ray = (deg: number) => {
        const r = (deg * Math.PI) / 180;
        return `${(cx + dir * reach * Math.cos(r)).toFixed(1)},${(cy + reach * Math.sin(r)).toFixed(1)}`;
      };
      return { room: light, x: cx, y: cy, points: `${cx},${cy} ${ray(10)} ${ray(38)}` };
    }),
    /** Bounds of the cut, for framing. */
    frame: bounds([...poche, `${lock.x + 0.6 * lock.s},${lock.y}`]),
  };
}

export type Section = ReturnType<typeof buildSection>;

/* ---------- The settled view: square-on ---------- */

const SQUARE_ON: { eye: V3; look: V2 } = { eye: [8.6, 5.0, 20], look: [8.6, -10] };

export const SECTION = buildSection(makeCamera(SQUARE_ON.eye, SQUARE_ON.look));
export const WINDOWS = SECTION.windows;

const PAD = SECTION.frame.w * 0.05;
export const VIEW = {
  x: SECTION.frame.x - PAD,
  y: SECTION.frame.y - PAD,
  w: SECTION.frame.w + PAD * 2,
  h: SECTION.frame.h + PAD * 2,
};

/* ---------- The flight: exterior corner → square-on ---------- */

/** The camera orbits this point (x, z), the middle of the house. */
const PIVOT: V2 = [8.5, -4];
const polar = (eye: V3) => ({ r: Math.hypot(eye[0] - PIVOT[0], eye[2] - PIVOT[1]), a: Math.atan2(eye[0] - PIVOT[0], eye[2] - PIVOT[1]) });
const FROM = { ...polar(EXTERIOR_CAMERA.eye), y: EXTERIOR_CAMERA.eye[1], look: EXTERIOR_CAMERA.look };
const TO = { ...polar(SQUARE_ON.eye), y: SQUARE_ON.eye[1], look: SQUARE_ON.look };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The section seen from a point on the flight: t = 0 is the exterior camera
 * (so it lines up with the house outside), t = 1 is square-on. The camera swings
 * round the house on an arc, so the move reads as an orbit, not a slide.
 */
export function sectionAt(t: number) {
  const r = mix(FROM.r, TO.r, t);
  const a = mix(FROM.a, TO.a, t);
  const eye: V3 = [PIVOT[0] + r * Math.sin(a), mix(FROM.y, TO.y, t), PIVOT[1] + r * Math.cos(a)];
  const look: V2 = [mix(FROM.look[0], TO.look[0], t), mix(FROM.look[1], TO.look[1], t)];
  return buildSection(makeCamera(eye, look));
}

/** The viewBox on the flight: from the exterior's framing to the section's. */
export function viewAt(t: number) {
  return {
    x: mix(EXTERIOR_VIEW.x, VIEW.x, t),
    y: mix(EXTERIOR_VIEW.y, VIEW.y, t),
    w: mix(EXTERIOR_VIEW.w, VIEW.w, t),
    h: mix(EXTERIOR_VIEW.h, VIEW.h, t),
  };
}

/**
 * Camera targets once settled. The whole section always stays in view: the camera
 * only drifts part of the way toward the scene's room and leans in a little. The
 * room is singled out by light instead (the others dim; see .i-dim).
 */
const DRIFT = 0.3;
const LEAN = 1.08;
export function focusOn(target: RoomId | 'wide' | 'pullback') {
  const cx = VIEW.x + VIEW.w / 2;
  const cy = VIEW.y + VIEW.h / 2;
  if (target === 'wide') return { x: cx, y: cy, s: 1 };
  if (target === 'pullback') return { x: cx, y: cy, s: 0.92 };
  const b = SECTION.rooms[target].box;
  return { x: cx + (b.x + b.w / 2 - cx) * DRIFT, y: cy + (b.y + b.h / 2 - cy) * DRIFT, s: LEAN };
}
