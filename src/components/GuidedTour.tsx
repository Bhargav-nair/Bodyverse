import { useEffect } from 'react';
import { useTwinStore, type ScreenId } from '../store/useTwinStore';

interface TourStepSpec {
  title: string;
  body: string;
  screen: ScreenId;
  apply?: () => void;
}

export function GuidedTour() {
  const tourActive = useTwinStore((s) => s.tourActive);
  const tourStep = useTwinStore((s) => s.tourStep);
  const setTourStep = useTwinStore((s) => s.setTourStep);
  const closeTour = useTwinStore((s) => s.closeTour);
  const setScreen = useTwinStore((s) => s.setScreen);
  const setDayOffset = useTwinStore((s) => s.setDayOffset);
  const setSelectedSystem = useTwinStore((s) => s.setSelectedSystem);
  const setViewMode = useTwinStore((s) => s.setViewMode);

  const steps: TourStepSpec[] = [
    {
      title: '1. Clinical Plate & Fast/Slow Memory',
      body: 'Bodyverse opens on Today with recovery, estimated HRV/RHR, energy, and 7-day sleep debt across six physiological systems.',
      screen: 'twin',
      apply: () => {
        setScreen('twin');
        setViewMode('inside');
        setDayOffset(0);
        setSelectedSystem('cardiovascular');
      },
    },
    {
      title: '2. Living Causal Graph (Exam Crunch)',
      body: 'Jumping to the exam crunch (-11d) reveals animated causal threads: short sleep, late caffeine, and yesterday’s debt flow through named mechanisms directly into Cardiovascular strain.',
      screen: 'twin',
      apply: () => {
        setScreen('twin');
        setViewMode('inside');
        setDayOffset(-11);
        setSelectedSystem('cardiovascular');
      },
    },
    {
      title: '3. Future-You Outside View (+90d)',
      body: 'Switching to Outside + +90d projects posture alignment, muscle fullness, freshness, and mass trend with explicit widening uncertainty.',
      screen: 'twin',
      apply: () => {
        setScreen('twin');
        setViewMode('outside');
        setDayOffset(90);
      },
    },
    {
      title: '4. 20-Second Reactive Log & Free-Text',
      body: 'Adjust any slider or type messy natural text; the twin recalculates live before saving and supports instant Undo.',
      screen: 'today',
      apply: () => {
        setScreen('today');
      },
    },
    {
      title: '5. Counterfactual What-If Timelines',
      body: 'Pick any past crunch day, sleep 8.2 h instead of 5.1 h, and inspect the recomputed 14-day recovery curve and per-system deltas.',
      screen: 'whatif',
      apply: () => {
        setScreen('whatif');
      },
    },
    {
      title: '6. Patterns, Experiments & Model Transparency',
      body: 'Patterns reports correlations with sample size & 95% CI (never claiming causation), self-experiments track adherence, and Settings shows every coefficient rationale.',
      screen: 'patterns',
      apply: () => {
        setScreen('patterns');
      },
    },
  ];

  useEffect(() => {
    if (!tourActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTour();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tourActive, closeTour]);

  if (!tourActive) return null;
  const current = steps[tourStep] ?? steps[0]!;

  const go = (nextIdx: number) => {
    if (nextIdx >= steps.length) {
      setScreen('twin');
      setViewMode('inside');
      setDayOffset(0);
      closeTour();
      return;
    }
    const clamped = Math.max(0, nextIdx);
    setTourStep(clamped);
    steps[clamped]?.apply?.();
  };

  return (
    <aside className="tour-banner" aria-label="90-second guided judge tour" role="region">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{current.title}</div>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>{current.body}</p>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="numeral" style={{ fontSize: '0.8rem', color: 'var(--ink-subtle)' }}>
            {tourStep + 1}/{steps.length}
          </span>
          {tourStep > 0 ? (
            <button type="button" className="icon-btn" onClick={() => go(tourStep - 1)}>
              Prev
            </button>
          ) : null}
          <button type="button" className="btn-primary" onClick={() => go(tourStep + 1)}>
            {tourStep === steps.length - 1 ? 'Finish tour' : 'Next stop'}
          </button>
          <button type="button" className="icon-btn" onClick={closeTour}>
            Skip
          </button>
        </div>
      </div>
    </aside>
  );
}
