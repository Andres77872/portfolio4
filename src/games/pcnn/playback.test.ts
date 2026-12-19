import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LabImage } from './images';
import { DEFAULTS, DEFAULT_STEPS, MAX_STEPS, TRACE_STEPS } from './model';
import { Playback } from './playback';

function image(name = 'Sample'): LabImage {
  return {
    name, alt: name, width: 3, height: 1,
    intensity: Float32Array.from([0.55, 1, 0.55]),
    rgba: { data: new Uint8ClampedArray(12) } as ImageData,
  };
}

function player() {
  const playback = new Playback();
  playback.load(image());
  playback.seek(0);
  return playback;
}

afterEach(() => vi.restoreAllMocks());

describe('PCNN playback', () => {
  it.each([['slow', 3], ['normal', 30], ['fast', 300]] as const)(
    '%s computes %i steps per second regardless of display rate',
    (speed, rate) => {
      const p = player();
      p.changeSpeed(speed);
      p.toggle();
      for (let i = 0; i < 10; i += 1) p.tick(100);
      expect(p.snapshot().step).toBe(rate);
      for (let i = 0; i < 50; i += 1) p.tick(20);
      expect(p.snapshot().step).toBe(rate * 2);
      p.pause();
      p.tick(100);
      expect(p.snapshot().step).toBe(rate * 2);
    },
  );

  it('changes speed without resetting the network and caps elapsed time after a stall', () => {
    const p = player();
    const original = p.snapshot().run;
    p.toggle();
    p.tick(100);
    p.changeSpeed('fast');
    p.tick(2000);
    expect(p.snapshot()).toMatchObject({ playing: true, step: 30, limit: DEFAULT_STEPS });
    p.changeSpeed('normal');
    p.tick(100);
    expect(p.snapshot().step).toBe(33);
    expect(p.snapshot().run).toBe(original);
  });

  it('uses a time budget at Max, stops exactly at the limit and replays without skipping to a checkpoint', () => {
    const p = player();
    let time = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => time);
    p.changeLimit(MAX_STEPS);
    p.changeSpeed('max');
    p.toggle();
    p.tick(16);
    expect(p.snapshot()).toMatchObject({ step: MAX_STEPS, playing: false });
    p.toggle();
    expect(p.snapshot().step).toBe(0);
    vi.spyOn(performance, 'now').mockImplementation(() => ++time);
    p.tick(16);
    expect(p.snapshot().step).toBeGreaterThan(0);
    expect(p.snapshot().step).toBeLessThan(100);
    p.seek(1);
    expect(p.snapshot()).toMatchObject({ step: 1, target: null, playing: false });
  });

  it('pauses an unfinished seek and discards stale work when an image is replaced', () => {
    const p = player();
    let time = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => ++time);
    p.seek(DEFAULT_STEPS);
    const partial = p.snapshot();
    expect(partial.target).toBe(DEFAULT_STEPS);
    expect(partial.step).toBeGreaterThan(TRACE_STEPS);
    p.pause();
    p.tick(16);
    expect(p.snapshot()).toMatchObject({ target: null, step: partial.step });
    p.seek(DEFAULT_STEPS);
    p.load(image('New image'));
    p.tick(16);
    expect(p.snapshot().image?.name).toBe('New image');
    // This tiny input is silent at step 6, so the preview uses its first pulse.
    expect(p.snapshot()).toMatchObject({ target: null, step: 1 });
  });

  it('keeps the same step on extension, clamps on shortening, and honours late edits on both maps', () => {
    const p = player();
    vi.spyOn(performance, 'now').mockReturnValue(0);
    p.seek(900);
    p.changeLimit(MAX_STEPS);
    expect(p.snapshot().step).toBe(900);
    p.toggleCompare();
    p.changeSettings({ ...DEFAULTS, coupling: 0, jump: 3 });
    const { run, baseline, step } = p.snapshot();
    expect(step).toBe(900);
    expect(run!.at(step)).toEqual(baseline!.at(step));
    p.changeLimit(300);
    expect(p.snapshot()).toMatchObject({ step: 300, playing: false, limit: 300 });
    expect(run!.at(300)).toEqual(baseline!.at(300));
    p.changeLimit(48);
    expect(p.snapshot().step).toBe(48);
  });

  it('samples previews during fast runs, then publishes the exact step on pause', () => {
    const p = player();
    let time = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => time);
    p.changeSpeed('fast');
    p.toggle();
    const steps: number[] = [];
    const unsubscribe = p.subscribe(() => steps.push(p.snapshot().step));
    for (let i = 0; i < 50; i += 1) {
      time += 20;
      p.tick(20);
    }
    expect(steps).toHaveLength(5);
    p.pause();
    expect(steps[steps.length - 1]).toBe(300);
    unsubscribe();
  });
});
