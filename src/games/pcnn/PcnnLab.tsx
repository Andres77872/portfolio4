import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Activity, Columns2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInViewport } from '@/hooks/useInViewport';
import { cn } from '@/lib/utils';
import Calculation from './Calculation';
import ImagePicker from './ImagePicker';
import ModelGuide from './ModelGuide';
import NeuronMap, { MapLegend } from './NeuronMap';
import NeuronProbe, { CompactProbe } from './NeuronProbe';
import Parameters from './Parameters';
import Timeline from './Timeline';
import { countDifferences } from './model';
import { Playback } from './playback';
import { MAPS, type OutputMap } from './render';

export default function PcnnLab({ className }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInViewport(root);
  const [player] = useState(() => new Playback());
  const { image, run, baseline, pixel, step, limit, speed, playing, target } = useSyncExternalStore(
    player.subscribe, player.snapshot,
  );
  const compare = baseline !== null;
  const busy = playing || target !== null;
  const [inputLayer, setInputLayer] = useState<'original' | 'intensity'>('original');
  const [outputLayer, setOutputLayer] = useState<OutputMap>('trails');

  useEffect(() => {
    if (!busy) return;
    if (!inView || document.hidden) {
      player.pause();
      return;
    }
    let previous = performance.now();
    let frame: number;
    const loop = (time: number) => {
      player.tick(time - previous);
      previous = time;
      const current = player.snapshot();
      if (current.playing || current.target !== null) frame = requestAnimationFrame(loop);
    };
    const hide = () => { if (document.hidden) player.pause(); };
    document.addEventListener('visibilitychange', hide);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [busy, inView, player]);

  const selectStyle = 'h-8 max-w-full rounded-md border bg-card px-1.5 text-xs font-medium';
  return (
    <div ref={root} className={cn('@container min-w-0 rounded-xl border bg-card text-card-foreground', className)}>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 @lg:px-4">
        <Activity className="size-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
        <h3 className="text-sm font-semibold">PCNN lab</h3>
        {image && (
          <span className="hidden font-mono text-[11px] text-muted-foreground @md:inline">
            {image.width} × {image.height} neurons
          </span>
        )}
        <div className="ml-auto"><ModelGuide onOpen={player.pause} /></div>
      </div>
      <div className="space-y-3 p-3 @lg:p-4">
        <ImagePicker onLoad={player.load} onPause={player.pause} />
        {image && run && (
          <>
            <div className="grid gap-3 @lg:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  {baseline ? (
                    <span className="text-xs font-semibold">No coupling · β = 0</span>
                  ) : (
                    <select aria-label="Input view" className={selectStyle} value={inputLayer}
                      onChange={(event) => setInputLayer(event.target.value as typeof inputLayer)}>
                      <option value="original">Original image</option>
                      <option value="intensity">Brightness · S</option>
                    </select>
                  )}
                  <Button type="button" size="sm" variant={compare ? 'secondary' : 'ghost'} aria-pressed={compare}
                    className="text-xs" onClick={player.toggleCompare}>
                    <Columns2 /> Compare
                  </Button>
                </div>
                <NeuronMap image={image} run={baseline ?? run} step={step} pixel={pixel}
                  layer={baseline ? outputLayer : inputLayer} onSelect={player.selectPixel} />
                <div className="min-h-4 text-[11px] text-muted-foreground">
                  {baseline ? (
                    <span>
                      {baseline.at(step).active.toLocaleString()} firing ·{' '}
                      {countDifferences(baseline.at(step), run.at(step)).toLocaleString()} pixels differ in Y
                    </span>
                  ) : (
                    <>
                      <span className="@md:hidden">{image.width} × {image.height} neurons · Tap a pixel to inspect it.</span>
                      <span className="hidden @md:inline"><MapLegend layer={inputLayer} /></span>
                    </>
                  )}
                </div>
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-semibold">{compare ? `β = ${run.settings.coupling.toFixed(2)}` : 'Activation'}</span>
                  <select aria-label="Activation map" className={selectStyle} value={outputLayer}
                    onChange={(event) => setOutputLayer(event.target.value as OutputMap)}>
                    {Object.entries(MAPS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </div>
                <NeuronMap image={image} run={run} step={step} pixel={pixel} layer={outputLayer} onSelect={player.selectPixel} />
                <div className="min-h-4 text-[11px] text-muted-foreground"><MapLegend layer={outputLayer} /></div>
                <CompactProbe run={run} pixel={pixel} step={step} />
              </div>
            </div>
            {(run.firstActiveStep === null || run.firstActiveStep > limit) && (
              <p className="text-xs text-muted-foreground">
                No neuron fired in the first {Math.min(run.computed, limit).toLocaleString()} steps. Increase threshold decay or try a brighter image.
              </p>
            )}
            <Timeline run={run} step={step} limit={limit} speed={speed} playing={playing} target={target}
              onLimit={player.changeLimit} onSpeed={player.changeSpeed} onSeek={player.seek} onToggle={player.toggle} />
            <div className="grid gap-4 border-t pt-3 @xl:grid-cols-2">
              <Parameters settings={run.settings} onPause={player.pause} onChange={player.changeSettings} />
              <NeuronProbe run={run} pixel={pixel} step={step} limit={limit} baseline={baseline} />
            </div>
            <Calculation run={run} pixel={pixel} step={step} onOpen={player.pause} />
          </>
        )}
      </div>
    </div>
  );
}
