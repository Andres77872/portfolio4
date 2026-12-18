import { Component, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { ErrorInfo, KeyboardEvent, ReactNode } from 'react';
import { useSearchParam } from '@/hooks/useSearchParam';
import { cn } from '@/lib/utils';
import Section from './common/Section';
import { EXPERIMENT_PARAM, experiments, selectExperiment, type Experiment } from './experiments';
import { TechChip } from './Projects/ProjectMeta';

class GameErrorBoundary extends Component<{ resetKey: string; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Game module failed to load:', error, errorInfo);
  }

  componentDidUpdate(previousProps: { resetKey: string }) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="flex h-full items-center justify-center rounded-xl border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          This experiment failed to load. Pick another one and try again.
        </div>
      );
    }
    return this.props.children;
  }
}

function GamePlaceholder({ label }: { label: string }) {
  return (
    <div role="status" className="flex h-full items-center justify-center rounded-xl border border-border bg-card/60 text-sm text-muted-foreground">
      {label}
    </div>
  );
}

/** True once the element comes within `rootMargin` of the viewport; stays true afterwards. */
function useNearViewport<T extends Element>(rootMargin = '300px') {
  const ref = useRef<T>(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || isNear) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNear(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isNear, rootMargin]);

  return [ref, isNear] as const;
}

function ExperimentDetails({ experiment, className }: { experiment: Experiment; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <p className="text-sm leading-relaxed text-muted-foreground">{experiment.summary}</p>
      <span className="flex flex-wrap items-center gap-1.5 max-sm:hidden">
        {experiment.stack.map((item) => (
          <TechChip key={item} name={item} />
        ))}
      </span>
      <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300">{experiment.hint}</span>
    </div>
  );
}

export default function Playground() {
  const requested = useSearchParam(EXPERIMENT_PARAM);
  const activeIndex = Math.max(0, experiments.findIndex((experiment) => experiment.id === requested));
  const [panelRef, isNear] = useNearViewport<HTMLDivElement>();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const active = experiments[activeIndex];
  const ActiveGame = active.component;

  const selectAndFocus = (index: number) => {
    const next = (index + experiments.length) % experiments.length;
    selectExperiment(experiments[next].id);
    tabRefs.current[next]?.focus();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (event.key in moves) {
      event.preventDefault();
      selectAndFocus(activeIndex + moves[event.key]);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectAndFocus(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectAndFocus(experiments.length - 1);
    }
  };

  return (
    <Section
      id="playground"
      eyebrow="02 — Playground"
      title="Experiments running on this page"
      description="Train a digit classifier, watch pulses spread through an image or play one of three games in your browser."
    >
      <div className={cn('grid grid-cols-1 items-start gap-8 max-lg:gap-5',
        active.fluid ? 'lg:grid-cols-[minmax(284px,2fr)_minmax(0,5fr)]' : 'lg:grid-cols-[minmax(0,1fr)_576px]')}>
        <div className="flex min-w-0 flex-col gap-4">
          <div
            role="tablist"
            aria-label="Experiments"
            aria-orientation="vertical"
            className="flex flex-col gap-3 max-lg:grid max-lg:grid-cols-2 max-lg:gap-2"
          >
            {experiments.map((experiment, index) => {
              const isActive = index === activeIndex;
              const Icon = experiment.icon;
              return (
                <button
                  key={experiment.id}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  id={`${baseId}-tab-${experiment.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`${baseId}-panel`}
                  aria-label={experiment.name}
                  aria-describedby={`${baseId}-tagline-${experiment.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectExperiment(experiment.id)}
                  onKeyDown={handleTabKeyDown}
                  className={cn(
                    'flex min-w-0 flex-col gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors duration-150 max-lg:p-2 max-lg:last:odd:col-span-2',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    isActive
                      ? 'border-primary/45 bg-primary/[0.06]'
                      : 'border-border bg-card/50 hover:border-foreground/20 hover:bg-card',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3 max-lg:gap-2">
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-lg max-lg:size-8',
                        isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      <Icon className="size-4.5 max-lg:size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-base font-semibold text-foreground max-lg:line-clamp-2 max-lg:text-sm max-lg:leading-tight max-lg:whitespace-normal">
                        {experiment.name}
                      </span>
                      <span id={`${baseId}-tagline-${experiment.id}`} className="block text-xs text-muted-foreground max-lg:hidden">
                        {experiment.tagline}
                      </span>
                    </span>
                  </span>
                  {isActive && <ExperimentDetails experiment={experiment} className="max-lg:hidden" />}
                </button>
              );
            })}
          </div>

          {/* Below lg the tabs are a compact grid, so the details sit underneath it. */}
          <ExperimentDetails experiment={active} className="lg:hidden" />
        </div>

        <div
          ref={panelRef}
          id={`${baseId}-panel`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${active.id}`}
          className={cn('relative mx-auto', active.fluid
            ? 'min-h-[450px] w-full min-w-0'
            : 'h-[450px] w-[576px] max-md:h-[600px] max-md:w-full max-md:max-w-[576px]')}
        >
          {isNear ? (
            <GameErrorBoundary resetKey={active.id}>
              <Suspense fallback={<GamePlaceholder label={`Loading ${active.name}…`} />}>
                <ActiveGame className="rounded-lg" />
              </Suspense>
            </GameErrorBoundary>
          ) : (
            <GamePlaceholder label={`${active.name} loads when you scroll here`} />
          )}
        </div>
      </div>
    </Section>
  );
}
