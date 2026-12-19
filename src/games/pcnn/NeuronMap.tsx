import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import type { LabImage } from './images';
import { TRACE_STEPS, type Simulation } from './model';
import { MAPS, paintMap, type Layer } from './render';

interface Props {
  image: LabImage;
  run: Simulation;
  step: number;
  pixel: number;
  layer: Layer;
  onSelect: (pixel: number) => void;
}

/** Both maps point at the same neuron. The crosshair belongs to the display,
 * so inspecting a pixel never changes its input or its computed colour. */
export default function NeuronMap({ image, run, step, pixel, layer, onSelect }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = image;
  const x = pixel % width;
  const y = Math.floor(pixel / width);
  const label = layer === 'original' ? image.alt : layer === 'intensity' ? 'Input brightness' :
    `${MAPS[layer]}, β = ${run.settings.coupling}, step ${step}, ${run.at(step).active} firing`;

  // Paint before the next animation frame can recycle the numerical buffers.
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const output = layer === 'original' ? image.rgba : ctx.createImageData(width, height);
    if (layer !== 'original') paintMap(output.data, run, step, layer);
    ctx.putImageData(output, 0, 0);
  }, [width, height, image, run, step, layer]);

  function move(event: KeyboardEvent<HTMLCanvasElement>) {
    const distance = event.shiftKey ? 10 : 1;
    const clampX = (col: number) => Math.max(0, Math.min(width - 1, col));
    const clampY = (row: number) => Math.max(0, Math.min(height - 1, row));
    switch (event.key) {
      case 'ArrowLeft': onSelect(y * width + clampX(x - distance)); break;
      case 'ArrowRight': onSelect(y * width + clampX(x + distance)); break;
      case 'ArrowUp': onSelect(clampY(y - distance) * width + x); break;
      case 'ArrowDown': onSelect(clampY(y + distance) * width + x); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div className="flex aspect-[3/2] items-center justify-center overflow-hidden rounded-md bg-[#090b19] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-card">
      <div className="relative" style={{ width: `${Math.min(100, (width / height) * (200 / 3))}%`, aspectRatio: width / height }}>
        <canvas
          ref={ref}
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={`${label}. Arrow keys move the probe. Shift moves ten pixels.`}
          onKeyDown={move}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const col = Math.max(0, Math.min(width - 1, Math.floor(((event.clientX - rect.left) / rect.width) * width)));
            const row = Math.max(0, Math.min(height - 1, Math.floor(((event.clientY - rect.top) / rect.height) * height)));
            onSelect(row * width + col);
          }}
          className={cn('absolute inset-0 size-full cursor-crosshair outline-none', layer !== 'original' && '[image-rendering:pixelated]')}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-white ring-1 ring-black/80 shadow-[inset_0_0_0_1px_#000b]"
          style={{ left: `${((x + 0.5) / width) * 100}%`, top: `${((y + 0.5) / height) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function MapLegend({ layer }: { layer: Layer }) {
  if (layer === 'trails') {
    return (
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-[#6dffed] ring-1 ring-black/30" /> Firing now
        <span className="ml-2 h-2.5 w-7 rounded-sm bg-linear-to-r from-[#858fff] to-[#211f4a]" /> Last 4 steps
      </span>
    );
  }
  if (layer === 'binary') return <>White fires · Black rests</>;
  if (layer === 'original') return <>Select a pixel or use the arrow keys.</>;
  if (layer === 'intensity') return <>Black 0 · White 1</>;
  const first = layer === 'first';
  return (
    <span className="flex items-center gap-2">
      {first ? `Late · ${TRACE_STEPS}+` : '0'}
      <span className="h-2 w-20 rounded-sm bg-[linear-gradient(90deg,#090b19,#463498,#2e7dd1,#35dec8,#fff18f)]" />
      {first ? '1 · Early' : layer === 'link' ? '1+' : '2+'}
    </span>
  );
}
