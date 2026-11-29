import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useMedia } from '../hooks/useMedia';
import type { CSSVars } from '../types';
import './Range.css';

interface RangeProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
}

/** Same breakpoint as the one-tile-at-a-time deck in ControlPanel.css. */
const PHONE = '(max-width: 760px)';

/**
 * A 0–100 control. On larger screens it's a slider whose track fills up to the thumb
 * in the scene's accent colour. On phones it's a tall pill that fills from the bottom
 * and is dragged up and down, so it never fights the sideways swipe between tiles.
 */
export function Range(props: RangeProps) {
  const phone = useMedia(PHONE);
  return phone ? <FillRange {...props} /> : <LineRange {...props} />;
}

function LineRange({ value, onChange, label, min = 0, max = 100 }: RangeProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      className="range"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      style={{ '--v': `${pct}%` } as CSSVars}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

/** How far a finger moves before a press counts as a drag rather than a tap. */
const SLOP = 4;

function FillRange({ value, onChange, label, min = 0, max = 100 }: RangeProps) {
  const drag = useRef<{ id: number; y: number; from: number; height: number; moved: boolean } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));
  const set = (v: number) => {
    const next = clamp(v);
    if (next !== value) onChange(next);
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const height = e.currentTarget.getBoundingClientRect().height;
    drag.current = { id: e.pointerId, y: e.clientY, from: value, height, moved: false };
  };

  // Drag is relative, like iOS: the level moves with the finger from wherever it
  // was, rather than jumping to where the finger landed.
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = d.y - e.clientY;
    if (!d.moved && Math.abs(dy) < SLOP) return;
    d.moved = true;
    set(d.from + (dy / d.height) * (max - min));
  };

  // A tap (no drag) sets the level to where it landed.
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) return;
    const box = e.currentTarget.getBoundingClientRect();
    set(min + ((box.bottom - e.clientY) / box.height) * (max - min));
  };

  // The browser took the gesture over as a sideways swipe: put the level back.
  const cancel = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) set(d.from);
  };

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const span = max - min;
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: span / 10,
      PageDown: -span / 10,
    };
    if (e.key in steps) set(value + steps[e.key]);
    else if (e.key === 'Home') set(min);
    else if (e.key === 'End') set(max);
    else return;
    e.preventDefault();
  };

  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div
      className="fill"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${Math.round(pct)}%`}
      style={{ '--v': `${pct}%` } as CSSVars}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onKeyDown={key}
    >
      <span className="fill-level" />
      {/* Dark once the level has risen behind the number, light until then. */}
      <span className={pct >= 20 ? 'fill-value fill-value--on' : 'fill-value'} aria-hidden="true">
        {Math.round(pct)}%
      </span>
    </div>
  );
}
