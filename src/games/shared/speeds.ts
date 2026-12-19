import type { SegmentedOption } from './SegmentedControl';

export const SPEEDS = { slow: 3, normal: 30, fast: 300, max: Number.POSITIVE_INFINITY };
export type SpeedId = keyof typeof SPEEDS;

export function speedOptions(unit: 'samples' | 'steps'): SegmentedOption<SpeedId>[] {
  return (Object.keys(SPEEDS) as SpeedId[]).map((value) => ({
    value,
    label: value === 'max' ? 'Max' : `${SPEEDS[value]}/s`,
    title: value === 'max' ? 'As fast as your device allows' : `${SPEEDS[value]} ${unit} per second`,
  }));
}
