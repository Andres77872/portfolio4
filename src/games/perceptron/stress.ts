import type { MnistDataset } from './dataset';
import { CLASSES, type LinearModel } from './model';
import { createRng } from './trainer';

export type Distortion = 'shift' | 'noise' | 'occlude';

/** Transform a copy of the test split. Never change the data used by the trainer. */
export function distort(dataset: MnistDataset, mode: Distortion, amount: number): Uint8Array {
  const { cols, test } = dataset;
  const images = test.images.slice();
  if (amount === 0) return images;
  if (mode === 'noise') {
    // The same mask grows as the slider moves, so repeated trials are comparable.
    const random = createRng(42);
    for (let i = 0; i < images.length; i += 1) {
      if (random() < amount / 100) images[i] = 255 - images[i];
    }
  } else {
    for (let start = 0; start < images.length; start += cols) {
      if (mode === 'shift') {
        images.copyWithin(start + amount, start, start + cols - amount);
        images.fill(0, start, start + amount);
      } else {
        const left = start + Math.floor((cols - amount) / 2);
        images.fill(0, left, left + amount);
      }
    }
  }
  return images;
}

export function evaluate(model: LinearModel, images: Uint8Array, labels: Uint8Array) {
  const scores = new Float32Array(CLASSES);
  const predictions = new Uint8Array(labels.length);
  let correct = 0;
  for (let i = 0; i < labels.length; i += 1) {
    predictions[i] = model.scoreImage(images, i * model.inputs, scores);
    if (predictions[i] === labels[i]) correct += 1;
  }
  return { predictions, accuracy: correct / labels.length };
}
