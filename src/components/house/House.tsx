/*
 * The house, rendered from the projected model in geometry.ts.
 *
 * This component holds no state. Live values arrive as CSS custom properties on
 * the stage (see HouseStage / House.css): room light, blinds, solar, how dark it is
 * outside, sky colours, sun and moon. CSS turns them into fills, opacity and
 * transforms, so every change animates without re-rendering.
 *
 * Paint order: sky → horizon → ground → trees → pool → house faces far to near
 * (each face followed by its details: glazing, door, shadows) → solar → garden.
 */
import type { CSSProperties, ReactNode } from 'react';
import {
  BLADE_JOINTS,
  BOLLARDS,
  DETAILS,
  FACES,
  POOL,
  REFLECTIONS,
  ROOMS,
  SOLAR,
  SOLAR_BOUNDS,
  TREELINE,
  TREES,
  UPPER_FRONT_BOARDS,
  UPPER_SIDE_BOARDS,
  VIEW,
} from './geometry';
import type { Room } from './geometry';

type Line = [number, number, number, number];

const tint = (colour: string) => ({ '--f': colour }) as CSSProperties;

function Lines({ lines, className }: { lines: Line[]; className: string }) {
  return (
    <g className={className}>
      {lines.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
      ))}
    </g>
  );
}

/** A glazed room: its interior, lamp light, blinds, darkness and glass, clipped to the pane. */
function Glazing({ id, room }: { id: string; room: Room }) {
  return (
    <g className={`h-room h-room-${room.light}`}>
      <clipPath id={`h-clip-${id}`}>
        <polygon points={room.glass} />
      </clipPath>
      <g clipPath={`url(#h-clip-${id})`}>
        {[...room.shell, ...room.flats, ...room.furniture].map((f) => (
          <polygon key={f.id} points={f.points} fill={f.fill} />
        ))}
        <circle className="h-lamp" cx={room.lamp[0]} cy={room.lamp[1]} r={room.lampReach} fill="url(#h-lamp)" />
        <polygon className="h-blind" points={room.glass} fill="url(#h-blind)" />
        <polygon className="h-dark" points={room.glass} />
        {room.glowing.map((f) => (
          <polygon key={f.id} className="h-bulb" points={f.points} fill={f.fill} />
        ))}
        <polygon className="h-reflect" points={room.glass} fill="url(#h-reflect)" />
      </g>
      <Lines lines={room.mullions} className="h-mullions" />
      <polygon className="h-frame" points={room.glass} />
    </g>
  );
}

/** Details drawn straight after the face they sit on, so nearer volumes still cover them. */
const DETAILS_ON: Record<string, ReactNode> = {
  'living-front': (
    <>
      <Glazing id="liv" room={ROOMS.living} />
      <polygon points={DETAILS.livingSoffit} fill="url(#h-soffit)" />
    </>
  ),
  'kitchen-front': (
    <>
      <Glazing id="kit" room={ROOMS.kitchen} />
      <polygon className="f" style={tint('#6e4a30')} points={DETAILS.door} />
      <Lines lines={[DETAILS.doorHandle]} className="h-handle" />
      <polygon points={DETAILS.kitchenSoffit} fill="url(#h-soffit)" />
      <circle className="h-led" cx={DETAILS.led[0]} cy={DETAILS.led[1]} r="2.6" />
    </>
  ),
  'kitchen-right': (
    <>
      <polygon className="f" style={tint('#d6d3cd')} points={DETAILS.battery} />
      <Lines lines={[DETAILS.energy]} className="h-energy" />
    </>
  ),
  'upper-front': (
    <>
      <Lines lines={UPPER_FRONT_BOARDS} className="h-boards" />
      <Glazing id="bed" room={ROOMS.bedroom} />
      <polygon points={DETAILS.upperSoffit} fill="url(#h-soffit)" />
    </>
  ),
  'upper-right': <Lines lines={UPPER_SIDE_BOARDS} className="h-boards" />,
  'blade-right': (
    <>
      <Lines lines={BLADE_JOINTS.filter((_, i) => i % 2 === 0)} className="h-joints" />
      <polygon className="h-wash" points={DETAILS.bladeWash} fill="url(#h-wash)" />
    </>
  ),
  'blade-front': (
    <>
      <Lines lines={BLADE_JOINTS.filter((_, i) => i % 2 === 1)} className="h-joints" />
      <polygon className="h-wash" points={DETAILS.bladeWashFront} fill="url(#h-wash)" />
    </>
  ),
  'terraceL-top': (
    <>
      <polygon points={DETAILS.aoL} fill="url(#h-ao)" />
      <polygon className="h-spill h-room-0" points={DETAILS.spillLiving} fill="url(#h-spill)" />
    </>
  ),
  'terraceR-top': (
    <>
      <polygon points={DETAILS.aoR} fill="url(#h-ao)" />
      <polygon className="h-spill h-room-1" points={DETAILS.spillKitchen} fill="url(#h-spill)" />
    </>
  ),
};

