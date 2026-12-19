import { afterEach, describe, expect, it, vi } from 'vitest';
import { averageBlocks, grayscale, gridSize, MAX_FILE_MB, readImage, SAMPLES } from './images';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PCNN input', () => {
  it('bounds both orientations without stretching, cropping or enlarging small inputs', () => {
    expect(gridSize(1536, 1024)).toEqual({ width: 192, height: 128 });
    expect(gridSize(400, 1200)).toEqual({ width: 64, height: 192 });
    expect(gridSize(1, 5000)).toEqual({ width: 1, height: 192 });
    expect(gridSize(5, 3)).toEqual({ width: 5, height: 3 });
  });

  it('turns RGB into normalised brightness with a larger weight for green', () => {
    expect(grayscale(new Uint8ClampedArray([
      0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
    ]))).toEqual(new Float32Array([0, 1, 0.2126, 0.7152, 0.0722]));
  });

  it('averages independent pixel blocks with the correct row stride', () => {
    const source = { width: 4, height: 4, data: new Uint8ClampedArray(4 * 4 * 4) } as ImageData;
    for (let i = 0; i < 16; i += 1) source.data.set([i * 2, i * 4, i * 8, 255], i * 4);
    const target = { width: 2, height: 2, data: new Uint8ClampedArray(16) } as ImageData;
    averageBlocks(source, target, 2);
    expect([...target.data]).toEqual([5, 10, 20, 255, 9, 18, 36, 255, 21, 42, 84, 255, 25, 50, 100, 255]);
  });

  it('rejects unsupported or oversized files before decoding them', async () => {
    const createObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL });
    await expect(readImage(new File(['test'], 'file.txt', { type: 'text/plain' }))).rejects.toThrow(/PNG/);
    const file = new File([], 'large.jpg', { type: 'image/jpeg' });
    Object.defineProperty(file, 'size', { value: MAX_FILE_MB * 1024 * 1024 + 1 });
    await expect(readImage(file)).rejects.toThrow(/MB/);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('decodes local pixels, revokes blob URLs on success or failure and leaves sample URLs alone', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:local');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const decode = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('Image', class {
      naturalWidth = 1;
      naturalHeight = 1;
      decode = decode;
    });
    const ctx = { drawImage: vi.fn(), getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }) };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const file = new File(['example'], 'demo.png', { type: 'image/png' });
    expect((await readImage(file)).intensity).toEqual(new Float32Array([1]));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local');
    decode.mockRejectedValueOnce(new Error('corrupt'));
    await expect(readImage(file)).rejects.toThrow(/Could not read/);
    expect((await readImage(SAMPLES[0])).name).toBe(SAMPLES[0].name);
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
