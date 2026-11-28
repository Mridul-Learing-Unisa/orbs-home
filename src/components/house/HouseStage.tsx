import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { HOUSE_SCENES } from '../../data/houseScenes';
import { LIGHT_ROOMS, SCENES, SOLAR_MAX_KW } from '../../data/scenes';
import { prefersRichMotion } from '../../hooks/motion';
import { useHome } from '../../state/useHome';
import { BUILDING_SPAN, VIEW, WALL_SPAN } from './geometry';
import { House as HouseView } from './House';
import { Interior as InteriorView } from './Interior';
import { focusOn, SECTION, sectionAt, VIEW as SECTION_VIEW, viewAt, WINDOWS } from './section';
import './House.css';
import './Interior.css';

/** Half the crossfade: fade‑out then fade‑in, pure GPU opacity. */
const CROSSFADE_HALF_MS = 350;

/** Stepping in or out: one continuous move, in two phases. */
const FLIGHT_MS = 2800;
/** Share of the move spent slicing the building open before the camera sets off. */
const SLICE = 0.45;
/** Share of the slice spent crossing the pool and terrace before it reaches the walls. */
const LEAD_IN = 0.2;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Gentle ease for the slice: close to constant speed, so the plane glides across the
 *  house instead of racing through the middle of it. */
const easeSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/**
 * The flight, from one progress value p (0 = outside, 1 = inside), in two phases:
 *  1. a glowing section plane sweeps across the building, slicing the facade away
 *     to reveal the cut-open house beneath at exactly the same angle (the section is
 *     drawn from the exterior camera);
 *  2. then the camera orbits round to face it square-on, while the landscape dims.
 * Stepping out plays it backwards: the camera returns, then the plane rebuilds the
 * facade as it sweeps back.
 */
const flight = (p: number) => {
  const camera = easeInOut(clamp01((p - SLICE) / (1 - SLICE)));
  return {
    /** How far the section plane has swept across (0–1). */
    wipe: easeSine(clamp01(p / SLICE)),
    camera,
    land: 1 - LAND_DIM * camera,
  };
};
/** How much the landscape dims behind the cut-open house (0–1). */
const LAND_DIM = 0.5;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The exterior doesn't change during the flight, so it isn't redrawn each frame. */
const House = memo(HouseView);
/** Nor is the interior when the camera hasn't moved. */
const Interior = memo(InteriorView);

/** "living room 8%, kitchen dark, bedroom dark" */
function describeLights(lights: readonly number[]) {
  return LIGHT_ROOMS.map((room, i) => {
    const name = room === 'Living' ? 'living room' : room.toLowerCase();
    return lights[i] === 0 ? `${name} dark` : `${name} lights ${lights[i]}%`;
  }).join(', ');
}

function describeBlinds(blinds: number) {
  if (blinds === 0) return 'blinds closed';
  if (blinds === 100) return 'blinds open';
  return `blinds ${blinds}% open`;
}

/** What each scene adds inside, for the screen-reader description. */
const INSIDE_PROPS: Record<string, string> = {
  Sunrise: 'sun rising in the bedroom window',
  Day: 'daylight through the glass',
  Sunset: 'low sun across the living room',
  Entertain: 'guests in the kitchen',
  Cinema: 'screen down',
  Night: 'moon outside',
  Sleep: 'night-light on',
  Away: 'sensors sweeping every room',
};

/** A sky body's position in SVG units: across the view, and up from the horizon (y = 0). */
const skyPoint = (p: { x: number; y: number } | undefined, fallbackX: number) => ({
  x: VIEW.x + (p?.x ?? fallbackX) * VIEW.w,
  // With no sun (or moon), it sinks below the horizon instead of vanishing in place.
  y: p ? -p.y * VIEW.h * 1.1 : VIEW.h * 0.15,
});

