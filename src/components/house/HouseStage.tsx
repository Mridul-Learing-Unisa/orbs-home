import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { HOUSE_SCENES } from '../../data/houseScenes';
import { LIGHT_ROOMS, SCENES, SOLAR_MAX_KW } from '../../data/scenes';
import { prefersRichMotion } from '../../hooks/motion';
import { useHome } from '../../state/useHome';
import { VIEW } from './geometry';
import { House } from './House';
import './House.css';

/** How long a scene change takes to morph (matches the page palette fade). */
const MORPH_MS = 1700;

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

/** A sky body's position in SVG units: across the view, and up from the horizon (y = 0). */
const skyPoint = (p: { x: number; y: number } | undefined, fallbackX: number) => ({
  x: VIEW.x + (p?.x ?? fallbackX) * VIEW.w,
  // With no sun (or moon), it sinks below the horizon instead of vanishing in place.
  y: p ? -p.y * VIEW.h * 1.1 : VIEW.h * 0.15,
});

/**
 * The house stage: the house as the section's backdrop, with the live home state
 * and the scene's sky handed to it as CSS custom properties.
 */
export function HouseStage() {
  const { scene, lights, blinds, armed } = useHome();
  const sceneData = SCENES[scene];
  const look = HOUSE_SCENES[sceneData.name];
  const stage = useRef<HTMLDivElement>(null);

  // While a scene change morphs, hand-set values (lights, blinds) take the slow
  // scene timing too, so the whole house changes together.
  const [morphing, setMorphing] = useState(false);
  const firstScene = useRef(true);
  useEffect(() => {
    if (firstScene.current) {
      firstScene.current = false;
      return;
    }
    setMorphing(true);
    const t = window.setTimeout(() => setMorphing(false), MORPH_MS);
    return () => window.clearTimeout(t);
  }, [scene]);

  // Pointer parallax: sky and house drift apart a little. Writes straight to the
  // element (no re-render); CSS transitions do the easing.
  useEffect(() => {
    const el = stage.current;
    if (!el || !prefersRichMotion()) return;

    let frame = 0;
    let px = 0;
    let py = 0;
    const write = () => {
      frame = 0;
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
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

  const sun = skyPoint(look.sun, 0.85);
  const moon = skyPoint(look.moon, 0.75);
  const vars = {
    '--light-0': lights[0] / 100,
    '--light-1': lights[1] / 100,
    '--light-2': lights[2] / 100,
    '--blinds': blinds / 100,
    '--solar': Math.min(1, sceneData.solar / SOLAR_MAX_KW),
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
  } as CSSProperties;

  const label =
    `Outside the house — ${sceneData.name}: ${describeLights(lights)}, ${describeBlinds(blinds)}` +
    (armed ? ', alarm armed.' : '.');

  const className = ['house-stage', armed && 'is-armed', morphing && 'is-morphing'].filter(Boolean).join(' ');

  return (
    <div ref={stage} className={className} style={vars}>
      <House label={label} />
    </div>
  );
}
