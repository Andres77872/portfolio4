import { SPEEDS, type SpeedId } from '../shared/speeds';
import type { LabImage } from './images';
import { advanceTo, DEFAULT_STEPS, DEFAULTS, previewPixel, simulate, type Settings, type Simulation } from './model';

const PREVIEW_STEP = 6;
// Leave room in each animation frame for painting, input and React.
const BUDGET_MS = 8;
const MAX_BUDGET_MS = 12;
// A uniform input can switch the entire binary map between black and white.
// Sample fast runs at five previews/s, always showing the exact step on pause.
const PREVIEW_INTERVAL_MS = 200;

interface View {
  image: LabImage | null;
  run: Simulation | null;
  baseline: Simulation | null;
  pixel: number;
  step: number;
  limit: number;
  speed: SpeedId;
  playing: boolean;
  /** A seek may take several frames. The readouts always show the actual step. */
  target: number | null;
}

/** Publish one consistent view of both rolling frame buffers per update. */
export class Playback {
  private view: View = {
    image: null, run: null, baseline: null, pixel: 0, step: 0,
    limit: DEFAULT_STEPS, speed: 'slow', playing: false, target: null,
  };
  private allowance = 0;
  private nextPreview = 0;
  private readonly listeners = new Set<() => void>();

  snapshot = () => this.view;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(update: Partial<View>, automatic = false) {
    this.view = { ...this.view, ...update };
    const { target, speed, playing } = this.view;
    if (automatic && (target !== null || (playing && speed !== 'slow'))) {
      const time = performance.now();
      if (time < this.nextPreview) return;
      this.nextPreview = time + PREVIEW_INTERVAL_MS;
    } else {
      this.nextPreview = 0;
    }
    for (const listener of this.listeners) listener();
  }

  load = (image: LabImage) => {
    const settings = this.view.run?.settings ?? DEFAULTS;
    const run = simulate(image, settings);
    const baseline = this.view.baseline ? simulate(image, { ...settings, coupling: 0 }) : null;
    const step = run.at(PREVIEW_STEP).active ? PREVIEW_STEP : run.frames.find((frame) => frame.active)?.step ?? 0;
    this.publish({ image, run, baseline, step, pixel: previewPixel(run, step), playing: false, target: null });
  };

  selectPixel = (pixel: number) => this.publish({ pixel });

  changeSpeed = (speed: SpeedId) => {
    this.allowance = 0;
    this.publish({ speed });
  };

  pause = () => {
    if (this.view.playing || this.view.target !== null) this.publish({ playing: false, target: null });
  };

  toggle = () => {
    const { playing, target, step, limit } = this.view;
    if (playing || target !== null) return this.pause();
    if (step === limit) this.seek(0);
    this.allowance = 0;
    this.publish({ playing: true });
  };

  changeSettings = (settings: Settings) => {
    const { image, baseline, step, target } = this.view;
    if (!image) return;
    this.move(target ?? step, {
      run: simulate(image, settings),
      baseline: baseline ? simulate(image, { ...settings, coupling: 0 }) : null,
    });
  };

  toggleCompare = () => {
    const { image, run, baseline, step, target } = this.view;
    if (!image || !run) return;
    this.move(target ?? step, { baseline: baseline ? null : simulate(image, { ...run.settings, coupling: 0 }) });
  };

  changeLimit = (limit: number) => {
    this.move(Math.min(limit, this.view.target ?? this.view.step), { limit });
  };

  seek = (target: number) => this.move(target, {});

  private move(target: number, update: Partial<View>, automatic = false) {
    const { run, baseline } = { ...this.view, ...update };
    if (!run) return;
    const step = advanceTo(run, baseline, target, { deadline: performance.now() + BUDGET_MS });
    this.publish({ ...update, step, playing: false, target: step === target ? null : target }, automatic);
  }

  /** Called by requestAnimationFrame. Compute every intermediate state even
   * when the selected speed exceeds the screen's refresh rate. */
  tick(elapsedMs: number) {
    const { run, baseline, step, speed, limit, playing, target } = this.view;
    if (!run) return;
    if (target !== null) return this.move(target, {}, true);
    if (!playing) return;
    const rate = SPEEDS[speed];
    const unlimited = speed === 'max';
    let goal = limit;
    if (!unlimited) {
      this.allowance += Math.min(100, Math.max(0, elapsedMs)) * rate;
      const due = Math.floor(this.allowance / 1000);
      if (due === 0) return;
      this.allowance -= due * 1000;
      goal = Math.min(step + due, limit);
    }
    const deadline = performance.now() + (unlimited ? MAX_BUDGET_MS : BUDGET_MS);
    const next = advanceTo(run, baseline, goal, { deadline, seeking: false });
    this.publish({ step: next, playing: next < limit }, true);
  }
}
