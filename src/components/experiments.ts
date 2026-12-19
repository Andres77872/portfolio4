import { lazy, type ComponentType } from 'react';
import { Activity, BrainCircuit, Grid3x3, Network, SquareTerminal } from 'lucide-react';
import { writeSearchParams } from '@/hooks/useSearchParam';

type GameComponent = ComponentType<{ className?: string }>;

export interface Experiment {
  id: string;
  name: string;
  /** Short line shown on every tab. */
  tagline: string;
  /** Longer description shown for the selected experiment. */
  summary: string;
  hint: string;
  stack: string[];
  icon: ComponentType<{ className?: string }>;
  component: GameComponent;
  /** Use the remaining width and let the experiment set its own height. */
  fluid?: boolean;
}

/** Query param holding the selected experiment, e.g. `?experiment=game-of-life#playground`. */
export const EXPERIMENT_PARAM = 'experiment';

export const experiments: Experiment[] = [
  {
    id: 'perceptron',
    name: 'Perceptron on MNIST',
    tagline: 'A neural network learning to read, live',
    summary:
      'Ten artificial neurons learn to recognise handwritten digits from real MNIST data, right in your browser. Watch the weights turn into digit templates, then draw your own.',
    hint: 'Press Load MNIST & train, then try Draw or Stress test.',
    stack: ['Machine learning', 'MNIST', 'TypeScript'],
    icon: BrainCircuit,
    component: lazy(() => import('@/games/perceptron/Perceptron')),
  },
  {
    id: 'pcnn',
    name: 'PCNN lab',
    tagline: 'See how pixels fire together',
    summary:
      'In a pulse-coupled neural network, each pixel drives one neuron. See how a pulse can trigger its neighbours.',
    hint: 'Press Play, then select a pixel to follow its pulses.',
    stack: ['Image processing', 'Canvas 2D'],
    icon: Activity,
    component: lazy(() => import('@/games/pcnn/PcnnLab')),
    fluid: true,
  },
  {
    id: 'game-of-life',
    name: 'Game of Life',
    tagline: 'Conway’s cellular automaton sandbox',
    summary:
      'Conway’s Game of Life on a wrap-around grid. Draw cells, stamp gliders, oscillators and guns, or switch to other life-like rules.',
    hint: 'Click or drag on the grid to draw. Space pauses.',
    stack: ['Cellular automata', 'Canvas 2D'],
    icon: Grid3x3,
    component: lazy(() => import('@/games/game-of-life/GameOfLife')),
  },
  {
    id: 'neural-nexus',
    name: 'Neural Nexus',
    tagline: 'A physics toy on a living network graph',
    summary: 'A physics toy built on a living neural-network graph. Herd nodes into the green ring and chain combos.',
    hint: 'Move your cursor over the canvas to start.',
    stack: ['Canvas 2D', 'Physics', 'TypeScript'],
    icon: Network,
    component: lazy(() => import('@/games/neural-nexus/NeuralNexus')),
  },
  {
    id: 'matrix-rpg',
    name: 'Matrix RPG',
    tagline: 'A CRT terminal mystery with an AI NPC',
    summary:
      'A CRT terminal mystery. Explore a virtual filesystem, recover memory fragments and talk to an LLM-driven entity.',
    hint: 'Click the terminal and type help.',
    stack: ['Canvas 2D', 'LLM', 'Streaming'],
    icon: SquareTerminal,
    component: lazy(() => import('@/games/matrix-rpg/MatrixRPG')),
  },
];

/** The first experiment is the default and keeps the URL clean. */
export function selectExperiment(id: string) {
  writeSearchParams({ [EXPERIMENT_PARAM]: id === experiments[0].id ? null : id });
}
