import type { TwinDaySnapshot } from '../engine/types';

interface VitalsStripProps {
  snapshot: TwinDaySnapshot;
}

export function VitalsStrip({ snapshot }: VitalsStripProps) {
  const { vitals } = snapshot;
  const hasRhr = snapshot.log.optional?.restingHrBpm !== undefined;
  const hasHrv = snapshot.log.optional?.hrvMs !== undefined;

  const recoveryColor =
    vitals.recovery >= 72
      ? 'var(--signal-teal-ink)'
      : vitals.recovery >= 50
        ? 'var(--ink)'
        : vitals.recovery >= 30
          ? 'var(--signal-amber-ink)'
          : 'var(--signal-red-ink)';

  const sleepDebtColor =
    vitals.sleepDebtHours >= 3.5
      ? 'var(--signal-red-ink)'
      : vitals.sleepDebtHours >= 1.5
        ? 'var(--signal-amber-ink)'
        : 'var(--signal-teal-ink)';

  return (
    <section className="vitals-ribbon" aria-label="Daily twin vitals summary">
      <div className="vital-cell">
        <div className="vital-label">
          <span>Recovery</span>
          <span className="vital-source">Model</span>
        </div>
        <div className="vital-value numeral" style={{ color: recoveryColor }}>
          {Math.round(vitals.recovery)}
          <span className="vital-unit">/100</span>
        </div>
        <div className="vital-meta">
          {vitals.recovery >= 72 ? 'Ready to adapt' : vitals.recovery >= 54 ? 'Moderate reserve' : 'Conserve load'}
        </div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Resting HR</span>
          <span className="vital-source">{hasRhr ? 'Blended' : 'Estimated'}</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.restingHrEst)}
          <span className="vital-unit">bpm</span>
        </div>
        <div className="vital-meta">Autonomic load</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>HRV</span>
          <span className="vital-source">{hasHrv ? 'Blended' : 'Estimated'}</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.hrvEst)}
          <span className="vital-unit">ms</span>
        </div>
        <div className="vital-meta">Vagal recovery</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Energy</span>
          <span className="vital-source">Daily</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.energy)}
          <span className="vital-unit">/100</span>
        </div>
        <div className="vital-meta">Clarity &amp; hydration</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Sleep debt</span>
          <span className="vital-source">7-day</span>
        </div>
        <div className="vital-value numeral" style={{ color: sleepDebtColor }}>
          {vitals.sleepDebtHours.toFixed(1)}
          <span className="vital-unit">h</span>
        </div>
        <div className="vital-meta">{Math.round(vitals.confidence * 100)}% confidence</div>
      </div>
    </section>
  );
}
