import { useEffect, useRef, useState } from 'react';
import { BlindsTile } from './BlindsTile';
import { ClimateTile } from './ClimateTile';
import { EnergyTile } from './EnergyTile';
import { LightsTile } from './LightsTile';
import { SceneTile } from './SceneTile';
import { SoundTile } from './SoundTile';
import './ControlPanel.css';

/** Tab names for the phone layout, in tile order. */
const TABS = ['Scene', 'Lights', 'Climate', 'Blinds', 'Sound', 'Energy'];

/**
 * The control deck: six tiles in a row. On phones the row shows one tile at a time
 * (swipe between them) with a tab bar above that follows the swipe and jumps to a
 * tile when tapped. On larger screens the tab bar is hidden.
 */
export function ControlPanel() {
  const panel = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // Keep the active tab in step with whichever tile is centred in the strip.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const middle = el.scrollLeft + el.clientWidth / 2;
        let best = 0;
        let bestDistance = Infinity;
        Array.from(el.children).forEach((child, i) => {
          const t = child as HTMLElement;
          const distance = Math.abs(t.offsetLeft + t.offsetWidth / 2 - middle);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
          }
        });
        setActive(best);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const show = (i: number) => {
    const el = panel.current;
    const tile = el?.children[i] as HTMLElement | undefined;
    if (!el || !tile) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: tile.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft), behavior: still ? 'auto' : 'smooth' });
    setActive(i);
  };

  return (
    <div className="panel-scroll">
      <div className="panel-edge">
        <div className="panel-tabs" aria-label="Controls">
          {TABS.map((name, i) => (
            <button key={name} type="button" aria-current={active === i} onClick={() => show(i)}>
              {name}
            </button>
          ))}
        </div>
        <div className="panel" ref={panel}>
          <SceneTile />
          <LightsTile />
          <ClimateTile />
          <BlindsTile />
          <SoundTile />
          <EnergyTile />
        </div>
      </div>
    </div>
  );
}
