/*
 * A tiny 3D-to-SVG camera for the house drawings.
 *
 * World units are metres: x to the right, y up, z toward the viewer. A camera has
 * a level gaze (like an architectural photo taken with a shift lens), so vertical
 * lines stay vertical and the horizon sits at eye height, which is screen y = 0.
 *
 * Solid volumes are axis-aligned boxes. Their faces are back-face culled and drawn
 * far to near (painter's algorithm); rooms are hollow boxes seen from inside.
 */

export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];
export type Line = [number, number, number, number];

export interface Material {
  front: string;
  side: string;
  top: string;
}

export interface Box {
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

export interface ShellColours {
  wall: string;
  side: string;
  floor: string;
  ceiling: string;
}

type Side = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export const r1 = (n: number) => Math.round(n * 10) / 10;

/** Axis-aligned quad on a plane, from two opposite corners (one coordinate shared). */
export function rect(a: V3, b: V3): V3[] {
  if (a[2] === b[2]) return [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]], [a[0], b[1], a[2]]]; // z-plane
  if (a[0] === b[0]) return [[a[0], a[1], a[2]], [a[0], a[1], b[2]], [a[0], b[1], b[2]], [a[0], b[1], a[2]]]; // x-plane
  return [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]]; // y-plane
}

function boxQuads({ min: [x0, y0, z0], max: [x1, y1, z1] }: { min: V3; max: V3 }): Record<Side, { q: V3[]; n: V3 }> {
  return {
    front: { q: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1] },
    back: { q: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1] },
    right: { q: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0] },
    left: { q: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0] },
    top: { q: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0] },
    bottom: { q: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0] },
  };
}

const centroid = (ps: readonly V3[]): V3 => {
  const n = ps.length;
  return [
    ps.reduce((s, p) => s + p[0], 0) / n,
    ps.reduce((s, p) => s + p[1], 0) / n,
    ps.reduce((s, p) => s + p[2], 0) / n,
  ];
};

function shade(mat: Material, side: Side) {
  if (side === 'top') return mat.top;
  if (side === 'front' || side === 'back') return mat.front;
  return mat.side;
}

/** Points as an SVG `points` string bounding box. */
export function bounds(points: string[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of points)
    for (const pair of p.split(' ')) {
      const [x, y] = pair.split(',').map(Number);
      xs.push(x);
      ys.push(y);
    }
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** A camera at `eye` looking level toward the (x, z) point `lookAt`. */
export function makeCamera(eye: V3, lookAt: V2, focal = 1000) {
  const len = Math.hypot(lookAt[0] - eye[0], lookAt[1] - eye[2]);
  const fwd: V2 = [(lookAt[0] - eye[0]) / len, (lookAt[1] - eye[2]) / len];
  const right: V2 = [-fwd[1], fwd[0]];

  const depth = ([x, , z]: V3) => (x - eye[0]) * fwd[0] + (z - eye[2]) * fwd[1];
  const project = (p: V3): V2 => {
    const X = (p[0] - eye[0]) * right[0] + (p[2] - eye[2]) * right[1];
    const Z = depth(p);
    return [(focal * X) / Z, (-focal * (p[1] - eye[1])) / Z];
  };
  const at = (p: V3) => project(p).map(r1) as unknown as V2;
  const pts = (ps: readonly V3[]) =>
    ps
      .map(project)
      .map(([x, y]) => `${r1(x)},${r1(y)}`)
      .join(' ');
  const line = (a: V3, b: V3): Line => [...at(a), ...at(b)] as Line;
  /** Screen pixels per metre at a point (for things drawn flat, like trees or people). */
  const scaleAt = (p: V3) => focal / depth(p);
  const dist = (p: V3) => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
  const facing = (q: V3[], n: V3, sign = 1) => {
    const c = centroid(q);
    return sign * (n[0] * (eye[0] - c[0]) + n[1] * (eye[1] - c[1]) + n[2] * (eye[2] - c[2])) > 0;
  };

  /** Visible outward faces of the boxes, far to near. */
  function solidFaces(boxes: Box[]): Face[] {
    const out: Face[] = [];
    for (const b of boxes) {
      for (const [side, { q, n }] of Object.entries(boxQuads(b)) as [Side, { q: V3[]; n: V3 }][]) {
        if (!facing(q, n)) continue;
        out.push({ id: `${b.id}-${side}`, points: pts(q), fill: shade(b.mat, side), dist: dist(centroid(q)) });
      }
    }
    return out.sort((a, b) => b.dist - a.dist);
  }

  /** Inside surfaces of a hollow room (walls, floor, ceiling) visible from the camera. */
  function roomShell(min: V3, max: V3, colours: ShellColours): Face[] {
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
      if (!facing(q, n, -1)) continue;
      out.push({ id: side, points: pts(q), fill, dist: dist(centroid(q)) });
    }
    return out.sort((a, b) => b.dist - a.dist);
  }

  return { project, at, pts, line, scaleAt, solidFaces, roomShell };
}