/** Deterministic star field above the horizon. */
const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => {
    const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  return {
    x: VIEW.x - VIEW.w * 0.4 + r(1) * VIEW.w * 1.8,
    y: -VIEW.h * (0.15 + r(2) * 1.6),
    r: 0.6 + r(3) * 1.3,
    o: 0.35 + r(4) * 0.65,
  };
});

/** A tree drawn in metres (x right, y up) and placed with a transform. */
function Tree({ base, h, scale }: { base: readonly [number, number]; h: number; scale: number }) {
  const blobs: [number, number, number][] = [
    [0, 0.62, 0.22],
    [-0.15, 0.5, 0.17],
    [0.16, 0.53, 0.16],
    [-0.07, 0.77, 0.16],
    [0.09, 0.83, 0.13],
    [0, 0.93, 0.09],
  ];
  return (
    <g transform={`translate(${base[0]} ${base[1]}) scale(${scale})`}>
      <rect className="f" style={tint('#3a332c')} x={-0.12} y={-h * 0.5} width={0.24} height={h * 0.5} />
      {blobs.map(([x, y, r], i) => (
        <circle key={i} className="f" style={tint(i % 2 ? '#35443a' : '#2b382f')} cx={x * h} cy={-y * h} r={r * h} />
      ))}
    </g>
  );
}

/**
 * The exterior, drawn as one of two layers so the cut-open interior can sit between
 * them: 'land' (sky, horizon, ground, trees; also holds the shared defs) goes under
 * the interior, 'building' (house, terrace, pool, garden lights) goes over it.
 * Stepping inside, a section plane slices the building layer away to reveal the
 * interior beneath; the landscape stays.
 */
