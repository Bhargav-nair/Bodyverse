import type { TwinDaySnapshot } from '../engine/types';

interface VitalsStripProps {
  snapshot: TwinDaySnapshot;
}

export function VitalsStrip({ snapshot }: VitalsStripProps) {
  const { vitals } = snapshot;
  const hasRhr = snapshot.log.optional?.restingHrBpm !== undefined;
  const hasHrv = snapshot.log.optional?.hrvMs !== undefined;

  return (
    <section className="vitals-strip" aria-label="Daily twin vitals summary">
      <div className="vital-cell">
        <div className="vital-label">
          <span>Recovery</span>
          <span className="estimate-tag">model</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.recovery)}
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--ink-subtle)' }}>/100</span>
        </div>
        <div className="vital-meta">
          {vitals.recovery >= 72 ? 'Ready to adapt' : vitals.recovery >= 54 ? 'Moderate reserve' : 'Conserve load'}
        </div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Resting HR</span>
          <span className="estimate-tag">{hasRhr ? 'blended' : 'est.'}</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.restingHrEst)}
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--ink-subtle)' }}> bpm</span>
        </div>
        <div className="vital-meta">Autonomic &amp; aerobic tone</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>HRV</span>
          <span className="estimate-tag">{hasHrv ? 'blended' : 'est.'}</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.hrvEst)}
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--ink-subtle)' }}> ms</span>
        </div>
        <div className="vital-meta">Vagal recovery proxy</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Energy</span>
          <span className="estimate-tag">fast &tau;</span>
        </div>
        <div className="vital-value numeral">
          {Math.round(vitals.energy)}
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--ink-subtle)' }}>/100</span>
        </div>
        <div className="vital-meta">Hydration &amp; neural clarity</div>
      </div>

      <div className="vital-cell">
        <div className="vital-label">
          <span>Sleep debt</span>
          <span className="estimate-tag">7d memory</span>
        </div>
        <div
          className="vital-value numeral"
          style={{
            color:
              vitals.sleepDebtHours >= 3.5
                ? 'var(--signal-red-ink)'
                : vitals.sleepDebtHours >= 1.5
                  ? 'var(--signal-amber-ink)'
                  : 'var(--signal-teal-ink)',
          }}
        >
          {vitals.sleepDebtHours.toFixed(1)}
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--ink-subtle)' }}> h</span>
        </div>
        <div className="vital-meta">Confidence {Math.round(vitals.confidence * 100)}%</div>
      </div>
    </section>
  );
}
