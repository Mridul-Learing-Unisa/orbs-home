import { useState } from 'react';
import { HouseStage } from './house/HouseStage';
import { ControlPanel } from './panel/ControlPanel';
import './ScenesSection.css';

type View = 'exterior' | 'interior';

const VIEWS: { id: View; label: string }[] = [
  { id: 'exterior', label: 'Exterior' },
  { id: 'interior', label: 'Interior' },
];

/**
 * One screen: the house fills it as a backdrop, the heading sits over the sky and
 * the control deck floats along the bottom. A toggle switches between the house
 * from outside and the cut-open view of its rooms.
 */
export function ScenesSection() {
  const [view, setView] = useState<View>('exterior');

  return (
    <section className="scenes" id="scenes">
      <HouseStage entered={view === 'interior'} />
      <div className="wrap scenes-head">
        <h2>Choose a scene. The whole house answers.</h2>
        <div className="mi scenes-kicker">Control panel · touch everything</div>
        <p className="scenes-lede">Select a scene, then adjust anything by hand.</p>
        <div className="view-toggle" role="group" aria-label="View of the house" data-view={view}>
          <span className="view-toggle-pill" aria-hidden="true" />
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <div className="scenes-panel">
        <ControlPanel />
      </div>
    </section>
  );
}
