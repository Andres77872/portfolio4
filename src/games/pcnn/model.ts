/** One time step per frame, with frame zero reserved for the initial conditions.
 * See https://www.mdpi.com/2079-9292/11/20/3264 §2.1, equations 1–5.
 */
export const STEP_LIMITS = [48, 300, 1_000, 3_000, 10_000] as const;
export const DEFAULT_STEPS = 1_000;
export const MAX_STEPS = Math.max(...STEP_LIMITS);
export const TRACE_STEPS = 48;
export const TRAIL_STEPS = 4;
const WINDOW_SIZE = TRACE_STEPS + TRAIL_STEPS + 1;
const CHECKPOINT_INTERVAL = 400;
export const FEED_MEMORY = 0.2;

export interface Settings {
  coupling: number;
  linkMemory: number;
  decay: number;
  jump: number;
}

export const DEFAULTS: Settings = { coupling: 0.9, linkMemory: 0.35, decay: 0.16, jump: 1.8 };

export interface Stimulus {
  width: number;
  height: number;
  intensity: Float32Array;
}

export interface Frame {
  step: number;
  feedScale: number;
  link: Float32Array;
  threshold: Float32Array;
  pulse: Uint8Array;
  /** Cumulative pulses for every neuron, including steps outside the trace. */
  totals: Uint16Array;
  active: number;
  covered: number;
}

function blankFrame(step: number, size: number): Frame {
  return {
    step,
    feedScale: 0,
    link: new Float32Array(size),
    threshold: new Float32Array(size),
    pulse: new Uint8Array(size),
    totals: new Uint16Array(size),
    active: 0,
    covered: 0,
  };
}

export function activity(feed: number, coupling: number, link: number): number {
  return feed * (1 + coupling * link);
}

function copyFrame(source: Frame): Frame {
  return {
    ...source,
    link: source.link.slice(),
    threshold: source.threshold.slice(),
    pulse: source.pulse.slice(),
    totals: source.totals.slice(),
  };
}

/**
 * Recycle full maps after the visible trace and its four lead-in pulses.
 * Sparse checkpoints let us seek without retaining the entire run.
 */
export class Simulation {
  readonly input: Stimulus;
  readonly settings: Settings;
  readonly frames: Frame[];
  readonly firstPulse: Uint16Array;
  firstActiveStep: number | null = null;
  computed = 0;
  private readonly retention: number;
  private readonly checkpoints: Frame[];
  private readonly spare: Frame[] = [];

  constructor(input: Stimulus, settings: Settings) {
    this.input = input;
    this.settings = settings;
    this.retention = Math.exp(-settings.decay);
    this.firstPulse = new Uint16Array(input.intensity.length);
    const initial = blankFrame(0, input.intensity.length);
    initial.threshold.fill(1);
    this.frames = [initial];
    this.checkpoints = [copyFrame(initial)];
  }

  get latest() {
    return this.frames[this.frames.length - 1].step;
  }

  get traceStart() {
    const first = this.frames[0].step;
    return Math.max(first > 0 ? first + TRAIL_STEPS : 0, this.latest - TRACE_STEPS);
  }

  at(step: number): Frame {
    const frame = this.frames[step - this.frames[0].step];
    if (!frame) throw new RangeError('Step outside the current PCNN window');
    return frame;
  }

  trace(limit: number) {
    const start = this.traceStart;
    return this.frames.filter((frame) => frame.step >= start && frame.step <= limit);
  }

  restore(step: number) {
    const snapshot = this.checkpoints[step / CHECKPOINT_INTERVAL];
    this.spare.push(...this.frames);
    const frame = this.spare.pop()!;
    frame.step = snapshot.step;
    frame.feedScale = snapshot.feedScale;
    frame.active = snapshot.active;
    frame.covered = snapshot.covered;
    frame.link.set(snapshot.link);
    frame.threshold.set(snapshot.threshold);
    frame.pulse.set(snapshot.pulse);
    frame.totals.set(snapshot.totals);
    this.frames.length = 0;
    this.frames.push(frame);
  }

  advance() {
    const { input, settings, retention, firstPulse, frames } = this;
    const { intensity, width, height } = input;
    const { coupling, linkMemory, jump } = settings;
    const prev = frames[frames.length - 1];
    const step = prev.step + 1;
    const frame = frames.length === WINDOW_SIZE ? frames.shift()! : this.spare.pop() ?? blankFrame(step, intensity.length);
    frame.step = step;
    // V_F = 0 isolates the neighbour effect in β. F[n] = S + 0.2 F[n-1],
    // so all pixels share a single multiplier for the static stimulus S.
    frame.feedScale = 1 + FEED_MEMORY * prev.feedScale;
    frame.active = 0;
    frame.covered = prev.covered;
    const y = prev.pulse;
    for (let row = 0; row < height; row += 1) {
      const above = row > 0;
      const below = row + 1 < height;
      for (let col = 0; col < width; col += 1) {
        const i = row * width + col;
        // Synchronous 3×3 convolution, zero outside the image. An edge
        // neighbour contributes twice as much as a diagonal, never the centre.
        let sum = 0;
        if (above) sum += 2 * y[i - width];
        if (below) sum += 2 * y[i + width];
        if (col > 0) {
          sum += 2 * y[i - 1];
          if (above) sum += y[i - width - 1];
          if (below) sum += y[i + width - 1];
        }
        if (col + 1 < width) {
          sum += 2 * y[i + 1];
          if (above) sum += y[i - width + 1];
          if (below) sum += y[i + width + 1];
        }
        frame.link[i] = linkMemory * prev.link[i] + sum / 12;
        frame.threshold[i] = retention * prev.threshold[i] + jump * y[i];
        const u = activity(intensity[i] * frame.feedScale, coupling, frame.link[i]);
        const fires = u > frame.threshold[i];
        frame.pulse[i] = fires ? 1 : 0;
        frame.totals[i] = prev.totals[i] + frame.pulse[i];
        if (fires) {
          frame.active += 1;
          if (prev.totals[i] === 0) {
            firstPulse[i] = step;
            frame.covered += 1;
          }
        }
      }
    }
    frames.push(frame);
    if (frame.active && this.firstActiveStep === null) this.firstActiveStep = step;
    if (step > this.computed) {
      this.computed = step;
      if (step % CHECKPOINT_INTERVAL === 0) this.checkpoints.push(copyFrame(frame));
    }
  }
}

