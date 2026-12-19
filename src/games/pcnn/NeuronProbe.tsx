import { Crosshair } from 'lucide-react';
import { cn } from '@/lib/utils';
import { inspect, type Simulation } from './model';

interface Props {
  run: Simulation;
  baseline: Simulation | null;
  limit: number;
  pixel: number;
  step: number;
}

/** On narrow screens the full inspector sits below the controls. Keep the
 * selected neuron's decision next to the activation map as well. */
export function CompactProbe({ run, pixel, step }: Omit<Props, 'baseline' | 'limit'>) {
  const { width } = run.input;
  const { activity, threshold, pulse } = inspect(run, step, pixel);
  return (
    <p className="flex flex-wrap justify-between gap-1 rounded-md bg-muted/60 px-2 py-1.5 font-mono text-[11px] tabular-nums @xl:hidden">
      <span>({pixel % width}, {Math.floor(pixel / width)})</span>
      <span>U {activity.toFixed(3)} · θ {threshold.toFixed(3)}</span>
      <strong>{pulse ? 'Firing' : 'Quiet'}</strong>
    </p>
  );
}

export default function NeuronProbe({ run, baseline, pixel, step, limit }: Props) {
  const { width } = run.input;
  const coordinate = `(${pixel % width}, ${Math.floor(pixel / width)})`;
  const start = run.traceStart;
  const trace = run.trace(limit).map((frame) => inspect(run, frame.step, pixel));
  const current = trace[step - start];
  const total = run.at(step).totals[pixel];
  const { activity, threshold, pulse } = current;
  const max = Math.max(1, ...trace.map((v) => Math.max(v.activity, v.threshold)));
  const x = (t: number) => (t / Math.max(1, trace.length - 1)) * 300;
  const y = (v: number) => 64 - (v / max) * 60;
  const path = (key: 'activity' | 'threshold') => trace.map((v, t) => `${x(t)},${y(v[key]).toFixed(2)}`).join(' ');
  const fired = trace.flatMap((v, t) => (v.pulse && t + start <= step ? [t] : []));
  const values = [
    ['Input S', current.stimulus],
    ['Feed F', current.feed],
    ['Link L', current.link],
    ['Activity U', activity],
    ['Threshold θ', threshold],
    ['Pulse Y', pulse],
  ] as const;
  const reason = step === 0 ? 'The network starts at rest.' : pulse
    ? current.feed <= threshold ? 'Linking pushed this neuron over its threshold.' : 'The feed alone cleared the threshold.'
    : 'Activity must exceed the threshold to fire.';

  return (
    <section aria-label="Neuron probe" className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Crosshair className="size-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
        <h4 className="text-sm font-semibold">Neuron <span className="font-mono text-xs">{coordinate}</span></h4>
        <span className={cn('ml-auto rounded px-1.5 py-0.5 font-mono text-xs',
          pulse ? 'bg-teal-500/10 text-teal-800 dark:text-teal-300' : 'bg-muted text-muted-foreground')}>
          {pulse ? 'U > θ · Firing' : 'U ≤ θ · Quiet'}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-x-2 gap-y-1 text-xs">
        {values.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono font-medium tabular-nums">{label === 'Pulse Y' ? value : value.toFixed(3)}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1">
        <div className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-indigo-600 dark:bg-indigo-300" /> Activity U</span>
          <span className="flex items-center gap-1"><span className="w-4 border-t-2 border-dashed border-orange-700 dark:border-orange-300" /> Threshold θ</span>
          <span className="ml-auto tabular-nums">First pulse · {total ? run.firstPulse[pixel].toLocaleString() : '—'}</span>
        </div>
        <svg className="h-16 w-full overflow-visible rounded bg-muted/50" role="img"
          aria-label={`Activity and threshold from step ${start} to ${start + trace.length - 1}. Pulses shown at steps ${fired.map((t) => t + start).join(', ') || 'none'}.`}
          viewBox="0 0 300 68" preserveAspectRatio="none">
          <line x1={x(step - start)} x2={x(step - start)} y1={0} y2={68} className="stroke-foreground/60" />
          <polyline points={path('threshold')} className="stroke-orange-700 dark:stroke-orange-300"
            fill="none" strokeWidth={1.6} strokeDasharray="4 2" vectorEffect="non-scaling-stroke" />
          <polyline points={path('activity')} className="stroke-indigo-600 dark:stroke-indigo-300"
            fill="none" strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
          {fired.map((t) => (
            <circle key={t} cx={x(t)} cy={y(trace[t].activity)} r={2.8}
              className="fill-teal-700 stroke-card dark:fill-teal-300" />
          ))}
        </svg>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        <strong className="text-foreground">{total.toLocaleString()} {total === 1 ? 'pulse' : 'pulses'} so far.</strong> {reason}
        {baseline && (
          <span className="block">At β = 0 this neuron {baseline.at(step).pulse[pixel] ? 'fires' : 'stays quiet'} at step {step.toLocaleString()}.</span>
        )}
      </p>
      <span role="status" className="sr-only">Selected neuron {coordinate}.</span>
    </section>
  );
}
