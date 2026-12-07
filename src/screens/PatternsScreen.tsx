import { useMemo } from 'react';
import { computeHabitPatterns, type HabitPattern } from '../engine/patterns';
import { useTwinStore } from '../store/useTwinStore';

function ScatterMiniChart({ pattern, large = false }: { pattern: HabitPattern; large?: boolean }) {
  const { points } = pattern;
  if (points.length === 0) return null;

  let minX = points[0]!.x;
  let maxX = points[0]!.x;
  let minY = points[0]!.y;
  let maxY = points[0]!.y;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = Math.max(1e-3, maxX - minX);
  const spanY = Math.max(1e-3, maxY - minY);

  const W = large ? 380 : 180;
  const H = large ? 150 : 68;
  const PAD = large ? 18 : 8;
  const xPos = (x: number) => PAD + ((x - minX) / spanX) * (W - PAD * 2);
  const yPos = (y: number) => H - PAD - ((y - minY) / spanY) * (H - PAD * 2);

  const color = pattern.r >= 0 ? 'var(--signal-teal)' : 'var(--signal-red)';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`Scatter plot of ${pattern.xLabel} versus ${pattern.yLabel}, Pearson r equals ${pattern.r.toFixed(2)} across ${pattern.sampleSize} days`}
      style={{
        display: 'block',
        height: 'auto',
        background: 'var(--bg-paper)',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="var(--border-strong)" />
      <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="var(--border-strong)" />
      {points.map((p) => (
        <circle
          key={p.date}
          cx={xPos(p.x)}
          cy={yPos(p.y)}
          r={large ? 3.5 : 2.2}
          fill={color}
          fillOpacity="0.78"
        />
      ))}
    </svg>
  );
}

export function PatternsScreen() {
  const logs = useTwinStore((s) => s.logs);
  const timeline = useTwinStore((s) => s.timeline);

  const patterns = useMemo(
    () => computeHabitPatterns(logs, timeline.slice(0, logs.length)),
    [logs, timeline],
  );

  if (logs.length === 0) {
    return (
      <section className="panel-section">
        <h1>No patterns yet</h1>
        <p style={{ color: 'var(--ink-muted)' }}>
          Log multiple days or load the 30-day demo persona to compute correlations with sample size and confidence intervals.
        </p>
      </section>
    );
  }

  const lead = patterns[0];
  const rest = patterns.slice(1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <section className="panel-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Observed Data Patterns</h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              Statistical associations computed directly from your {logs.length} logged day(s).
              Correlation flags co-movement in your records — never proof of causation on its own.
            </p>
          </div>
          <span className="estimate-tag">n = {logs.length} logged days</span>
        </div>

        {/* Featured strongest pattern */}
        {lead ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1rem',
              padding: '0.875rem',
              background: 'var(--bg-paper)',
              border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-md)',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <span className="estimate-tag" style={{ width: 'fit-content' }}>
                Strongest observed association
              </span>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {lead.xLabel} vs {lead.yLabel}
              </h2>
              <div className={`numeral ${lead.r >= 0 ? 'delta-pos' : 'delta-neg'}`} style={{ fontSize: '1.6rem' }}>
                r = {lead.r >= 0 ? '+' : ''}
                {lead.r.toFixed(2)}{' '}
                <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--ink-subtle)' }}>
                  95% CI [{lead.ciLow.toFixed(2)}, {lead.ciHigh.toFixed(2)}]
                </span>
              </div>
              <p style={{ fontSize: '0.88rem' }}>{lead.summary}</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-subtle)' }}>{lead.disclaimer}</p>
            </div>
            <ScatterMiniChart pattern={lead} large />
          </div>
        ) : null}
      </section>

      {/* Diagnostic Correlation Ledger */}
      <section className="panel-section" aria-label="Correlation ledger">
        <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>All tracked habit-to-system pairs</h2>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {rest.map((p) => (
            <article
              key={p.id}
              className="pattern-ledger-row"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>
                    {p.xLabel} vs {p.yLabel}
                  </h3>
                  <span className={`numeral ${p.r >= 0 ? 'delta-pos' : 'delta-neg'}`}>
                    r = {p.r >= 0 ? '+' : ''}
                    {p.r.toFixed(2)}
                  </span>
                  <span className="numeral" style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)' }}>
                    CI [{p.ciLow.toFixed(2)}, {p.ciHigh.toFixed(2)}] &middot; n = {p.sampleSize} ({p.confidenceLabel})
                  </span>
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>{p.summary}</p>
              </div>
              <ScatterMiniChart pattern={p} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
