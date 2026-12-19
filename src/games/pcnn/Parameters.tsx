import { SlidersHorizontal } from 'lucide-react';
import { useSliderPreview } from '../shared/useSliderPreview';
import { DEFAULTS, type Settings } from './model';

const PRESETS = [
  {
    name: 'Coupled pulses',
    settings: DEFAULTS,
    hint: 'Try Compare to see which pixels fire earlier when neighbours help.',
  },
  {
    name: 'Independent pixels',
    settings: { ...DEFAULTS, coupling: 0 },
    hint: 'With β at zero, the link cannot raise activity. Watch the brightest pixels fire first.',
  },
  {
    name: 'Long memory',
    settings: { ...DEFAULTS, linkMemory: 0.8 },
    hint: 'Each link retains 80% of its previous value. Look for repeated pulses in the same region.',
  },
  {
    name: 'Slow recovery',
    settings: { ...DEFAULTS, decay: 0.06 },
    hint: 'The threshold falls slowly after a pulse. Count the gaps between spikes at one pixel.',
  },
];

const CONTROLS = [
  { key: 'coupling', label: 'Coupling β', min: 0, max: 2, step: 0.05 },
  { key: 'linkMemory', label: 'Link memory', min: 0, max: 0.8, step: 0.05 },
  { key: 'decay', label: 'Threshold decay α', min: 0.04, max: 0.32, step: 0.01 },
  { key: 'jump', label: 'Threshold jump V', min: 0.5, max: 4, step: 0.1 },
] as const;

interface Props {
  settings: Settings;
  onChange: (settings: Settings) => void;
  onPause: () => void;
}

export default function Parameters({ settings, onChange, onPause }: Props) {
  const slider = useSliderPreview(settings, onChange, onPause);
  const preset = PRESETS.find((p) => CONTROLS.every(({ key }) => settings[key] === p.settings[key]));
  return (
    <section aria-label="Network parameters" className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="size-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
        <h4 className="text-sm font-semibold">Experiment</h4>
        <select
          className="ml-auto h-8 max-w-full rounded-md border bg-card px-1.5 text-xs"
          aria-label="Experiment preset"
          value={preset?.name ?? ''}
          onChange={(event) => onChange(PRESETS.find((p) => p.name === event.target.value)!.settings)}
        >
          {!preset && <option disabled value="">Custom</option>}
          {PRESETS.map(({ name }) => <option key={name}>{name}</option>)}
        </select>
      </div>
      <p className="min-h-9 text-xs leading-relaxed text-muted-foreground">
        {preset?.hint ?? 'Edits replay the same step from the start. Choose Coupled pulses to restore defaults.'}
      </p>
      <div className="space-y-0.5">
        {CONTROLS.map(({ key, label, ...limits }) => (
          <label key={key} className="grid grid-cols-[1fr_minmax(56px,1fr)_max-content] items-center gap-2 text-xs">
            <span>{label}</span>
            <input type="range" {...limits} {...slider.events} aria-label={label} value={slider.value[key]}
              className="h-8 min-w-0 cursor-pointer accent-indigo-600 dark:accent-indigo-400"
              onChange={(event) => slider.change({ ...settings, [key]: event.target.valueAsNumber })} />
            <span className="text-right font-mono tabular-nums">{slider.value[key].toFixed(2)}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
