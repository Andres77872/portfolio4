import type { Stimulus } from './model';

// The portfolio's local illustrations give us isolated shapes, fine detail and
// large flat regions without relying on a remote image host or a CORS proxy.
export const SAMPLES = [
  { name: 'Ginkgo', url: 'images/projects/findit/8.webp', alt: 'Golden ginkgo leaves on wet paving stones' },
  { name: 'Delta', url: 'images/projects/magic-geo/9.webp', alt: 'Branching river channels meeting the sea' },
  { name: 'Skylight', url: 'images/projects/magic-llm/7.webp', alt: 'Light from a circular skylight on angular walls' },
].map((sample) => ({ ...sample, url: import.meta.env.BASE_URL + sample.url }));

export type Source = (typeof SAMPLES)[number] | File;
export interface LabImage extends Stimulus {
  rgba: ImageData;
  name: string;
  alt: string;
}

const MAX_EDGE = 192;
// The three 1536×1024 examples need 8×8 source pixels per neuron. Cap
// the temporary canvas at 1536 per side for large camera uploads.
const MAX_BLOCK = 8;
export const MAX_FILE_MB = 12;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function gridSize(width: number, height: number) {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function grayscale(data: Uint8ClampedArray): Float32Array {
  const intensity = new Float32Array(data.length / 4);
  for (let i = 0; i < intensity.length; i += 1) {
    const p = i * 4;
    intensity[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
  }
  return intensity;
}

/** Browser downsampling filters differ enough to change a threshold crossing.
 * Average the same blocks of opaque RGB pixels for every example instead. */
export function averageBlocks(source: ImageData, target: ImageData, block: number) {
  const area = block * block;
  for (let row = 0; row < target.height; row += 1) {
    for (let col = 0; col < target.width; col += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let y = 0; y < block; y += 1) {
        let i = ((row * block + y) * source.width + col * block) * 4;
        for (let x = 0; x < block; x += 1, i += 4) {
          r += source.data[i];
          g += source.data[i + 1];
          b += source.data[i + 2];
        }
      }
      const p = (row * target.width + col) * 4;
      target.data[p] = r / area;
      target.data[p + 1] = g / area;
      target.data[p + 2] = b / area;
      target.data[p + 3] = 255;
    }
  }
}

export async function readImage(source: Source): Promise<LabImage> {
  const local = source instanceof File;
  if (local && !IMAGE_TYPES.includes(source.type)) {
    throw new Error('Choose a PNG, JPEG or WebP image.');
  }
  if (local && source.size > MAX_FILE_MB * 1024 * 1024) {
    throw new Error(`Choose an image of ${MAX_FILE_MB} MB or less.`);
  }

  const url = local ? URL.createObjectURL(source) : source.url;
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height } = gridSize(image.naturalWidth, image.naturalHeight);
    const scale = Math.max(image.naturalWidth, image.naturalHeight) / Math.max(width, height);
    const block = Math.min(MAX_BLOCK, Math.floor(scale));
    const canvas = document.createElement('canvas');
    canvas.width = width * block;
    canvas.height = height * block;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas unavailable');
    // An opaque black backing gives transparent pixels zero stimulus.
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const rgba = block === 1 ? pixels : ctx.createImageData(width, height);
    if (block > 1) averageBlocks(pixels, rgba, block);
    return {
      name: source.name,
      alt: local ? source.name : source.alt,
      width,
      height,
      rgba,
      intensity: grayscale(rgba.data),
    };
  } catch {
    throw new Error('Could not read this image. Try a different file or sample.');
  } finally {
    if (local) URL.revokeObjectURL(url);
  }
}
