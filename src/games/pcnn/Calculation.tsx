import { useId } from 'react';
import { ChevronDown, Sigma } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FEED_MEMORY, inspect, neighbourhood, type Simulation } from './model';

interface Props {
  run: Simulation;
  pixel: number;
  step: number;
  onOpen: () => void;
}

const fmt = (value: number) => value.toFixed(3);

function Breakdown({ run, pixel, step }: Omit<Props, 'onOpen'>) {
  const caption = useId();
  const { coupling, linkMemory, decay, jump } = run.settings;
  const { cells, sum } = neighbourhood(run, step, pixel);
  const prev = inspect(run, step - 1, pixel);
  const now = inspect(run, step, pixel);
  const sign = now.pulse ? '>' : '≤';
  const decision = fmt(now.activity) === fmt(now.threshold)
    ? `U ${sign} θ at full precision`
    : `${fmt(now.activity)} ${sign} ${fmt(now.threshold)}`;
  const rows = [
    ['Feed F', `${fmt(now.stimulus)} + ${FEED_MEMORY} × ${fmt(prev.feed)}`, fmt(now.feed)],
    ['Link L', `${linkMemory} × ${fmt(prev.link)} + ${sum}/12`, fmt(now.link)],
    ['Activity U', `${fmt(now.feed)} × (1 + ${coupling} × ${fmt(now.link)})`, fmt(now.activity)],
    ['Threshold θ', `exp(−${decay}) × ${fmt(prev.threshold)} + ${jump} × ${prev.pulse}`, fmt(now.threshold)],
    ['Pulse Y', decision, String(now.pulse)],
  ];

  return (
    <div className="grid gap-4 py-3 text-xs @xl:grid-cols-[160px_minmax(0,1fr)]">
      <figure className="text-center" aria-labelledby={caption}>
        <figcaption id={caption} className="mb-2 font-medium">Pulses at step {step - 1}</figcaption>
        <div className="mx-auto grid w-32 grid-cols-3 gap-1" aria-label="Previous pulse neighbourhood" role="img"
          aria-description={cells.map(({ pulse }) => pulse ?? 'outside').join(', ')}>
          {cells.map(({ pulse, weight }, i) => (
            <span key={i} className={cn('flex h-9 items-center justify-center rounded border font-mono',
              pulse ? 'border-teal-700 bg-teal-100 text-teal-950 dark:bg-teal-900 dark:text-teal-100' : 'bg-muted',
              !weight && 'ring-2 ring-indigo-500')}>
              {pulse === null ? '–' : weight ? `${pulse}×${weight}` : pulse}
            </span>
          ))}
        </div>
        <p className="mt-2 text-muted-foreground">Weighted input <strong className="font-mono text-foreground">{sum}/12</strong></p>
      </figure>
      <div>
        <dl className="space-y-1">
          {rows.map(([label, formula, result]) => (
            <div key={label} className="grid gap-0.5 @xl:grid-cols-[5rem_1fr]">
              <dt className="font-medium">{label}</dt>
              <dd className="font-mono leading-relaxed text-muted-foreground">
                {formula} <strong className="text-foreground">{label === 'Pulse Y' ? '→' : '≈'} {result}</strong>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          Each cell shows its previous pulse × weight. The centre only feeds back into its own threshold.
          Values are rounded after the firing decision.
        </p>
      </div>
    </div>
  );
}

export default function Calculation({ run, pixel, step, onOpen }: Props) {
  const { width } = run.input;
  return (
    <details className="group border-t" onToggle={(event) => { if (event.currentTarget.open) onOpen(); }}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 pt-3 text-xs font-medium [&::-webkit-details-marker]:hidden">
        <Sigma aria-hidden="true" className="size-4 text-indigo-600 dark:text-indigo-300" />
        Trace the calculation
        <span className="font-mono text-[11px] text-muted-foreground">
          ({pixel % width}, {Math.floor(pixel / width)}) · Step {step}
        </span>
        <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180" />
      </summary>
      {step === 0 ? (
        <p className="pt-3 text-xs text-muted-foreground">Initial state. All thresholds start at 1. Advance one step to see the calculation.</p>
      ) : (
        <Breakdown run={run} pixel={pixel} step={step} />
      )}
    </details>
  );
}
