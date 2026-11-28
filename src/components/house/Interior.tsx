/*
 * Inside the house: a section view from section.ts, drawn from any camera.
 *
 * Normally it's the settled, square-on SECTION. While stepping in or out, HouseStage
 * passes a new projection each frame (sectionAt) and a viewBox moving between the
 * exterior's framing and this one, so the camera visibly orbits round the house.
 *
 * No animation state lives here. Room light, blinds, sky, sun/moon, volume and the
 * camera target arrive as CSS custom properties on the stage; scene props (screen,
 * guests, sensors…) are switched by a `scene-*` class there.
 */
import { memo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { bounds } from './camera';
import type { Line } from './camera';
import type { InteriorRoom, Section, Win } from './section';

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

/** A back-wall window: the scene's sky and ground, sun or moon, then the blind and frame. */
function Window({ w }: { w: Win }) {
  const { x, y, w: bw, h } = w.box;
  const r = Math.min(bw, h);
  return (
    <g className="i-window">
      <clipPath id={`i-clip-${w.id}`}>
        <polygon points={w.points} />
      </clipPath>
      <g clipPath={`url(#i-clip-${w.id})`}>
        <polygon points={w.points} fill="url(#i-outside)" />
        {/* A few garden lights in the dark beyond the glass. */}
        {[0.2, 0.55, 0.85].map((u) => (
          <circle key={u} className="i-path-light" cx={x + u * bw} cy={y + h * 0.8} r={r * 0.05} fill="url(#i-glow)" />
        ))}
        <g className="i-stars">
          {[0.15, 0.4, 0.62, 0.8, 0.3].map((u, i) => (
            <circle key={u} cx={x + u * bw} cy={y + h * (0.12 + i * 0.09)} r={0.9} />
          ))}
        </g>
        <g className="i-sun">
          <circle r={r * 0.55} fill="url(#i-sun)" />
        </g>
        <g className="i-moon">
          <circle r={r * 0.2} fill="url(#i-glow)" opacity="0.3" />
          <circle r={r * 0.07} fill="#e9ecf5" />
          <circle cx={r * 0.03} cy={-r * 0.015} r={r * 0.065} className="h-moon-shadow" />
        </g>
        <g className="i-blind" style={{ transformOrigin: `0 ${y}px` }}>
          <polygon points={w.points} fill="url(#i-slats)" />
          <polygon className="i-blind-dark" points={w.points} />
        </g>
      </g>
      <Lines lines={w.mullions} className="i-mullions" />
      <polygon className="i-frame" points={w.points} />
    </g>
  );
}

/** A standing person, drawn in metres (x right, y up). */
function Guest({ x, y, s, h }: { x: number; y: number; s: number; h: number }) {
  const head = 0.115;
  const body = `M -0.2 0 L -0.23 ${-(h - 0.62)} Q -0.22 ${-(h - 0.3)} 0 ${-(h - 0.27)} Q 0.22 ${-(h - 0.3)} 0.23 ${-(h - 0.62)} L 0.2 0 Z`;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d={body} />
      <circle cy={-(h - head)} r={head} />
    </g>
  );
}

/** A wine glass on the island, in metres. */
function Glass({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M -0.035 0 L 0.035 0 M 0 0 L 0 -0.09 M -0.045 -0.2 Q -0.045 -0.09 0 -0.09 Q 0.045 -0.09 0.045 -0.2 Z" />
    </g>
  );
}

function Room({ room, children }: { room: InteriorRoom; children?: ReactNode }) {
  return (
    <g className={`i-room i-room-${room.light}`}>
      {room.shell.map((f) => (
        <polygon key={f.id} className="i-f" style={tint(f.fill)} points={f.points} />
      ))}
      {room.flats.map((f) => (
        <polygon key={f.id} className="i-f" style={tint(f.fill)} points={f.points} />
      ))}
      {room.windows.map((w) => (
        <Window key={w.id} w={w} />
      ))}
      {children}
      <polygon className={`i-dim i-dim--${room.id}`} points={room.opening} />
    </g>
  );
}

function Furniture({ room }: { room: InteriorRoom }) {
  return (
    <>
      {room.furniture.map((f) => (
        <polygon key={f.id} className="i-f" style={tint(f.fill)} points={f.points} />
      ))}
      {room.glowing.map((f) => (
        <polygon key={f.id} className="i-bulb" points={f.points} fill={f.fill} />
      ))}
      {/* Kept to its room, so the glow never spills past the walls into the sky. */}
      <circle
        className="i-lamp"
        cx={room.lamp[0]}
        cy={room.lamp[1]}
        r={room.lampReach}
        fill="url(#i-lamp)"
        clipPath={`url(#i-clip-room-${room.light})`}
      />
    </>
  );
}

