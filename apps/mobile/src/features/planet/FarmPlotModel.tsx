import { SampleObject } from './SampleObject';
import type { PlotStage } from './farmRules';

const crops: Partial<Record<PlotStage, string>> = { sprout: 'potato_sprout', growing: 'potato_growing', ready: 'potato_ready' };

/** Plot and crop models share one origin (the plot's centre at ground level), so they stack in place. Stakes mark a plot Aroomi has not tilled yet. */
export function FarmPlotModel({ stage, staked, queued }: { stage: PlotStage; staked: boolean; queued: boolean }) {
  const crop = !staked && crops[stage];
  return <>
    <SampleObject asset={staked ? 'plot_bare' : stage === 'seeded' ? 'plot_seeded' : 'plot_tilled'} />
    {crop && <SampleObject asset={crop} />}
    {/* A queued job shows a yellow mark above the plot until Aroomi gets there. */}
    {queued && <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.035, 12, 8]} /><meshBasicMaterial color="#F6C85D" /></mesh>}
  </>;
}
