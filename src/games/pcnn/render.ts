import { activity, TRACE_STEPS, type Simulation } from './model';

export const MAPS = {
  trails: 'Pulse trails',
  binary: 'Binary pulses · Y',
  first: 'First pulse',
  activity: 'Activity · U',
  threshold: 'Threshold · θ',
  link: 'Linking · L',
};

export type OutputMap = keyof typeof MAPS;
export type Layer = OutputMap | 'original' | 'intensity';

// Trails are a display aid only. The network always receives binary pulses.
const TRAIL = [
  [109, 255, 237],
  [133, 143, 255],
  [89, 72, 202],
  [55, 48, 124],
  [33, 31, 74],
];
const DARK = [9, 11, 25];
const STOPS = [DARK, [70, 52, 152], [46, 125, 209], [53, 222, 200], [255, 241, 143]];

const HEAT = Array.from({ length: 256 }, (_, i) => {
  const pos = (i / 255) * (STOPS.length - 1);
  const low = Math.min(Math.floor(pos), STOPS.length - 2);
  return STOPS[low].map((v, c) => Math.round(v + (STOPS[low + 1][c] - v) * (pos - low)));
});

/** Fixed scales keep two frames or runs comparable, even if their maxima differ. */
export function paintMap(data: Uint8ClampedArray, run: Simulation, step: number, layer: Exclude<Layer, 'original'>) {
  const { firstPulse, input, settings } = run;
  const frame = run.at(step);
  const trail = layer === 'trails' ? TRAIL.slice(0, step + 1).map((_, age) => run.at(step - age).pulse) : [];
  for (let i = 0; i < input.intensity.length; i += 1) {
    const offset = i * 4;
    data[offset + 3] = 255;
    if (layer === 'binary' || layer === 'intensity') {
      const value = layer === 'binary' ? frame.pulse[i] : input.intensity[i];
      data[offset] = data[offset + 1] = data[offset + 2] = value * 255;
      continue;
    }
    let color = DARK;
    if (layer === 'trails') {
      for (let age = 0; age < trail.length; age += 1) {
        if (trail[age][i]) {
          color = TRAIL[age];
          break;
        }
      }
    } else if (layer === 'first') {
      const first = firstPulse[i];
      if (first && first <= step) {
        // Keep the early colours comparable even on very long runs.
        const fraction = Math.min(1, (first - 1) / (TRACE_STEPS - 1));
        color = HEAT[Math.round(255 - 215 * Math.sqrt(fraction))];
      }
    } else {
      const value = layer === 'link' ? frame.link[i] : layer === 'threshold' ? frame.threshold[i] / 2
        : activity(input.intensity[i] * frame.feedScale, settings.coupling, frame.link[i]) / 2;
      color = HEAT[Math.min(255, Math.round(255 * value))];
    }
    data[offset] = color[0];
    data[offset + 1] = color[1];
    data[offset + 2] = color[2];
  }
}
