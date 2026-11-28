/*
 * House stage.
 *
 * HouseStage sets these on .house-stage. They're registered below, so the browser
 * animates them itself and everything that uses them follows smoothly:
 *   --light-0/1/2   living, kitchen, bedroom brightness (0–1)
 *   --blinds        how far the blinds are open (0–1)
 *   --solar         solar output as a share of SOLAR_MAX_KW (0–1)
 *   --night         0 = daylight, 1 = deep night (darkens and cools the outdoors)
 *   --stars, --sun-o, --moon-o                  visibility (0–1)
 *   --sun-x/y, --moon-x/y                       position in SVG units
 *   --sky-top/mid/horizon, --sun-color          colours
 * and, from the pointer (rich motion only), --px / --py in -1…1.
 */

@property--light - 0 { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--light - 1 { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--light - 2 { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--blinds { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--solar { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--night { syntax: '<number>'; inherits: true; initial - value: 0.8; }
@property--stars { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--sun - o { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--moon - o { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--sun - x { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--sun - y { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--moon - x { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--moon - y { syntax: '<number>'; inherits: true; initial - value: 0; }
@property--sky - top { syntax: '<color>'; inherits: true; initial - value: #0e1330; }
@property--sky - mid { syntax: '<color>'; inherits: true; initial - value: #222a5c; }
@property--sky - horizon { syntax: '<color>'; inherits: true; initial - value: #45336c; }
@property--sun - color { syntax: '<color>'; inherits: true; initial - value: #ffd29a; }
/* Per-element values (set on just the element that uses them, never inherited), so
   changing them restyles one element rather than every shape inside it. */
@property--px { syntax: '<number>'; inherits: false; initial - value: 0; }
@property--py { syntax: '<number>'; inherits: false; initial - value: 0; }
@property--k { syntax: '<number>'; inherits: false; initial - value: 1; }
@property--vcx { syntax: '<number>'; inherits: false; initial - value: 0; }
@property--vcy { syntax: '<number>'; inherits: false; initial - value: 0; }
/* --fk inherits: the lock, outline and side-wall details inside the camera group read it. */
@property--fk { syntax: '<number>'; inherits: true; initial - value: 1; }


.house - stage {
  --px: 0;
  --py: 0;
  --scene - t: 1.6s cubic - bezier(0.45, 0, 0.2, 1);
  /* The camera inside pans on the scene's timing (instant with reduced motion). */
  --cam - t: var(--scene - t);
  /* Hand-set values (sliders) follow quickly; scene changes morph slowly. */
  --hand - t: 0.45s ease - out;
  /* How far the backdrop reaches into the sections above and below. */
  --bleed: 22vh;
  position: absolute;
  inset: calc(-1 * var(--bleed)) 0;
  /* Behind the neighbouring sections' text, above the page's ambient glow. */
  z - index: -1;
  overflow: hidden;
  transition:
  --night var(--scene - t),
    --stars var(--scene - t),
      --sun - o var(--scene - t),
        --moon - o var(--scene - t),
          --sun - x var(--scene - t),
            --sun - y var(--scene - t),
              --moon - x var(--scene - t),
                --moon - y var(--scene - t),
                  --sky - top var(--scene - t),
                    --sky - mid var(--scene - t),
                      --sky - horizon var(--scene - t),
                        --sun - color var(--scene - t),
                          --solar var(--scene - t),
                            --light - 0 var(--hand - t),
                              --light - 1 var(--hand - t),
                                --light - 2 var(--hand - t),
                                  --blinds var(--hand - t),
                                    --vol var(--hand - t),
                                      --isun - x var(--scene - t),
                                        --isun - y var(--scene - t),
                                          --isun - o var(--scene - t),
                                            --imoon - x var(--scene - t),
                                              --imoon - y var(--scene - t),
                                                --imoon - o var(--scene - t),
                                                  --fx var(--cam - t),
                                                    --fy var(--cam - t),
                                                      --cs var(--cam - t);
  /* Long, eased fades at both ends, across the bleed: the sky dissolves into the
     page's glow above, and the ground into the dark below. */
  --fade: linear - gradient(
    transparent 0 %,
    rgba(0, 0, 0, 0.08) 7 %,
    rgba(0, 0, 0, 0.3) 14 %,
    rgba(0, 0, 0, 0.65) 21 %,
    #000 30 %,
    #000 66 %,
    rgba(0, 0, 0, 0.7) 76 %,
    rgba(0, 0, 0, 0.32) 86 %,
    rgba(0, 0, 0, 0.08) 94 %,
    transparent 100 %
  );
  -webkit - mask - image: var(--fade);
  mask - image: var(--fade);
}
.house - stage.is - morphing {
  --hand - t: var(--scene - t);
}

/* Framing: the SVG is sized and placed by these; sky and ground run past its box. */
/* Each view's wrapper only carries aria-hidden; the SVG inside is laid out by the stage. */
.house - view {
  display: contents;
}

/* Both views sit in the same frame: between the heading and the deck, toward the right. */
.house - stage {
  --house - w: min(72vw, 118vh);
  --house - dx: 11vw;
  --house - dy: -6vh;
  /* The interior gets its own frame, clear of the heading, so camera moves stay inside it. */
  --in -w: min(52vw, 96vh);
  --in -dx: 20vw;
  --in -dy: -8vh;
  --in -h: auto;
  --fly: cubic - bezier(0.65, 0, 0.35, 1);
}
.house,
.interior {
  position: absolute;
  left: 50 %;
  top: 50 %;
  width: var(--house - w);
  height: auto;
  overflow: visible;
  translate: calc(-50 % + var(--house - dx)) calc(-50 % + var(--house - dy));
}

/* ---------- Outside ⇄ inside ----------
   HouseStage flies the camera (see flight() there): the exterior dissolves over the
   cut-open house drawn from the very same viewpoint, then the camera orbits round
   to face it. Here: each view's opacity, and the interior's frame, which morphs
   from the exterior's framing (--k = 0) to its own (--k = 1) as the camera moves. */
.house,
.interior {
  /* Both lean with the pointer by the same amount, so the dissolve lines up exactly. */
  transform: translate(calc(var(--px) * -1.4 %), calc(var(--py) * -1 %));
}
.house {
  transition: transform 1.4s cubic - bezier(0.2, 0.8, 0.2, 1);
}
/* Opacity only ever switches at rest: the flight itself decides what shows (slice,
   camera), so no fade may linger after it lands. Reduced motion crossfades instead. */
/* The building layer: twice the size, same centre (see House.tsx), and its own cached
   compositor layer, so HouseStage can fade it (inline opacity) without repainting. */
.house--building {
  width: calc(var(--house - w) * 2);
  /* Half the parallax percentage, since the element is twice as wide. */
  transform: translate(calc(var(--px) * -0.7 %), calc(var(--py) * -0.5 %));
}
/* The slice (see HouseStage): two full-size wrappers sliding in opposite directions. */
.slice,
.slice - inner {
  position: absolute;
  inset: 0;
}
.slice {
  overflow: hidden;
}
/* GPU layers only while flying, when the slice and fades are pure compositing. At
   rest (and during a scene change, when every layer is being repainted anyway) they
   stay ordinary layers, so the whole picture always updates together in one frame. */
.is - flying.slice,
.is - flying.slice - inner,
.is - flying.house--land,
.is - flying.house--building,
.is - flying.interior {
  will - change: transform, opacity;
}
.is - inside.house {
  pointer - events: none;
}
.interior {
  --k: 1;
  width: calc(var(--house - w) + (var(--in -w) - var(--house - w)) * var(--k));
  translate: calc(-50 % + var(--house - dx) + (var(--in -dx) - var(--house - dx)) * var(--k))
  calc(-50 % + var(--house - dy) + (var(--in -dy) - var(--house - dy)) * var(--k));
  opacity: 0;
  pointer - events: none;
  transition: transform 1.4s cubic - bezier(0.2, 0.8, 0.2, 1);
}
/* Frame by frame while flying: no easing on top of the camera's own. */
@media(prefers - reduced - motion: reduce) {
  .house--building,
  .house--land,
  .interior {
    transition:
      opacity 0.6s ease,
      visibility 0.6s;
  }
}
/* Sun and moon are placed for the settled view; keep them out of the flight. */
.is - flying.i - sun,
.is - flying.i - moon {
  visibility: hidden;
}
.h - sky - layer {
  transform: translate(calc(var(--px) * 12px), calc(var(--py) * 8px));
  transition: transform 1.4s cubic - bezier(0.2, 0.8, 0.2, 1);
}

/* ---------- Sky ---------- */

.h - sky - top {
  stop - color: var(--sky - top);
}
.h - sky - mid {
  stop - color: var(--sky - mid);
}
.h - sky - horizon {
  stop - color: var(--sky - horizon);
}
.h - sun - core {
  stop - color: var(--sun - color);
}
.h - sun {
  transform: translate(calc(var(--sun - x) * 1px), calc(var(--sun - y) * 1px));
  opacity: var(--sun - o);
}
.h - moon {
  transform: translate(calc(var(--moon - x) * 1px), calc(var(--moon - y) * 1px));
  opacity: var(--moon - o);
}
.h - moon - shadow {
  fill: var(--sky - top);
}
.h - stars {
  fill: #fff;
  opacity: var(--stars);
}

/* ---------- Materials ----------
   Every outdoor surface carries its daylight colour in --f and is pulled toward
   a cool night ink as --night rises. */

.f {
  fill: color - mix(in oklab, var(--f) calc(100 % - var(--night) * 74 %), #0a0e1c);
}
/* The building's surfaces get a hairline outline in their own colour, growing each
   shape by half a pixel. It's invisible, but it closes the anti-aliased seams where
   the cutaway beneath shares an edge with the exterior (at the start of stepping in). */
.h - building.f {
  stroke: color - mix(in oklab, var(--f) calc(100 % - var(--night) * 74 %), #0a0e1c);
  stroke - width: 1.2px;
  stroke - linejoin: round;
}
.h - building.h - solar > g > polygon {
  stroke: #222c45;
  stroke - width: 1.2px;
  stroke - linejoin: round;
}
.tint - stop {
  stop - color: color - mix(in oklab, var(--f) calc(100 % - var(--night) * 74 %), #0a0e1c);
}
.h - boards {
  stroke: #2e1f14;
  stroke - width: 1;
  opacity: 0.45;
}
.h - joints {
  stroke: #000;
  stroke - width: 0.8;
  opacity: 0.12;
}
.h - handle {
  stroke: #b9b4ab;
  stroke - width: 2;
  stroke - linecap: round;
}
.h - mullions {
  stroke: #17171a;
  stroke - width: 2.5;
}
.h - frame {
  fill: none;
  stroke: #121214;
  stroke - width: 3.5;
  stroke - linejoin: round;
}

/* ---------- Rooms ---------- */

.h - room - 0 {
  --l: var(--light - 0);
}
.h - room - 1 {
  --l: var(--light - 1);
}
.h - room - 2 {
  --l: var(--light - 2);
}
.h - lamp {
  opacity: min(1, calc(var(--l) * 1.4));
}
/* The room goes dark unless a lamp or daylight lights it. */
.h - dark {
  fill: #07080c;
  opacity: calc(0.93 - min(0.93, max(var(--l) * 1.25, (1 - var(--night)) * 0.72)));
}
.h - bulb {
  opacity: calc(0.15 + min(0.85, var(--l) * 3));
}
/* Glass reflects the sky; more so by day, when the room is darker than outside. */
.h - reflect {
  opacity: calc(0.3 + (1 - var(--night)) * 0.4);
}
.h - blind {
  transform - box: fill - box;
  transform - origin: 50 % 0;
  transform: scaleY(calc(1 - var(--blinds)));
}

/* Light from the rooms falling on the terrace, the pool and the night air. */
.h - spill {
  opacity: calc(min(1, var(--l) * 1.4) * (0.25 + var(--night) * 0.75));
}
.h - bloom ellipse {
  opacity: calc(var(--l) * var(--night) * 0.55);
}
.h - mirror {
  opacity: calc(var(--l) * 0.55);
}
.h - water - sky {
  fill: var(--sky - horizon);
  opacity: 0.4;
}
.h - water - body {
  fill: #0a0e1c;
  opacity: 0.35;
}
.h - pool - light {
  opacity: calc(var(--night) * 0.75);
}

/* ---------- Garden lighting ---------- */

.h - bollard,
.h - wash {
  opacity: calc(max(0, var(--night) - 0.3) * 1.4);
}

/* ---------- Solar ---------- */

.h - cells {
  stroke: #5d74a6;
  stroke - width: 0.7;
  opacity: 0.45;
}
.h - solar - sheen {
  fill: #8fb0ff;
  opacity: calc(var(--solar) * 0.3);
}
.h - shimmer {
  opacity: min(1, calc(var(--solar) * 1.6));
}
.h - shimmer - band {
  transform - box: fill - box;
  animation: shimmer 4.5s cubic - bezier(0.4, 0, 0.2, 1) infinite;
}
@keyframes shimmer {
  to {
    transform: translateX(480 %);
  }
}
.h - energy {
  stroke: var(--c3);
  stroke - width: 2;
  stroke - dasharray: 5 8;
  opacity: min(0.9, calc(var(--solar) * 2));
  animation: energy 1.2s linear infinite;
}
@keyframes energy {
  to {
    stroke - dashoffset: -13;
  }
}

/* ---------- Security ---------- */

.h - led {
  fill: #3e8f5c;
  opacity: 0.7;
  transition:
    fill 0.6s,
    opacity 0.6s;
}
.is - armed.h - led {
  fill: #ff4b4b;
  opacity: 1;
}
.h - sweep {
  fill: none;
  stroke: #ff4b4b;
  stroke - width: 2;
  stroke - linecap: round;
  stroke - dasharray: 10 90;
  opacity: 0;
  transition: opacity 0.8s;
  animation: sweep 5s linear infinite;
}
.is - armed.h - sweep {
  opacity: 0.9;
}
@keyframes sweep {
  to {
    stroke - dashoffset: -100;
  }
}

/* ---------- Responsive ---------- */

@media(max - width: 760px) {
  .house - stage {
    --house - w: 136vw;
    --house - dx: 4vw;
    --house - dy: -3vh;
    /* Wider than the screen: the screen edge crops it, cleanly. */
    --in -w: 128vw;
    --in -dx: 0px;
    --in -dy: 4vh;
  }

}

/* Reduced motion: no fly-through or parallax, just a crossfade. */
@media(prefers - reduced - motion: reduce) {
  .house,
  .h - sky - layer {
    transform: none;
  }
  .house - stage {
    --cam - t: 0s;
  }
}
