import { describe, expect, it } from 'vitest';
import { distort, evaluate } from './stress';
import { buildSyntheticDataset } from './testData';
import { Trainer } from './trainer';

describe('MNIST stress tests', () => {
  it.each(['shift', 'noise', 'occlude'] as const)('keeps %s at zero identical to the original split', (mode) => {
    const dataset = buildSyntheticDataset();
    const copy = distort(dataset, mode, 0);
    expect(copy).toEqual(dataset.test.images);
    expect(copy).not.toBe(dataset.test.images);
  });

  it('shifts each row separately and masks only the centre columns', () => {
    const data = buildSyntheticDataset({ rows: 2, cols: 6, testCount: 2 });
    data.test.images.set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([...distort(data, 'shift', 2).slice(0, 12)]).toEqual([0, 0, 1, 2, 3, 4, 0, 0, 7, 8, 9, 10]);
    expect([...distort(data, 'occlude', 2).slice(0, 12)]).toEqual([1, 2, 0, 0, 5, 6, 7, 8, 0, 0, 11, 12]);
  });

  it('adds reproducible nested noise without changing the trainer or the test data', () => {
    const trainer = new Trainer(buildSyntheticDataset());
    trainer.run(400, 1000);
    trainer.flushEvaluation();
    const { dataset, model } = trainer;
    const weights = model.weights.slice();
    const original = dataset.test.images.slice();
    const light = distort(dataset, 'noise', 10);
    const heavy = distort(dataset, 'noise', 50);
    expect(light).toEqual(distort(dataset, 'noise', 10));
    expect(light).not.toEqual(heavy);
    expect(light.every((v, i) => v === original[i] || (v === 255 - original[i] && v === heavy[i]))).toBe(true);
    expect(evaluate(model, original, dataset.test.labels).accuracy).toBe(trainer.lastEvaluation?.accuracy);
    expect(evaluate(model, heavy, dataset.test.labels).accuracy).toBeLessThan(1);
    expect(dataset.test.images).toEqual(original);
    expect(model.weights).toEqual(weights);
    expect(trainer.seen).toBe(400);
  });
});