/** Sun or moon seen from inside: a point within one of the back-wall windows. */
function windowPoint(inside: (typeof HOUSE_SCENES)[string]['inside'], body: 'sun' | 'moon') {
  const living = WINDOWS[0].box;
  if (!inside || inside.body !== body) {
    // Set below the living-room horizon, out of sight.
    return { x: living.x + living.w * 0.7, y: living.y + living.h * 1.2, o: 0 };
  }
  const w = (WINDOWS.find((win) => win.id === inside.window) ?? WINDOWS[0]).box;
  return { x: w.x + inside.u * w.w, y: w.y + inside.v * w.h, o: 1 };
}

/**
 * The house stage: the house as the section's backdrop, outside or cut open
 * inside, with the live home state and the scene's look handed to it as CSS
 * custom properties.
 */
export function HouseStage({ entered }: { entered: boolean }) {
  const { scene, lights, blinds, armed, temp, volume, playing } = useHome();
  // The visual scene lags behind the logical scene during the crossfade.
  // sceneData and look are derived from visualScene so the CSS vars stay
  // stable while fading out, and snap to the new values while invisible.
  const stage = useRef<HTMLDivElement>(null);

  // Flight progress toward `entered`, animated frame by frame. With reduced motion
  // there's no flight: progress follows `entered` directly and CSS crossfades.
  const [animated, setProgress] = useState(entered ? 1 : 0);
  const progressRef = useRef(animated);
  const still = reducedMotion();
  const progress = still ? (entered ? 1 : 0) : animated;
  useEffect(() => {
    const target = entered ? 1 : 0;
    if (reducedMotion()) {
      progressRef.current = target;
      return;
    }
    const from = progressRef.current;
    if (from === target) return;
    const duration = FLIGHT_MS * Math.abs(target - from);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - start) / duration);
      progressRef.current = from + (target - from) * k;
      setProgress(progressRef.current);
      if (k < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [entered]);
  const flying = progress > 0 && progress < 1;
  const { wipe, camera: t, land } = flight(progress);
  // Re-project the interior only when the camera has actually moved.
  const section = useMemo(() => (flying ? sectionAt(t) : SECTION), [flying, t]);
  const view = useMemo(() => (flying ? viewAt(t) : SECTION_VIEW), [flying, t]);

  // The slice: the section plane's position across the view (0–1). Once inside it
  // stays fully cut, so the building can't flash back as the flight lands. With
  // reduced motion there's no sweep; the building crossfades instead.
  const sliced = flying ? wipe : progress === 1 && !still ? 1 : 0;
  // At rest exactly one house shows; mid-flight the building stays solid and the
  // slice does the work. The landscape stays, dimmed while inside.
  const exteriorOpacity = flying ? 1 : progress === 1 ? 0 : 1;
  const interiorOpacity = progress > 0 ? 1 : 0;
  const landOpacity = flying ? land : progress === 1 ? 1 - LAND_DIM : 1;

  // Everything that changes frame by frame is written straight onto the element it
  // affects, as a transform or an opacity, so the browser only recomposites cached
  // layers: nothing is restyled or repainted during the flight.
  //  - each layer's opacity;
  //  - the slice: an outer wrapper clips and slides right while the inner one slides
  //    back left by the same amount, so the building stays put and is cut away from
  //    the left, purely with transforms;
  //  - the glowing plane, an HTML line moved with a transform.
  useLayoutEffect(() => {
    const root = stage.current;
    const land = root?.querySelector<SVGSVGElement>('.house--land');
    const el = root?.querySelector<SVGSVGElement>('.house--building');
    const inside = root?.querySelector<SVGSVGElement>('.interior');
    const outer = root?.querySelector<HTMLElement>('.slice');
    const inner = root?.querySelector<HTMLElement>('.slice-inner');
    const line = root?.querySelector<HTMLElement>('.cutline');
    if (!root || !land || !el || !inside || !outer || !inner || !line) return;
    land.style.opacity = String(landOpacity);
    inside.style.opacity = String(interiorOpacity);
    el.style.opacity = String(exteriorOpacity);
    // The view you're not in isn't painted at all at rest (opacity alone still paints
    // it on every frame of a scene change). With reduced motion CSS delays the
    // switch to the end of the crossfade (see House.css).
    inside.style.visibility = interiorOpacity > 0 ? '' : 'hidden';
    el.style.visibility = exteriorOpacity > 0 ? '' : 'hidden';
    // The clip keeps everything right of the plane. It travels across everything in
    // the layer (pool and garden lights included), so nothing pops in or out.
    // It crosses the pool and terrace briskly, then spends most of its time crossing
    // the walls, which is what the eye follows.
    const from = BUILDING_SPAN.x0 - 2;
    const to = Math.max(BUILDING_SPAN.x1, WALL_SPAN.x1) + 2;
    const walls = WALL_SPAN.x0;
    const x =
      sliced < LEAD_IN
        ? from + (sliced / LEAD_IN) * (walls - from)
        : walls + ((sliced - LEAD_IN) / (1 - LEAD_IN)) * (to - walls);
    // From SVG units to the stage's pixels (the landscape layer shares the building's
    // framing and parallax, so its box maps both).
    const sr = root.getBoundingClientRect();
    const lr = land.getBoundingClientRect();
    const scale = lr.width / VIEW.w;
    const cut = sliced > 0 ? lr.left - sr.left + (x - VIEW.x) * scale : 0;
    // At rest: no transform at all, so the wrappers don't become layers of their own.
    outer.style.transform = flying ? `translate3d(${cut.toFixed(1)}px,0,0)` : '';
    inner.style.transform = flying ? `translate3d(${(-cut).toFixed(1)}px,0,0)` : '';
    // The glowing plane only shows over the walls: it fades in as it reaches them and
    // out as it leaves, so it never hangs in empty space or switches off abruptly.
    const ramp = 0.14 * (WALL_SPAN.x1 - WALL_SPAN.x0);
    const over = Math.min((x - WALL_SPAN.x0) / ramp, (WALL_SPAN.x1 - x) / ramp);
    const glow = flying ? Math.min(1, Math.max(0, over)) : 0;
    line.style.opacity = (glow * glow * (3 - 2 * glow)).toFixed(3);
    if (glow > 0) {
      line.style.top = `${(lr.top - sr.top - lr.height * 0.1).toFixed(1)}px`;
      line.style.height = `${(lr.height * 1.4).toFixed(1)}px`;
      line.style.transform = `translate3d(${cut.toFixed(1)}px,0,0)`;
    }
  }, [exteriorOpacity, interiorOpacity, landOpacity, sliced, flying, wipe]);

  // Scene crossfade: instead of transitioning 28+ CSS custom properties (which
  // forces per-frame style recalc on every SVG element), we do a pure-GPU opacity
  // fade.  Fade out (old scene) → snap all CSS vars while invisible → fade in
  // (new scene).  Total ≈ 700 ms, every frame is a single compositor op.
  const [visualScene, setVisualScene] = useState(scene);
  const [crossfading, setCrossfading] = useState(false);
  const isFirstScene = useRef(true);

  useEffect(() => {
    if (isFirstScene.current) {
      isFirstScene.current = false;
      setVisualScene(scene);
      return;
    }
    if (scene === visualScene) return;
    // Reduced motion: skip the fade, just snap.
    if (reducedMotion()) {
      setVisualScene(scene);
      return;
    }
    setCrossfading(true); // triggers opacity: 0 via CSS
    const id = window.setTimeout(() => {
      setVisualScene(scene); // apply new scene vars while invisible
      // A rAF ensures the browser paints the new vars before fading in.
      requestAnimationFrame(() => setCrossfading(false));
    }, CROSSFADE_HALF_MS);
    return () => window.clearTimeout(id);
  }, [scene, visualScene]);

  // Pointer parallax: sky and house drift apart a little. Writes straight to the
  // element (no re-render); CSS transitions do the easing.
  useEffect(() => {
    const el = stage.current;
    if (!el || !prefersRichMotion()) return;

    let frame = 0;
    let px = 0;
    let py = 0;
    // Written onto just the elements that move (the variables don't inherit), so a
    // pointer move restyles a handful of elements, not every shape in the house.
    const write = () => {
      frame = 0;
      for (const t of el.querySelectorAll<SVGElement>('.house, .interior, .h-sky-layer')) {
        t.style.setProperty('--px', px.toFixed(3));
        t.style.setProperty('--py', py.toFixed(3));
      }
    };
    const target = el.parentElement ?? el;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!frame) frame = requestAnimationFrame(write);
    };
    const onLeave = () => {
      px = 0;
      py = 0;
      if (!frame) frame = requestAnimationFrame(write);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerleave', onLeave);
    return () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Derive look from visualScene (the deferred scene), so CSS vars stay stable
  // during the fade-out and snap to new values while the stage is invisible.
  const sceneData = SCENES[visualScene];
  const look = HOUSE_SCENES[sceneData.name];

  const sun = skyPoint(look.sun, 0.85);
  const moon = skyPoint(look.moon, 0.75);
  const iSun = windowPoint(look.inside, 'sun');
  const iMoon = windowPoint(look.inside, 'moon');
  const cam = focusOn(look.focus);
  const vars = {
    '--light-0': lights[0] / 100,
    '--light-1': lights[1] / 100,
    '--light-2': lights[2] / 100,
    '--blinds': blinds / 100,
    '--solar': Math.min(1, sceneData.solar / SOLAR_MAX_KW),
    '--vol': volume / 100,
    '--night': look.night,
    '--stars': look.stars,
    '--sky-top': look.sky.top,
    '--sky-mid': look.sky.mid,
    '--sky-horizon': look.sky.horizon,
    '--sun-color': look.sun?.color ?? '#ffb36b',
    '--sun-o': look.sun ? 1 : 0,
    '--sun-x': sun.x,
    '--sun-y': sun.y,
    '--moon-o': look.moon ? 1 : 0,
    '--moon-x': moon.x,
    '--moon-y': moon.y,
    '--isun-x': iSun.x,
    '--isun-y': iSun.y,
    '--isun-o': iSun.o,
    '--imoon-x': iMoon.x,
    '--imoon-y': iMoon.y,
    '--imoon-o': iMoon.o,
    '--fx': cam.x,
    '--fy': cam.y,
    '--cs': cam.s,
  } as CSSProperties;

  const state = `${describeLights(lights)}, ${describeBlinds(blinds)}${armed ? ', alarm armed' : ''}`;
  const outsideLabel = `Outside the house — ${sceneData.name}: ${state}.`;
  const insideLabel = `Inside the house — ${sceneData.name}: ${INSIDE_PROPS[sceneData.name]}, ${state}.`;

  const className = [
    'house-stage',
    `scene-${sceneData.name.toLowerCase()}`,
    `focus-${look.focus}`,
    entered && 'is-inside',
    flying && 'is-flying',
    armed && 'is-armed',
    playing && volume > 0 && 'is-playing',
    crossfading && 'is-crossfading',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={stage} className={className} style={vars}>
      {/* Three layers, bottom to top: the landscape, the cut-open interior, and the
          exterior building, which melts away to reveal it. */}
      <House layer="land" />
      <div className="house-view" aria-hidden={!entered}>
        <Interior
          label={insideLabel}
          temp={temp}
          section={section}
          view={view}
          frame={flying ? t : 1}
        />
      </div>
      <div className="slice">
        <div className="slice-inner">
          <div className="house-view" aria-hidden={entered}>
            <House layer="building" label={outsideLabel} />
          </div>
        </div>
      </div>
      <div className="cutline" aria-hidden="true" />
    </div>
  );
}
