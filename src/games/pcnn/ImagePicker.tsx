import { useEffect, useRef, useState } from 'react';
import { Check, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IMAGE_TYPES, MAX_FILE_MB, readImage, SAMPLES, type LabImage, type Source } from './images';

interface Props {
  onLoad: (image: LabImage) => void;
  onPause: () => void;
}

export default function ImagePicker({ onLoad, onPause }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<Source | null>(null);
  const [pending, setPending] = useState<Source | null>(SAMPLES[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pending) return;
    let stale = false;
    readImage(pending).then((image) => {
      if (stale) return;
      setActive(pending);
      setPending(null);
      onLoad(image);
    }, (reason: Error) => {
      if (stale) return;
      setError(reason.message);
      setPending(null);
    });
    return () => { stale = true; };
  }, [pending, onLoad]);

  function select(source: Source) {
    onPause();
    setError('');
    setPending(source === active ? null : source);
  }

  return (
    <div className="space-y-1.5">
      <div role="group" aria-label="Input image" className="grid grid-cols-4 gap-2">
        {SAMPLES.map((sample) => {
          const selected = active === sample;
          return (
            <button key={sample.name} type="button" aria-pressed={selected} onClick={() => select(sample)}
              className={cn('relative flex min-w-0 items-center gap-2 overflow-hidden rounded-md border p-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @max-xl:flex-col @max-xl:gap-1',
                selected ? 'border-indigo-500 bg-primary/10' : 'bg-muted/30 hover:bg-muted')}>
              <img src={sample.url} alt="" className="h-8 w-11 min-w-0 rounded object-cover @max-xl:w-full" />
              {sample.name}
              {selected && <Check aria-hidden="true" className="absolute top-1.5 right-1.5 size-4 shrink-0 rounded-full bg-indigo-600 p-0.5 text-white @xl:static @xl:ml-auto @xl:mr-1" />}
            </button>
          );
        })}
        <button type="button" onClick={() => { onPause(); input.current?.click(); }}
          className={cn('flex items-center justify-center gap-2 rounded-md border border-dashed border-muted-foreground/70 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @max-xl:flex-col',
            active instanceof File && 'border-indigo-500 bg-primary/10')}>
          <Upload aria-hidden="true" className="size-4" /> Upload
        </button>
        <input ref={input} type="file" className="hidden" aria-label="Upload image" accept={IMAGE_TYPES.join(',')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) select(file);
          }} />
      </div>
      <div role="status" className="flex flex-wrap justify-between gap-x-2 text-[11px] text-muted-foreground">
        <span className="min-w-0 truncate">{pending ? 'Reading image…' : active instanceof File ? active.name : 'Images stay in your browser.'}</span>
        <span>PNG, JPEG or WebP · {MAX_FILE_MB} MB max</span>
      </div>
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}
