/**
 * How the house stage presents each scene: sky, how dark it is outside, sun/moon,
 * and which room the camera favours once inside. Keyed by scene name (see scenes.ts).
 */

export type Room = 'living' | 'kitchen' | 'bedroom';

export interface HouseScene {
  /** Room the camera pans to inside; 'wide' shows all rooms, 'pullback' a little more. */
  focus: Room | 'wide' | 'pullback';
  sky: {
    top: string;
    mid: string;
    horizon: string;
  };
  /** 0 = full daylight, 1 = deep night. Darkens and cools everything outdoors. */
  night: number;
  /** Sun or moon position: x across the view (0–1), height above the horizon (0–1). */
  sun?: { x: number; y: number; color: string };
  moon?: { x: number; y: number };
  /** Star visibility, 0–1. */
  stars: number;
  /**
   * Seen from inside: which window the sun or moon shows in, and where in that
   * window (u across, v down, 0–1). The horizon sits at v ≈ 0.7.
   */
  inside?: { body: 'sun' | 'moon'; window: 'living' | 'kitchen' | 'bedHigh' | 'bedSide'; u: number; v: number };
}

export const HOUSE_SCENES: Record<string, HouseScene> = {
  Sunrise: {
    focus: 'bedroom',
    sky: { top: '#2b3768', mid: '#b86b78', horizon: '#f4b277' },
    night: 0.32,
    sun: { x: 0.14, y: 0.06, color: '#ffd29a' },
    stars: 0.08,
    inside: { body: 'sun', window: 'bedSide', u: 0.5, v: 0.66 },
  },
  Day: {
    focus: 'wide',
    sky: { top: '#3f6fae', mid: '#86acd8', horizon: '#d6e2ea' },
    night: 0,
    sun: { x: 0.82, y: 0.42, color: '#fff6df' },
    stars: 0,
    inside: { body: 'sun', window: 'living', u: 0.82, v: 0.16 },
  },
  Sunset: {
    focus: 'living',
    sky: { top: '#2a2452', mid: '#9c4f8c', horizon: '#f08a4b' },
    night: 0.42,
    sun: { x: 0.86, y: 0.05, color: '#ffb36b' },
    stars: 0.1,
    inside: { body: 'sun', window: 'living', u: 0.78, v: 0.62 },
  },
  Entertain: {
    focus: 'kitchen',
    sky: { top: '#121831', mid: '#36295a', horizon: '#7d4766' },
    night: 0.72,
    stars: 0.35,
  },
  Cinema: {
    focus: 'living',
    sky: { top: '#0e1330', mid: '#222a5c', horizon: '#45336c' },
    night: 0.8,
    stars: 0.5,
  },
  Night: {
    focus: 'wide',
    sky: { top: '#060a1b', mid: '#0f1739', horizon: '#1c2a55' },
    night: 0.9,
    moon: { x: 0.7, y: 0.4 },
    stars: 1,
    inside: { body: 'moon', window: 'bedHigh', u: 0.8, v: 0.3 },
  },
  Sleep: {
    focus: 'bedroom',
    sky: { top: '#04060e', mid: '#0a1027', horizon: '#121a38' },
    night: 0.96,
    moon: { x: 0.7, y: 0.3 },
    stars: 0.65,
    inside: { body: 'moon', window: 'bedSide', u: 0.5, v: 0.22 },
  },
  Away: {
    focus: 'pullback',
    sky: { top: '#1c2333', mid: '#384455', horizon: '#68727e' },
    night: 0.5,
    stars: 0.15,
  },
};
