import { useState } from 'react';
import { useTwinStore } from '../store/useTwinStore';

export function OnboardingModal() {
  const onboardingComplete = useTwinStore((s) => s.preferences.onboardingComplete);
  const theme = useTwinStore((s) => s.preferences.theme);
  const units = useTwinStore((s) => s.preferences.units);
  const setTheme = useTwinStore((s) => s.setTheme);
  const setUnits = useTwinStore((s) => s.setUnits);
  const completeOnboarding = useTwinStore((s) => s.completeOnboarding);
  const loadSeededDemo = useTwinStore((s) => s.loadSeededDemo);
  const startTour = useTwinStore((s) => s.startTour);

  const [step, setStep] = useState(0);

  if (onboardingComplete) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span className="estimate-tag">Quick Setup &middot; Step {step + 1} of 3</span>
          <button
            type="button"
            className="icon-btn"
            style={{ minHeight: '40px', fontSize: '0.82rem' }}
            onClick={() => void completeOnboarding()}
          >
            Skip to twin
          </button>
        </div>

        {step === 0 ? (
          <>
            <h2 id="onboarding-title" style={{ fontSize: '1.4rem', fontWeight: 700 }}>
              Understand cause and effect inside your body
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
              Bodyverse models fast signals (recovery, HRV, energy) alongside slow memory (7-day
              sleep debt, aerobic fitness, muscle &amp; skeletal load). Every score explains why it
              moved and what habits shift it.
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-subtle)' }}>
              Local-first privacy: logs stay in your browser&apos;s IndexedDB. Estimates are for
              personal insight, not medical diagnosis.
            </p>
          </>
        ) : step === 1 ? (
          <>
            <h2 id="onboarding-title" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              Pick your plate theme and units
            </h2>
            <div className="field-grid">
              <div className="field-label">
                <span>Plate theme</span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className={theme === 'light' ? 'btn-primary' : 'icon-btn'}
                    onClick={() => void setTheme('light')}
                  >
                    Light plate
                  </button>
                  <button
                    type="button"
                    className={theme === 'dark' ? 'btn-primary' : 'icon-btn'}
                    onClick={() => void setTheme('dark')}
                  >
                    Night plate
                  </button>
                </div>
              </div>
              <div className="field-label">
                <span>Units</span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className={units === 'metric' ? 'btn-primary' : 'icon-btn'}
                    onClick={() => void setUnits('metric')}
                  >
                    Metric (kg, L)
                  </button>
                  <button
                    type="button"
                    className={units === 'imperial' ? 'btn-primary' : 'icon-btn'}
                    onClick={() => void setUnits('imperial')}
                  >
                    Imperial (lb, oz)
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <h2 id="onboarding-title" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              Ready with 30-day Exam-Season Demo
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
              Explore a realistic 30-day arc where an exam week&apos;s short sleep, late caffeine, and
              prolonged sitting accumulate sleep debt, then test how one change rewrites the next 14 days.
            </p>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {step > 0 ? (
            <button type="button" className="icon-btn" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 2 ? (
            <button type="button" className="btn-primary" onClick={() => setStep((s) => s + 1)}>
              Continue
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="icon-btn"
                onClick={async () => {
                  await loadSeededDemo();
                  startTour();
                }}
              >
                Enter + 90s Judge Tour
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void loadSeededDemo()}
              >
                Open Twin
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