/** Gradients and patterns: these don't depend on the camera, so they render once. */
const Defs = memo(function Defs() {
  return (
    <defs>
      {/* Outside, through a window: sky down to a horizon at 70%, then garden. */}
      <linearGradient id="i-outside" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="h-sky-top" />
        <stop offset="0.42" className="h-sky-mid" />
        <stop offset="0.7" className="h-sky-horizon" />
        <stop offset="0.71" className="tint-stop" style={tint('#4c5544')} />
        <stop offset="1" className="tint-stop" style={tint('#2c3328')} />
      </linearGradient>
      <pattern id="i-slats" width="6" height="4.2" patternUnits="userSpaceOnUse">
        <rect width="6" height="4.2" fill="#625c55" />
        <rect width="6" height="3.3" fill="#b3aca1" />
        <rect width="6" height="0.7" fill="#d2cbc0" />
      </pattern>
      <radialGradient id="i-lamp">
        <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.7" />
        <stop offset="0.45" stopColor="#ffb766" stopOpacity="0.28" />
        <stop offset="1" stopColor="#ff9a4a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="i-glow">
        <stop offset="0" stopColor="#ffd59a" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffb766" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="i-sun">
        <stop offset="0" className="h-sun-core" />
        <stop offset="0.16" className="h-sun-core" />
        <stop offset="0.3" className="h-sun-core" stopOpacity="0.45" />
        <stop offset="1" className="h-sun-core" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="i-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--beam-color, #ffb36b)" stopOpacity="0.75" />
        <stop offset="1" stopColor="var(--beam-color, #ffb36b)" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="i-beam-warm" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffb36b" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ffb36b" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="i-beam-cool" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff8e8" stopOpacity="0.6" />
        <stop offset="1" stopColor="#fff8e8" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="i-cone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dfe6ff" stopOpacity="0.55" />
        <stop offset="1" stopColor="#dfe6ff" stopOpacity="0.06" />
      </linearGradient>
      <linearGradient id="i-film" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--c1)" />
        <stop offset="0.55" stopColor="var(--c2)" />
        <stop offset="1" stopColor="var(--c3)" />
      </linearGradient>
      <linearGradient id="i-sensor" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ff5a5a" stopOpacity="0.45" />
        <stop offset="1" stopColor="#ff5a5a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="i-solar" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#1a2238" />
        <stop offset="1" stopColor="#2a3756" />
      </linearGradient>
      <linearGradient id="i-shimmer" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#cfe0ff" stopOpacity="0" />
        <stop offset="0.5" stopColor="#e4eeff" stopOpacity="0.6" />
        <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
});

