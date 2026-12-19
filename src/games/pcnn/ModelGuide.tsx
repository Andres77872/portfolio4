import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FEED_MEMORY, MAX_STEPS, TRACE_STEPS } from './model';

export default function ModelGuide({ onOpen }: { onOpen: () => void }) {
  return (
    <Dialog onOpenChange={(open) => { if (open) onOpen(); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-xs">
          <BookOpen /> How it works
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] gap-3 overflow-y-auto bg-card p-5 sm:max-w-xl">
        <DialogTitle className="pr-7 leading-snug">How a pulse-coupled neural network works</DialogTitle>
        <DialogDescription>
          Each pixel drives one neuron. Bright areas tend to fire first. A pulse can bring nearby neurons
          over their thresholds on the next step. This network uses fixed connections and needs no training.
        </DialogDescription>
        <ol className="space-y-4 text-sm leading-relaxed text-muted-foreground [&_code]:my-1 [&_code]:block [&_code]:rounded-md [&_code]:bg-muted [&_code]:px-2 [&_code]:py-1 [&_code]:text-xs [&_code]:text-foreground [&_strong]:text-foreground">
          <li>
            <strong>1 · Feed the image</strong>
            <code>F(t) = S + {FEED_MEMORY} F(t−1)</code>
            S is brightness from 0 to 1, with transparent areas over black. The feed keeps a fifth of its
            previous value. Neighbours only affect the linking channel in this lab.
          </li>
          <li>
            <strong>2 · Collect nearby pulses</strong>
            <code>L(t) = memory × L(t−1) + (K ∗ Y(t−1))</code>
            All neurons read the previous pulse map together. Each of the four direct neighbours has weight
            2/12 and each diagonal has weight 1/12. The centre and pixels outside the image contribute zero.
          </li>
          <li>
            <strong>3 · Modulate activity</strong>
            <code>U(t) = F(t) × (1 + β L(t))</code>
            β sets how much a link amplifies the feed. With F = 0.6, L = 0.5 and β = 1,
            activity rises to 0.9. That clears a threshold of 0.8. With β = 0, activity stays at 0.6.
          </li>
          <li>
            <strong>4 · Decide whether to fire</strong>
            <code>θ(t) = exp(−α) θ(t−1) + V Y(t−1)<br />Y(t) = 1 if U(t) &gt; θ(t), else 0</code>
            At step zero θ is 1 and all other states are zero. A pulse raises the next threshold by V.
            A larger α makes it fall faster, so the neuron can fire again sooner.
          </li>
          <li>
            <strong>5 · Run a comparison</strong>
            <p className="mt-1">
              Choose First pulse and turn on Compare. The first map sets β to zero and keeps the other
              parameters identical. Early pulses appear yellow and pixels that have yet to fire stay dark.
              Switch to Binary pulses for the exact output at a single step.
            </p>
            <p className="mt-2">
              Choose up to {MAX_STEPS.toLocaleString()} steps and drag the slider to jump through the whole run.
              The bars count firing neurons over a window of {TRACE_STEPS} steps. Drag across them to fine-tune the position.
              At higher speeds the network computes every step and samples up to five previews per second
              to limit flashing. Pause to inspect the exact step. Max advances as fast as your device permits.
              Select a pixel on either map to follow its activity and threshold. Dots mark its pulses in the visible window.
              The numbers are rounded for display.
            </p>
          </li>
        </ol>
        <a className="text-sm text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
          href="https://www.mdpi.com/2079-9292/11/20/3264#sec2dot1-electronics-11-03264"
          target="_blank" rel="noopener noreferrer">
          PCNN equations and model variants (section 2.1)
        </a>
      </DialogContent>
    </Dialog>
  );
}
