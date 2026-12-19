import { describe, expect, it } from 'vitest';
import { DEFAULTS, simulate } from './model';
import { MAPS, paintMap, type OutputMap } from './render';

const run = simulate({ width: 2, height: 1, intensity: new Float32Array([1, 0.55]) }, DEFAULTS);

function paint(layer: OutputMap | 'intensity', step: number) {
  const data = new Uint8ClampedArray(8);
  paintMap(data, run, step, layer);
  return [...data];
}

describe('PCNN maps', () => {
  it('shows binary pulses without blending in trails', () => {
    expect(paint('intensity', 0)).toEqual([255, 255, 255, 255, 140, 140, 140, 255]);
    expect(paint('binary', 1)).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
    expect(paint('binary', 2)).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
    expect(paint('trails', 2).slice(0, 4)).not.toEqual(paint('trails', 0).slice(0, 4));
    expect(paint('trails', 2).slice(4)).toEqual(paint('trails', 1).slice(0, 4));
  });

  it('does not reveal future activations on the first-pulse map', () => {
    expect(paint('first', 1).slice(4)).toEqual(paint('first', 0).slice(4));
    expect(paint('first', 2).slice(4)).not.toEqual(paint('first', 1).slice(4));
    expect(paint('first', 20)).toEqual(paint('first', 2));
  });

  it.each(Object.keys(MAPS) as OutputMap[])('renders %s reproducibly without changing the model', (layer) => {
    const before = paint(layer, 1);
    paint(layer, 10);
    expect(paint(layer, 1)).toEqual(before);
    expect(paint(layer, 2)).not.toEqual(before);
    expect([...run.frames[1].pulse]).toEqual([1, 0]);
  });
});