/** Move both maps in lockstep. A long seek can resume on the next animation
 * frame when its time budget runs out. Restore early enough to rebuild trails. */
export function advanceTo(
  run: Simulation,
  baseline: Simulation | null,
  target: number,
  { deadline = Infinity, seeking = true } = {},
): number {
  if (!Number.isInteger(target) || target < 0 || target > MAX_STEPS) throw new RangeError('Invalid PCNN step');
  const available = Math.min(run.computed, baseline?.computed ?? Infinity);
  const checkpoint = Math.floor(Math.max(0, Math.min(available, target - WINDOW_SIZE + 1)) / CHECKPOINT_INTERVAL)
    * CHECKPOINT_INTERVAL;
  const returnToPreview = seeking && target <= TRACE_STEPS && run.latest > TRACE_STEPS;
  if (returnToPreview || target < run.traceStart || (seeking && checkpoint > run.latest) || (baseline && baseline.latest !== run.latest)) {
    run.restore(checkpoint);
    baseline?.restore(checkpoint);
  }

  // Reset and replay present the same initial window as a newly loaded image.
  const end = returnToPreview ? TRACE_STEPS : target;
  while (run.latest < end) {
    run.advance();
    baseline?.advance();
    if (!returnToPreview && deadline !== Infinity && run.frames.length > TRAIL_STEPS && performance.now() >= deadline) break;
  }
  return Math.min(target, run.latest);
}

/** Prepare a short preview immediately. Longer runs advance in time-boxed slices. */
export function simulate(input: Stimulus, settings: Settings): Simulation {
  const run = new Simulation(input, settings);
  advanceTo(run, null, TRACE_STEPS);
  return run;
}

export function inspect(run: Simulation, step: number, pixel: number) {
  const { input, settings } = run;
  const frame = run.at(step);
  const stimulus = input.intensity[pixel];
  const feed = stimulus * frame.feedScale;
  const link = frame.link[pixel];
  return {
    stimulus,
    feed,
    link,
    activity: activity(feed, settings.coupling, link),
    threshold: frame.threshold[pixel],
    pulse: frame.pulse[pixel],
  };
}

/** A net difference in the firing counts would hide pixels that swap states. */
export function countDifferences(a: Frame, b: Frame): number {
  let changed = 0;
  for (let i = 0; i < a.pulse.length; i += 1) {
    if (a.pulse[i] !== b.pulse[i]) changed += 1;
  }
  return changed;
}

/** Previous binary outputs in reading order, including the centre. A missing
 * neighbour is distinct from a silent one in the diagram but contributes zero. */
export function neighbourhood(run: Simulation, step: number, pixel: number) {
  const { width, height } = run.input;
  const prev = step > 0 ? run.at(step - 1) : null;
  const cells = [1, 2, 1, 2, 0, 2, 1, 2, 1].map((weight, i) => {
    const x = pixel % width + i % 3 - 1;
    const y = Math.floor(pixel / width) + Math.floor(i / 3) - 1;
    const inside = x >= 0 && x < width && y >= 0 && y < height;
    const pulse = inside && prev ? prev.pulse[y * width + x] : null;
    return { weight, pulse };
  });
  const sum = cells.reduce((total, cell) => total + cell.weight * (cell.pulse ?? 0), 0);
  return { cells, sum };
}

/** Prefer a nearby neuron that crossed the threshold with help from a
 * neighbour in the last step. Fall back to the centre on a silent frame. */
export function previewPixel(run: Simulation, step: number): number {
  const { width, height } = run.input;
  const frame = run.at(step);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  let best = cy * width + cx;
  let bestRank = -1;
  let distance = Infinity;
  for (let i = 0; i < frame.pulse.length; i += 1) {
    if (!frame.pulse[i]) continue;
    const feed = run.input.intensity[i] * frame.feedScale;
    // The smallest fresh contribution is 1/12. Allow for Float32 rounding.
    const fresh = frame.link[i] - run.settings.linkMemory * run.at(step - 1).link[i] > 0.01;
    const rank = (feed <= frame.threshold[i] ? 2 : 0) + Number(fresh);
    const d = (i % width - cx) ** 2 + (Math.floor(i / width) - cy) ** 2;
    if (rank > bestRank || (rank === bestRank && d < distance)) {
      best = i;
      bestRank = rank;
      distance = d;
    }
  }
  return best;
}
