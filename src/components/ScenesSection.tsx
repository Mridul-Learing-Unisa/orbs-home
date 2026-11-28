import { HouseStage } from './house/HouseStage';
import { ControlPanel } from './panel/ControlPanel';
import './ScenesSection.css';

/**
 * One screen: the house fills it as a backdrop, the heading sits over the sky and
 * the control deck floats along the bottom.
 */
export function ScenesSection() {
  return (
    <section className="scenes" id="scenes">
      <HouseStage />
      <div className="wrap scenes-head">
        <h2>Choose a scene. The whole house answers.</h2>
        <div className="mi scenes-kicker">Control panel · touch everything</div>
        <p className="scenes-lede">Select a scene, then adjust anything by hand.</p>
        <p className="mi scenes-hint">Pick a scene to step inside</p>
      </div>
      <div className="scenes-panel">
        <ControlPanel />
      </div>
    </section>
  );
}
