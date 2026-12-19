import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import SegmentedControl from '../shared/SegmentedControl';
import { useSliderPreview } from '../shared/useSliderPreview';
import DigitCanvas from './DigitCanvas';
import { LinearModel } from './model';
import { distort, evaluate, type Distortion } from './stress';
import type { Trainer } from './trainer';

const MODES = [
  { value: 'shift', label: 'Shift', initial: 3, max: 10, slider: 'Shift right', unit: ' px',
    hint: 'Moving a stroke changes which weights it touches. Pixels beyond the right edge are lost.' },
  { value: 'noise', label: 'Noise', initial: 10, max: 50, slider: 'Pixel inversion probability', unit: '%',
    hint: 'Random pixels switch brightness. The pattern repeats at the same setting so you can compare runs.' },
  { value: 'occlude', label: 'Occlude', initial: 6, max: 20, slider: 'Width of hidden strip', unit: ' px',
    hint: 'A black strip hides the middle of each digit. Which digits can the model still recognise?' },
] as const;

function Comparison({ trainer }: { trainer: Trainer }) {
  const { dataset } = trainer;
  const { test, pixels } = dataset;
  // Freeze the exact current weights. The most recent evaluation checkpoint
  // may be hundreds of training samples behind this model.
  const [model] = useState(() => {
    const snapshot = new LinearModel(pixels);
    snapshot.copyFrom(trainer.model);
    return snapshot;
  });
  const [mode, setMode] = useState<Distortion>('shift');
  const [amount, setAmount] = useState<number>(MODES[0].initial);
  const slider = useSliderPreview(amount, setAmount);
  const control = MODES.find((item) => item.value === mode)!;
  const original = useMemo(() => evaluate(model, test.images, test.labels), [model, test]);
  const edited = useMemo(() => {
    const images = distort(dataset, mode, amount);
    const result = evaluate(model, images, test.labels);
    const changed: number[] = [];
    result.predictions.forEach((guess, i) => {
      if (guess !== original.predictions[i]) changed.push(i);
    });
    return { ...result, images, changed };
  }, [dataset, mode, amount, model, original, test]);
  const [index, setIndex] = useState(() => edited.changed[0] ?? 0);
  const label = test.labels[index];

  return (
    <>
      <SegmentedControl label="Distortion" options={MODES} value={mode} className="[&>button]:h-8 [&>button]:flex-1 [&>button]:text-xs"
        onChange={(id) => {
          setMode(id);
          setAmount(MODES.find((item) => item.value === id)!.initial);
        }} />
      <label className="grid grid-cols-[1fr_auto] items-center gap-x-2 text-sm">
        {control.slider}
        <span className="font-mono text-xs">{slider.value}{control.unit}</span>
        <input type="range" min={0} max={control.max} {...slider.events} value={slider.value} aria-label={control.slider}
          aria-valuetext={`${slider.value}${control.unit}`} onChange={(event) => slider.change(event.target.valueAsNumber)}
          className="col-span-2 h-7 w-full cursor-pointer accent-indigo-600 dark:accent-indigo-400" />
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">{control.hint}</p>
      <div className="grid grid-cols-2 gap-3">
        {[
          { name: 'Original', images: test.images, result: original },
          { name: 'Modified', images: edited.images, result: edited },
        ].map(({ name, images, result }) => (
          <figure key={name} className="flex min-w-0 flex-col items-center gap-2 rounded-lg border bg-muted/30 p-2">
            <h4 className="text-sm font-medium">{name}</h4>
            <span className="text-center text-xs tabular-nums text-muted-foreground">
              <strong className="text-foreground">{(result.accuracy * 100).toFixed(1)}%</strong> accuracy
            </span>
            <DigitCanvas source={images} offset={index * pixels} label={`${name} test digit ${label}`} className="aspect-square w-full max-w-28" />
            <figcaption className="text-center text-xs">
              Guess <strong>{result.predictions[index]}</strong> · {result.predictions[index] === label ? 'Right' : 'Wrong'}
            </figcaption>
          </figure>
        ))}
      </div>
      <p role="status" className="text-center text-xs text-muted-foreground">
        {edited.changed.length.toLocaleString()} of {test.count.toLocaleString()} predictions changed.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" size="icon-sm" variant="outline" aria-label="Previous test digit"
          onClick={() => setIndex((index + test.count - 1) % test.count)}><ArrowLeft /></Button>
        <span className="text-xs tabular-nums">#{index + 1} · Label <strong>{label}</strong></span>
        <Button type="button" size="icon-sm" variant="outline" aria-label="Next test digit"
          onClick={() => setIndex((index + 1) % test.count)}><ArrowRight /></Button>
        <Button type="button" size="sm" variant="secondary" disabled={edited.changed.length === 0}
          onClick={() => setIndex(edited.changed.find((i) => i > index) ?? edited.changed[0])}>
          Next changed guess
        </Button>
      </div>
    </>
  );
}

export default function StressTest({ trainer, onOpen }: { trainer: Trainer; onOpen: () => void }) {
  return (
    <Dialog onOpenChange={(open) => { if (open) onOpen(); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="xs" className="h-7">
          <FlaskConical className="@max-xs:hidden" /> Stress test
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] gap-3 overflow-y-auto bg-card p-4 sm:p-5">
        <DialogTitle className="pr-6">Stress test on MNIST</DialogTitle>
        <DialogDescription>
          Compare the same {trainer.dataset.test.count.toLocaleString()} test digits before and after a change.
          The {trainer.rule} weights stay fixed at {trainer.seen.toLocaleString()} training samples.
          {trainer.seen === 0 && ' Train first to see predictions other than 0.'}
        </DialogDescription>
        <Comparison trainer={trainer} />
      </DialogContent>
    </Dialog>
  );
}