export function Interior({
  label,
  temp,
  section: S,
  view,
  frame = 1,
}: {
  label: string;
  temp: number;
  section: Section;
  view: { x: number; y: number; w: number; h: number };
  /** 0 = framed like the exterior, 1 = the interior's own frame (see House.css). */
  frame?: number;
}) {
  const { living, kitchen, bedroom } = S.rooms;
  const air = temp < 22 ? 'cool' : temp > 23 ? 'warm' : 'neutral';
  const t = S.thermostat;
  const solarBox = bounds(S.solar);

  return (
    <svg
      className="interior"
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      role="img"
      aria-label={label}
      style={{ '--k': frame } as CSSProperties}
    >
      <Defs />
      <defs>
        {/* Each room's opening, so its motion sensor's sweep stays inside the room. */}
        {[living, kitchen, bedroom].map((r) => (
          <clipPath key={r.id} id={`i-clip-room-${r.light}`}>
            <polygon points={r.opening} />
          </clipPath>
        ))}
        <clipPath id="i-clip-solar">
          {S.solar.map((p) => (
            <polygon key={p} points={p} />
          ))}
        </clipPath>
      </defs>

      <g
        className="i-cam"
        style={{ '--vcx': view.x + view.w / 2, '--vcy': view.y + view.h / 2, '--fk': frame } as CSSProperties}
      >
        {/* ---- Living ---- */}
        <Room room={living}>
          <polygon className="i-vent" points={S.vent} />
          {S.airflow.map((d, i) => (
            <path key={i} className={`i-air i-air--${air}`} d={d} />
          ))}
          <g transform={`translate(${t.x} ${t.y}) scale(${t.s})`} className="i-thermostat">
            <rect x={-0.2} y={-0.2} width={0.4} height={0.4} rx={0.06} />
            <text y={0.055} textAnchor="middle">
              {temp}°
            </text>
          </g>
          <g className="i-screen">
            <polygon points={S.screen} fill="#e9e7e2" />
            <polygon className="i-film" points={S.screen} fill="url(#i-film)" />
          </g>
          <polygon className="i-sunbeam i-sunbeam--living" points={S.beams.living} />
          <Furniture room={living} />
          {S.speakers.map((sp, i) => (
            <g key={i} clipPath={`url(#i-clip-room-${living.light})`}>
              {sp.cones.map((c, k) => (
                <circle
                  key={k}
                  className="i-cone"
                  cx={c.c[0]}
                  cy={c.c[1]}
                  r={c.r}
                  style={{ transformOrigin: `${c.c[0]}px ${c.c[1]}px` }}
                />
              ))}
              {[0, 1, 2].map((k) => (
                <circle
                  key={k}
                  className="i-wave"
                  cx={sp.waves.c[0]}
                  cy={sp.waves.c[1]}
                  r={sp.waves.r}
                  style={{ transformOrigin: `${sp.waves.c[0]}px ${sp.waves.c[1]}px`, animationDelay: `${k * 0.55}s` }}
                />
              ))}
            </g>
          ))}
          <polygon className="i-projector-beam" points={S.beam} fill="url(#i-cone)" />
          <g className="i-guests">
            <Guest {...S.guests[2]} />
          </g>
        </Room>

        {/* ---- Kitchen ---- */}
        <Room room={kitchen}>
          <polygon className="i-sunbeam i-sunbeam--kitchen" points={S.beams.kitchen} />
          {/* On the kitchen's side wall, which faces away from the exterior viewpoint. */}
          <g className="i-sidewall">
            <polygon className="i-f" style={tint('#6e4a30')} points={S.sideDoor} />
            <polygon className="i-f" style={tint('#d6d3cd')} points={S.battery} />
            <polygon className="i-battery-level" points={S.batteryLevel} />
            <Lines lines={[S.energy]} className="h-energy" />
          </g>
          <Furniture room={kitchen} />
          <g className="i-glasses">
            {S.glasses.map((g, i) => (
              <Glass key={i} {...g} />
            ))}
          </g>
          <g className="i-guests">
            <Guest {...S.guests[0]} />
            <Guest {...S.guests[1]} />
          </g>
        </Room>

        {/* ---- Bedroom ---- */}
        <Room room={bedroom}>
          <polygon className="i-sunbeam i-sunbeam--bedroom" points={S.beams.bedroom} />
          <Furniture room={bedroom} />
          <circle
            className="i-nightlight"
            cx={S.nightLight.x}
            cy={S.nightLight.y}
            r={S.nightLight.s * 0.9}
            fill="url(#i-glow)"
            clipPath={`url(#i-clip-room-${bedroom.light})`}
          />
        </Room>

        {/* Away: motion sensors sweep every room. */}
        {S.sensors.map((s) => (
          <g key={s.room} clipPath={`url(#i-clip-room-${s.room})`}>
            <polygon
              className="i-sensor"
              points={s.points}
              fill="url(#i-sensor)"
              style={{ transformOrigin: `${s.x}px ${s.y}px`, animationDelay: `${s.room * 0.7}s` }}
            />
          </g>
        ))}

        {/* Outer faces of the cut walls and slabs (seen from an angle); cut faces are poché. */}
        {S.structure.map((f) =>
          f.id.endsWith('-front') ? (
            <polygon key={f.id} className="i-poche" points={f.points} />
          ) : (
            <polygon key={f.id} className="f" style={tint(f.fill)} points={f.points} />
          ),
        )}

        {/* Solar on the kitchen roof. */}
        <g className="h-solar">
          {S.solar.map((p) => (
            <polygon key={p} points={p} fill="url(#i-solar)" />
          ))}
          <g clipPath="url(#i-clip-solar)">
            <rect className="h-solar-sheen" x={solarBox.x} y={solarBox.y} width={solarBox.w} height={solarBox.h} />
            <g className="h-shimmer">
              <rect
                className="h-shimmer-band"
                x={solarBox.x - solarBox.w * 0.4}
                y={solarBox.y}
                width={solarBox.w * 0.3}
                height={solarBox.h}
                fill="url(#i-shimmer)"
              />
            </g>
          </g>
        </g>

        {/* The cut: walls and slabs sliced by the section plane. */}
        {S.poche.map((p) => (
          <polygon key={p} className="i-poche" points={p} />
        ))}
        <polyline className="h-sweep i-outline" points={S.outline} pathLength="100" />

        {/* Front-door lock: closes and turns red when the house is armed. */}
        <g className="i-lock" transform={`translate(${S.lock.x} ${S.lock.y}) scale(${S.lock.s})`}>
          <path className="i-lock-shackle" d="M -0.12 -0.12 L -0.12 -0.26 A 0.12 0.12 0 0 1 0.12 -0.26 L 0.12 -0.12" />
          <rect x={-0.18} y={-0.13} width={0.36} height={0.3} rx={0.05} />
        </g>
      </g>
    </svg>
  );
}
