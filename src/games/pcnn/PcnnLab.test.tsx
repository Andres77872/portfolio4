import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readImage, SAMPLES, type LabImage } from './images';
import { DEFAULT_STEPS } from './model';
import PcnnLab from './PcnnLab';

vi.mock('./images', async (original) => ({
  ...await original<typeof import('./images')>(),
  readImage: vi.fn(),
}));

const image = (name: string): LabImage => ({
  name,
  alt: name,
  width: 3,
  height: 2,
  intensity: Float32Array.from([0.55, 1, 0.55, 0.1, 0.3, 0.4]),
  rgba: { data: new Uint8ClampedArray(24) } as ImageData,
});
const button = (name: string) => screen.getByRole('button', { name });
const timeline = () => screen.getByRole('slider', { name: 'Simulation step' });

async function mount() {
  render(<PcnnLab />);
  await screen.findByRole('slider', { name: 'Simulation step' });
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.mocked(readImage).mockImplementation(async (source) => image(source.name));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(readImage).mockReset();
});

describe('PCNN lab', () => {
  it('starts with three samples and a paused preview, then switches images locally', async () => {
    await mount();
    expect(SAMPLES).toHaveLength(3);
    expect(button('Ginkgo')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Play')).toBeEnabled();
    expect(timeline()).toHaveValue('6');
    expect(timeline()).toHaveAttribute('max', '1000');
    expect(button('3/s')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('Delta'));
    expect(await screen.findByRole('img', { name: /^Delta/ })).toBeInTheDocument();
    expect(button('Delta')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('Skylight'));
    expect(await screen.findByRole('img', { name: /^Skylight/ })).toBeInTheDocument();
  });

  it('keeps the long slider and nearby steps in sync at high speeds and on a shorter run', async () => {
    await mount();
    vi.useFakeTimers();
    const limits = screen.getByRole('combobox', { name: 'Steps' });
    const nearby = screen.getByRole('slider', { name: 'Nearby steps' });
    fireEvent.change(limits, { target: { value: '10000' } });
    expect(timeline()).toHaveAttribute('max', '10000');
    fireEvent.click(button('Reset to step 0'));
    fireEvent.click(button('300/s'));
    fireEvent.click(button('Play'));
    act(() => vi.advanceTimersByTime(1024));
    fireEvent.click(button('Pause'));
    const reached = Number(timeline().getAttribute('value'));
    expect(reached).toBeGreaterThanOrEqual(300);
    expect(nearby).toHaveValue(String(reached));
    expect(nearby).toHaveAttribute('min', String(reached - 48));
    fireEvent.change(nearby, { target: { value: String(reached - 2) } });
    expect(timeline()).toHaveValue(String(reached - 2));
    fireEvent.change(limits, { target: { value: '300' } });
    expect(timeline()).toHaveValue('300');
    expect(button('Replay')).toBeEnabled();
    fireEvent.click(button('Max'));
    fireEvent.click(button('Replay'));
    act(() => vi.advanceTimersByTime(32));
    expect(timeline()).toHaveValue('300');
    expect(button('Next step')).toBeDisabled();
  });

  it('stops when the document is hidden and does not catch up while hidden', async () => {
    await mount();
    vi.useFakeTimers();
    fireEvent.click(button('30/s'));
    fireEvent.click(button('Play'));
    act(() => vi.advanceTimersByTime(480));
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    const paused = timeline().getAttribute('value');
    expect(button('Play')).toBeEnabled();
    act(() => vi.advanceTimersByTime(2000));
    expect(timeline()).toHaveValue(paused);
  });

  it('scrubs, steps forward and back, and makes the β = 0 comparison at the very same step', async () => {
    await mount();
    fireEvent.click(button('Reset to step 0'));
    expect(button('Previous step')).toBeDisabled();
    expect(screen.getByText('First pulse · —')).toBeInTheDocument();
    fireEvent.click(button('Next step'));
    fireEvent.click(button('Next step'));
    expect(timeline()).toHaveValue('2');
    fireEvent.click(button('Compare'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Activation map' }), { target: { value: 'binary' } });
    expect(screen.getByRole('img', { name: /Binary pulses .*β = 0, step 2, 0 firing/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Binary pulses .*β = 0.9, step 2, 2 firing/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Coupling β' }), { target: { value: '0' } });
    expect(screen.getAllByRole('img', { name: /Binary pulses .*β = 0, step 2, 0 firing/ })).toHaveLength(2);
    fireEvent.click(button('Previous step'));
    expect(timeline()).toHaveValue('1');
    fireEvent.change(timeline(), { target: { value: '20' } });
    expect(timeline()).toHaveValue('20');
  });

  it('pauses on edits and on the last step, then replays from zero', async () => {
    await mount();
    vi.useFakeTimers();
    fireEvent.click(button('Play'));
    act(() => vi.advanceTimersByTime(500));
    expect(timeline()).toHaveValue('7');
    fireEvent.change(screen.getByRole('combobox', { name: 'Experiment preset' }), { target: { value: 'Slow recovery' } });
    expect(screen.getByRole('slider', { name: 'Threshold decay α' })).toHaveValue('0.06');
    act(() => vi.advanceTimersByTime(1000));
    expect(timeline()).toHaveValue('7');
    fireEvent.change(timeline(), { target: { value: String(DEFAULT_STEPS - 1) } });
    fireEvent.click(button('30/s'));
    fireEvent.click(button('Play'));
    act(() => vi.advanceTimersByTime(250));
    expect(button('Next step')).toBeDisabled();
    fireEvent.click(button('Replay'));
    expect(timeline()).toHaveValue('0');
    fireEvent.click(button('Pause'));
    act(() => vi.advanceTimersByTime(1000));
    expect(timeline()).toHaveValue('0');
  });

  it('previews drags without recomputing every frame, applies on pause or release and handles keys immediately', async () => {
    await mount();
    vi.useFakeTimers();
    const slider = screen.getByRole('slider', { name: 'Coupling β' });
    const map = screen.getByRole('img', { name: /^Pulse trails/ });
    fireEvent.click(button('Play'));
    fireEvent.pointerDown(slider);
    expect(button('Play')).toBeEnabled();
    fireEvent.change(slider, { target: { value: '0.5' } });
    expect(slider).toHaveValue('0.5');
    expect(map).toHaveAccessibleName(/β = 0.9,/);
    act(() => vi.advanceTimersByTime(200));
    expect(map).toHaveAccessibleName(/β = 0.5,/);
    fireEvent.change(slider, { target: { value: '1' } });
    fireEvent.pointerUp(slider);
    expect(map).toHaveAccessibleName(/β = 1,/);
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.change(slider, { target: { value: '1.05' } });
    expect(map).toHaveAccessibleName(/β = 1.05,/);
    act(() => vi.advanceTimersByTime(500));
    expect(map).toHaveAccessibleName(/β = 1.05,/);
  });

  it('links the probe to both maps, supports keyboard movement, and explains the equations', async () => {
    await mount();
    const input = screen.getByRole('img', { name: /^Ginkgo/ });
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(input, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByRole('heading', { name: 'Neuron (0, 0)' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('img', { name: /^Pulse trails/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Neuron (1, 0)' })).toBeInTheDocument();
    fireEvent.click(button('Play'));
    fireEvent.click(button('How it works'));
    const dialog = screen.getByRole('dialog', { name: /pulse-coupled neural network/ });
    expect(dialog).toHaveTextContent('U(t) = F(t) × (1 + β L(t))');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(button('Play')).toBeEnabled();
  });

  it('explains the contribution from the selected neuron’s neighbours at the previous step', async () => {
    await mount();
    fireEvent.change(timeline(), { target: { value: '2' } });
    const input = screen.getByRole('img', { name: /^Ginkgo/ });
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(input, { key: 'ArrowLeft', shiftKey: true });
    fireEvent.click(screen.getByText('Trace the calculation'));
    expect(screen.getByText('Pulses at step 1')).toBeInTheDocument();
    expect(screen.getByRole('figure', { name: 'Pulses at step 1' })).toHaveTextContent('Weighted input 2/12');
    expect(screen.getByText(/Linking pushed/)).toBeInTheDocument();
    expect(screen.getByText('First pulse · 2')).toBeInTheDocument();
    fireEvent.click(button('Reset to step 0'));
    expect(screen.getByText(/All thresholds start at 1/)).toBeInTheDocument();
  });

  it('ignores late decodes, accepts a local upload and preserves it after a failed replacement', async () => {
    await mount();
    let resolve!: (img: LabImage) => void;
    vi.mocked(readImage).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    fireEvent.click(button('Delta'));
    const upload = screen.getByLabelText('Upload image');
    const file = new File(['image'], 'photo.webp', { type: 'image/webp' });
    fireEvent.change(upload, { target: { files: [file] } });
    expect(await screen.findByText('photo.webp')).toBeInTheDocument();
    await act(async () => resolve(image('Delta')));
    expect(screen.getByRole('img', { name: /^photo.webp/ })).toBeInTheDocument();
    vi.mocked(readImage).mockRejectedValueOnce(new Error('Could not read this image.'));
    fireEvent.change(upload, { target: { files: [new File([], 'bad.png')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read this image.');
    expect(screen.getByRole('img', { name: /^photo.webp/ })).toBeInTheDocument();
    fireEvent.click(button('Ginkgo'));
    await screen.findByRole('img', { name: /^Ginkgo/ });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
