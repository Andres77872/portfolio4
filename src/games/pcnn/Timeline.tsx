import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import SegmentedControl from '../shared/SegmentedControl';
import { speedOptions, type SpeedId } from '../shared/speeds';
import { STEP_LIMITS, type Simulation } from './model';

const SPEED_OPTIONS = speedOptions('steps');

interface Props {
  run: Simulation;
  step: number;
  limit: number;
  speed: SpeedId;
  playing: boolean;
  target: number | null;
  onSeek: (step: number) => void;
  onSpeed: (speed: SpeedId) => void;
  onLimit: (steps: number) => void;
  onToggle: () => void;
}

export default function Timeline({ run, step, limit, speed, playing, target, onSeek, onSpeed, onLimit, onToggle }: Props) {
  const { active, covered } = run.at(step);
  const percent = (count: number) => `${((count / run.input.intensity.length) * 100).toFixed(1)}%`;
  const busy = playing || target !== null;
  const action = busy ? 'Pause' : step === limit ? 'Replay' : 'Play';
  const start = run.traceStart;
  const end = Math.min(run.latest, limit);
  const frames = run.trace(limit);
  const peak = Math.max(1, ...frames.map((frame) => frame.active));

  return (
    <section aria-label="Pulse timeline" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 @max-xs:gap-0">
          <Button type="button" size="sm" className="w-19 bg-indigo-600 text-white hover:bg-indigo-600/90 @sm:mr-1 @sm:w-22" onClick={onToggle}>
            {busy ? <Pause /> : <Play />} {action}
          </Button>
          <Button type="button" variant="outline" size="icon-sm" title="Previous step" aria-label="Previous step"
            disabled={step === 0} onClick={() => onSeek(step - 1)}>
            <StepBack />
          </Button>
          <Button type="button" variant="outline" size="icon-sm" title="Next step" aria-label="Next step"
            disabled={step === limit} onClick={() => onSeek(step + 1)}>
            <StepForward />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" title="Reset to step 0" aria-label="Reset to step 0"
            onClick={() => onSeek(0)}>
            <RotateCcw />
          </Button>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="@max-xs:sr-only">Steps</span>
          <select className="h-8 rounded-md border bg-card px-1 font-mono text-foreground @sm:px-2" value={limit}
            onChange={(event) => onLimit(Number(event.target.value))}>
            {STEP_LIMITS.map((count) => <option key={count} value={count}>{count.toLocaleString()}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-2 @max-[620px]:w-full @max-[620px]:justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">Speed</span>
          <SegmentedControl label="Simulation speed" options={SPEED_OPTIONS} value={speed} onChange={onSpeed}
            className="[&>button]:h-7 [&>button]:px-2.5" />
        </div>
      </div>
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
        <span className="w-[20ch]">
          {target === null ? `Step ${step.toLocaleString()} / ${limit.toLocaleString()}` : `Seek ${step.toLocaleString()} → ${target.toLocaleString()}`}
        </span>
        <input type="range" min={0} max={limit} value={target ?? step} onChange={(event) => onSeek(event.target.valueAsNumber)}
          aria-label="Simulation step" aria-valuetext={`Step ${target ?? step} of ${limit}, ${active} neurons firing at step ${step}`}
          className="h-6 min-w-24 flex-1 cursor-pointer accent-indigo-600 dark:accent-indigo-400" />
      </label>
      {/* Keep individual steps legible even when the overall run spans thousands. */}
      <div className="relative h-12 rounded-md bg-muted/55 px-2 focus-within:ring-2 focus-within:ring-ring">
        <div aria-hidden="true" className="relative flex h-full items-end justify-between gap-0.5 py-1">
          {frames.map((frame) => (
            <span key={frame.step - start} style={{ height: `${(frame.active / peak) * 100}%` }}
              className={cn('min-h-px flex-1 rounded-t-[2px]', frame.step <= step
                ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-muted-foreground/40')} />
          ))}
          <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: `${((step - start + 0.5) / frames.length) * 100}%` }}>
            <span className="absolute -top-0.5 -left-[3px] size-2 rounded-full bg-foreground" />
          </span>
        </div>
        <input type="range" min={start} max={end} value={step} disabled={start === end}
          onChange={(event) => onSeek(event.target.valueAsNumber)}
          title="Drag to a nearby step. Each bar counts how many neurons fired."
          aria-label="Nearby steps" aria-valuetext={`Step ${step}, ${active} neurons firing, ${percent(covered)} fired so far`}
          className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <span>Steps {start.toLocaleString()}–{end.toLocaleString()}</span>
        <span><strong className="text-foreground">{active.toLocaleString()} ({percent(active)})</strong> firing now</span>
        <span><strong className="text-foreground">{percent(covered)}</strong> fired at least once</span>
      </div>
    </section>
  );
}