export function House({ layer, label }: { layer: 'land' | 'building'; label?: string }) {
  const far = VIEW.w * 4;
  const sb = SOLAR_BOUNDS;
  const frame = {
    className: 'house',
    viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`,
    preserveAspectRatio: 'xMidYMid meet',
    style: { '--vw': VIEW.w } as CSSProperties,
  };

  if (layer === 'land') {
    return (
      <svg {...frame} aria-hidden="true">

        <defs>
          {/* The slice: only what's right of the section plane survives. HouseStage moves
              this rect's x as the plane sweeps; at rest it hides nothing. */}
          <clipPath id="h-slice" clipPathUnits="userSpaceOnUse">
            <rect id="h-slice-rect" x={VIEW.x - VIEW.w * 2} y={VIEW.y - VIEW.h * 2} width={VIEW.w * 5} height={VIEW.h * 5} />
          </clipPath>
          {/* The section plane's glow, as it slices through the house. */}
          <linearGradient id="h-cut-glow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--c3)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--c3)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--c3)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-cut-core" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.15" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.85" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-sky" gradientUnits="userSpaceOnUse" x1="0" y1={-VIEW.h * 2} x2="0" y2="0">
            <stop offset="0" className="h-sky-top" />
            <stop offset="0.62" className="h-sky-mid" />
            <stop offset="1" className="h-sky-horizon" />
          </linearGradient>
          <linearGradient id="h-ground" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={VIEW.h * 1.4}>
            <stop offset="0" className="tint-stop" style={tint('#59604f')} />
            <stop offset="0.25" className="tint-stop" style={tint('#3d4636')} />
            <stop offset="1" className="tint-stop" style={tint('#262c23')} />
          </linearGradient>
          <linearGradient id="h-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="h-sky-horizon" stopOpacity="0" />
            <stop offset="0.5" className="h-sky-horizon" stopOpacity="0.55" />
            <stop offset="1" className="h-sky-horizon" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="h-lamp">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#ffb766" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ff9a4a" stopOpacity="0" />
          </radialGradient>
          {/* Venetian slats: a lit top edge, the slat, and a shadowed gap. */}
          <pattern id="h-blind" width="6" height="4.2" patternUnits="userSpaceOnUse">
            <rect width="6" height="4.2" fill="#625c55" />
            <rect width="6" height="3.3" fill="#b3aca1" />
            <rect width="6" height="0.7" fill="#d2cbc0" />
          </pattern>
          <linearGradient id="h-reflect" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0" className="h-sky-mid" stopOpacity="0.5" />
            <stop offset="0.34" className="h-sky-horizon" stopOpacity="0.12" />
            <stop offset="0.36" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="0.42" className="h-sky-horizon" stopOpacity="0.06" />
            <stop offset="0.7" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.73" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="0.76" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-soffit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.42" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-ao" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.38" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-spill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffc078" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffc078" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h-wash" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffd59a" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffd59a" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="h-pool-light">
            <stop offset="0" stopColor="#56d6e6" stopOpacity="0.75" />
            <stop offset="1" stopColor="#56d6e6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="h-glow">
            <stop offset="0" stopColor="#ffd59a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffb766" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="h-sun">
            <stop offset="0" className="h-sun-core" />
            <stop offset="0.12" className="h-sun-core" />
            <stop offset="0.2" className="h-sun-core" stopOpacity="0.45" />
            <stop offset="1" className="h-sun-core" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="h-solar" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#1a2238" />
            <stop offset="1" stopColor="#2a3756" />
          </linearGradient>
          <linearGradient id="h-shimmer" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#cfe0ff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#e4eeff" stopOpacity="0.6" />
            <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
          </linearGradient>
          <filter id="h-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id="h-bloom" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
          <clipPath id="h-clip-water">
            <polygon points={POOL.water} />
          </clipPath>
          <clipPath id="h-clip-solar">
            {SOLAR.map((s) => (
              <polygon key={s.points} points={s.points} />
            ))}
          </clipPath>
        </defs>

        {/* The landscape: stays (dimmed) behind the cut-open house when inside. */}
        <g className="h-land">
          {/* Sky, sun, moon and stars. The horizon is at y = 0 (eye height). */}
          <g className="h-sky-layer">
            <rect x={VIEW.x - far} y={-VIEW.h * 8} width={far * 2 + VIEW.w} height={VIEW.h * 8} fill="url(#h-sky)" />
            <g className="h-stars">
              {STARS.map((s, i) => (
                <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
              ))}
            </g>
            <g className="h-sun">
              <circle r={VIEW.w * 0.16} fill="url(#h-sun)" />
            </g>
            <g className="h-moon">
              <circle r={VIEW.w * 0.05} fill="url(#h-glow)" opacity="0.25" />
              <circle r={VIEW.w * 0.012} fill="#e9ecf5" />
              <circle cx={VIEW.w * 0.005} cy={-VIEW.w * 0.003} r={VIEW.w * 0.011} className="h-moon-shadow" />
            </g>
          </g>

          {/* Ground, distant trees and horizon haze. */}
          <rect x={VIEW.x - far} y="0" width={far * 2 + VIEW.w} height={VIEW.h * 6} fill="url(#h-ground)" />
          <polygon className="f" style={tint('#2a332c')} points={TREELINE} />
          <rect x={VIEW.x - far} y={-VIEW.h * 0.04} width={far * 2 + VIEW.w} height={VIEW.h * 0.08} fill="url(#h-haze)" />
          {TREES.map((t, i) => (
            <Tree key={i} {...t} />
          ))}
        </g>
      </svg>
    );
  }

  // The building layer is drawn twice the size around the same centre (so it renders
  // identically), which puts its overflow (pool, garden lights) inside its own box,
  // so the whole layer can be faded as one cached image.
  return (
    <svg
      {...frame}
      className="house house--building"
      viewBox={`${VIEW.x - VIEW.w / 2} ${VIEW.y - VIEW.h / 2} ${VIEW.w * 2} ${VIEW.h * 2}`}
      role="img"
      aria-label={label}
    >
      {/* The building and its garden: sliced away when stepping inside (see #h-slice). */}
      <g className="h-building" clipPath="url(#h-slice)">
        {/* Pool, in front of the terrace. */}
        <polygon className="f" style={tint('#d2cdc4')} points={POOL.coping} />
        <polygon className="f" style={tint('#9fb5b6')} points={POOL.farWall} />
        <polygon className="f" style={tint('#b8c8c8')} points={POOL.leftWall} />
        <polygon className="f" style={tint('#1d5866')} points={POOL.water} />
        <g clipPath="url(#h-clip-water)">
          <polygon className="h-water-sky" points={POOL.water} />
          <polygon className="h-water-body" points={REFLECTIONS.body} />
          <g filter="url(#h-blur)">
            <polygon className="h-mirror h-room-0" points={REFLECTIONS.living} />
            <polygon className="h-mirror h-room-1" points={REFLECTIONS.kitchen} />
            <polygon className="h-mirror h-room-2" points={REFLECTIONS.bedroom} />
          </g>
          <polygon className="h-pool-light" points={POOL.water} fill="url(#h-pool-light)" />
        </g>

        {/* The house: faces far to near, each followed by its details. */}
        {FACES.map((f) => (
          <g key={f.id}>
            <polygon className="f" style={tint(f.fill)} points={f.points} />
            {DETAILS_ON[f.id]}
          </g>
        ))}

        {/* Window bloom at night. */}
        <g className="h-bloom" filter="url(#h-bloom)">
          <polygon className="h-room-0" points={ROOMS.living.glass} />
          <polygon className="h-room-1" points={ROOMS.kitchen.glass} />
          <polygon className="h-room-2" points={ROOMS.bedroom.glass} />
        </g>

        {/* Solar array: panels, a sheen that rises with output, and a glint sweeping across. */}
        <g className="h-solar">
          {SOLAR.map((s) => (
            <g key={s.points}>
              <polygon points={s.points} fill="url(#h-solar)" />
              <Lines lines={s.cells} className="h-cells" />
            </g>
          ))}
          <g clipPath="url(#h-clip-solar)">
            <rect className="h-solar-sheen" x={sb.x} y={sb.y} width={sb.w} height={sb.h} />
            <g className="h-shimmer">
              <rect
                className="h-shimmer-band"
                x={sb.x - sb.w * 0.4}
                y={sb.y}
                width={sb.w * 0.3}
                height={sb.h}
                fill="url(#h-shimmer)"
              />
            </g>
          </g>
        </g>

        {/* Garden path lights. */}
        {BOLLARDS.map((b, i) => (
          <g key={i}>
            <polygon className="f" style={tint('#2b2b2d')} points={b.post} />
            <circle className="h-bollard" cx={b.head[0]} cy={b.head[1]} r={b.scale * 0.42} fill="url(#h-glow)" />
          </g>
        ))}

        {/* Security: a red line runs along the base of the house while armed. */}
        <polyline className="h-sweep" points={DETAILS.sweep} pathLength="100" />
      </g>

      {/* The section plane: a line of light at the edge of the slice. */}
      <g className="h-cutline">
        <rect x={-VIEW.w * 0.02} y={VIEW.y - VIEW.h * 0.1} width={VIEW.w * 0.04} height={VIEW.h * 1.4} fill="url(#h-cut-glow)" />
        <rect x={-1} y={VIEW.y - VIEW.h * 0.1} width={2} height={VIEW.h * 1.4} fill="url(#h-cut-core)" />
      </g>
    </svg>
  );
}
