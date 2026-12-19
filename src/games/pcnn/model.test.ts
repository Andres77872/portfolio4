import { describe, expect, it } from 'vitest';
import {
  advanceTo, countDifferences, DEFAULTS, type Frame, inspect, MAX_STEPS, neighbourhood, previewPixel,
  simulate, TRACE_STEPS, TRAIL_STEPS,
} from './model';

function stimulus(width: number, values: number[]) {
  return { width, height: values.length / width, intensity: Float32Array.from(values) };
}

// The buffers are intentionally recycled, so retain independent values.
function snapshot(frame: Frame) {
  return {
    ...frame, pulse: [...frame.pulse], totals: [...frame.totals],
    threshold: [...frame.threshold], link: [...frame.link],
  };
}

describe('pulse-coupled network', () => {
  it('starts at rest and requires a strict crossing, including a tie', () => {
    const run = simulate(stimulus(1, [1]), { ...DEFAULTS, decay: 0 });
    expect(inspect(run, 0, 0)).toEqual({ stimulus: 1, feed: 0, link: 0, activity: 0, threshold: 1, pulse: 0 });
    expect(inspect(run, 1, 0)).toMatchObject({ feed: 1, threshold: 1, pulse: 0 });
    expect(inspect(run, 2, 0)).toMatchObject({ feed: 1.2, threshold: 1, pulse: 1 });
    expect(run.firstPulse[0]).toBe(2);
  });

  it('lets one pulse raise the next threshold, which decays until another pulse', () => {
    const run = simulate(stimulus(1, [1]), { ...DEFAULTS, decay: Math.log(2), jump: 2 });
    expect(inspect(run, 1, 0)).toMatchObject({ pulse: 1, threshold: 0.5 });
    expect(inspect(run, 2, 0)).toMatchObject({ pulse: 0, threshold: 2.25, link: 0 });
    expect(inspect(run, 3, 0)).toMatchObject({ pulse: 1, threshold: 1.125, link: 0 });
    expect(run.frames[3].covered).toBe(1);
  });

  it('reads only previous pulses, with half weight on the diagonals and no self-link', () => {
    const run = simulate(stimulus(3, [0, 0, 0, 0, 1, 0, 0, 0, 0]), DEFAULTS);
    expect(run.frames[1].active).toBe(1);
    expect(run.frames[1].link.every((value) => value === 0)).toBe(true);
    expect(run.frames[2].link).toEqual(Float32Array.from([1, 2, 1, 2, 0, 2, 1, 2, 1], (v) => v / 12));
    expect(run.frames[3].link[1]).toBeCloseTo(DEFAULTS.linkMemory / 6);
    expect(run.firstPulse.filter(Boolean)).toHaveLength(1);
  });

  it('does not wrap across row edges or link opposite sides', () => {
    const run = simulate(stimulus(3, [0, 0, 1, 0, 0, 0, 0, 0, 0]), DEFAULTS);
    expect(run.frames[2].link).toEqual(Float32Array.from([0, 2, 0, 0, 1, 2, 0, 0, 0], (v) => v / 12));
    const corner = neighbourhood(run, 2, 2);
    expect(corner.cells.map((cell) => cell.pulse)).toEqual([null, null, null, 0, 1, null, 0, 0, null]);
    expect(corner.sum).toBe(0);
    expect(neighbourhood(run, 2, 1).sum).toBe(2);
  });

  it('activates dim neighbours one step later and isolates the effect of β', () => {
    const input = stimulus(3, [0.55, 1, 0.55]);
    const linked = simulate(input, DEFAULTS);
    const alone = simulate(input, { ...DEFAULTS, coupling: 0 });
    expect([...linked.frames[1].pulse]).toEqual([0, 1, 0]);
    expect([...linked.frames[2].pulse]).toEqual([1, 0, 1]);
    expect([...alone.frames[2].pulse]).toEqual([0, 0, 0]);
    expect(linked.frames[2].covered).toBe(3);
    expect(alone.frames[2].covered).toBe(1);
    expect(countDifferences(linked.frames[2], alone.frames[2])).toBe(2);
    expect(countDifferences(linked.frames[1], alone.frames[1])).toBe(0);
    expect(previewPixel(linked, 2)).toBe(0);
    expect(previewPixel(alone, 2)).toBe(1);
  });

  it('detects different firing pixels even when the total count is the same', () => {
    const a = simulate(stimulus(2, [1, 0]), DEFAULTS);
    const b = simulate(stimulus(2, [0, 1]), DEFAULTS);
    expect(a.frames[1].active).toBe(b.frames[1].active);
    expect(countDifferences(a.frames[1], b.frames[1])).toBe(2);
  });

  it('leaves a black image silent and finite even at maximum coupling', () => {
    const input = stimulus(2, [0, 0, 0, 0]);
    const run = simulate(input, { ...DEFAULTS, coupling: 2, linkMemory: 0.8 });
    expect(run.frames).toHaveLength(TRACE_STEPS + 1);
    expect(run.frames.every((frame) => frame.active === 0 && frame.covered === 0)).toBe(true);
    expect(run.firstPulse).toEqual(new Uint16Array(4));
    expect(run.frames[TRACE_STEPS].threshold[0]).toBeGreaterThan(0);
  });

  it('keeps the probe, firing map, counts and first pulses consistent when seeking', () => {
    const input = stimulus(3, [0.01, 0.6, 0.2, 0.9, 1, 0.3]);
    const run = simulate(input, DEFAULTS);
    for (const frame of [...run.frames].reverse()) {
      let active = 0;
      let covered = 0;
      for (let i = 0; i < input.intensity.length; i += 1) {
        const value = inspect(run, frame.step, i);
        expect(value.pulse).toBe(Number(value.activity > value.threshold));
        if (frame.step > 0) {
          const prev = run.frames[frame.step - 1];
          const { sum } = neighbourhood(run, frame.step, i);
          expect(value.link).toBeCloseTo(DEFAULTS.linkMemory * prev.link[i] + sum / 12, 6);
        }
        active += value.pulse;
        if (run.firstPulse[i] > 0 && run.firstPulse[i] <= frame.step) covered += 1;
      }
      expect([frame.active, frame.covered]).toEqual([active, covered]);
    }
  });

  it('retains the exact first firing step past 255 and counts pulses over the full run', () => {
    const late = simulate(stimulus(1, [0.05]), { ...DEFAULTS, decay: 0.01 });
    advanceTo(late, null, 300);
    expect(late.firstPulse[0]).toBe(278);
    expect(late.at(277).covered).toBe(0);
    expect(late.at(278).covered).toBe(1);

    const always = simulate(stimulus(1, [1]), { ...DEFAULTS, jump: 0 });
    advanceTo(always, null, MAX_STEPS);
    expect(always.at(MAX_STEPS).totals[0]).toBe(10_000);
    expect(always.frames).toHaveLength(TRACE_STEPS + TRAIL_STEPS + 1);
    expect(always.trace(MAX_STEPS)).toHaveLength(TRACE_STEPS + 1);
    expect(() => always.at(1)).toThrow(RangeError);
  });

  it('restores exact traces and pulse totals on both sides after repeated long seeks', () => {
    const input = stimulus(3, [1, 0.6, 0.34, 0, 0.002, 0.9]);
    const run = simulate(input, DEFAULTS);
    const reference = simulate(input, { ...DEFAULTS, coupling: 0 });
    const checkpoints = [0, 6, 47, 48, 49, 51, 52, 53, 399, 400, 401, 452, 453, 7654, MAX_STEPS];
    const snapshots = checkpoints.map((step) => {
      advanceTo(run, reference, step);
      return [snapshot(run.at(step)), snapshot(reference.at(step))];
    });
    for (let i = checkpoints.length - 1; i >= 0; i -= 1) {
      const step = checkpoints[i];
      expect(advanceTo(run, reference, step)).toBe(step);
      expect([snapshot(run.at(step)), snapshot(reference.at(step))]).toEqual(snapshots[i]);
      expect(run.at(Math.max(0, step - TRAIL_STEPS)).step).toBe(Math.max(0, step - TRAIL_STEPS));
      expect(run.trace(MAX_STEPS).some((frame) => frame.step === step)).toBe(true);
      expect(run.frames.length).toBeLessThanOrEqual(TRACE_STEPS + TRAIL_STEPS + 1);
    }
    expect(run.trace(MAX_STEPS)).toHaveLength(TRACE_STEPS + 1);
    expect(advanceTo(run, reference, MAX_STEPS, { deadline: -1 })).toBeGreaterThan(9_000);
    expect(advanceTo(run, reference, MAX_STEPS)).toBe(MAX_STEPS);
    expect([snapshot(run.at(MAX_STEPS)), snapshot(reference.at(MAX_STEPS))]).toEqual(snapshots[snapshots.length - 1]);
  });

  it('resumes budgeted steps in sync when comparison starts mid-run', () => {
    const input = stimulus(2, [0.65, 1]);
    const run = simulate(input, DEFAULTS);
    const baseline = simulate(input, { ...DEFAULTS, coupling: 0 });
    advanceTo(run, null, 800);
    const original = snapshot(run.at(800));
    let reached = advanceTo(run, baseline, 800, { deadline: -1 });
    expect(reached).toBeLessThan(800);
    while (reached < 800) {
      expect(run.latest).toBe(baseline.latest);
      expect(run.at(reached).step).toBe(reached);
      const next = advanceTo(run, baseline, 800, { deadline: -1 });
      expect(next).toBeGreaterThan(reached);
      reached = next;
    }
    expect(snapshot(run.at(800))).toEqual(original);
  });
});
