import type { TwinDaySnapshot } from '../engine/types';

interface TimeScrubberProps {
  timeline: TwinDaySnapshot[];
  loggedCount: number;
  selectedOffset: number; // relative to latest logged day (negative = past, 0 = latest, positive = projected)
  onChangeOffset: (offset: number) => void;
}

export function TimeScrubber({
  timeline,
  loggedCount,
  selectedOffset,
  onChangeOffset,
}: TimeScrubberProps) {
  if (timeline.length === 0 || loggedCount === 0) return null;

  const latestIdx = loggedCount - 1;
  const minOffset = -(loggedCount - 1);
  const maxOffset = timeline.length - 1 - latestIdx;
  const activeIdx = Math.min(Math.max(0, latestIdx + selectedOffset), timeline.length - 1);
  const snap = timeline[activeIdx]!;

  // Find lowest recovery logged day for quick jump
  let crunchIdx = 0;
  for (let i = 1; i < loggedCount; i++) {
    if (timeline[i]!.vitals.recovery < timeline[crunchIdx]!.vitals.recovery) {
      crunchIdx = i;
    }
  }
  const crunchOffset = crunchIdx - latestIdx;

  const milestones: { label: string; offset: number }[] = [
    ...(crunchOffset < 0 ? [{ label: `Crunch (${crunchOffset}d)`, offset: crunchOffset }] : []),
    { label: 'Today (0d)', offset: 0 },
    ...(maxOffset >= 30 ? [{ label: '+30d', offset: 30 }] : []),
    ...(maxOffset >= 90 ? [{ label: '+90d', offset: 90 }] : []),
  ];

  const offsetLabel =
    selectedOffset === 0
      ? 'Today (latest log)'
      : selectedOffset < 0
        ? `${selectedOffset} days ago`
        : `+${selectedOffset} days projected`;

  return (
    <section className="panel-section scrubber-bar" aria-label="Twin timeline scrubber">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.625rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Twin Timeline</h2>
            <span className="numeral" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              {snap.date} &middot; {offsetLabel}
            </span>
            <span
              className={`band-badge ${snap.isProjected ? 'band-strained' : 'band-steady'}`}
              title="Model confidence interval width"
            >
              {snap.isProjected ? 'Projected' : 'Logged'} &plusmn;{Math.round(snap.uncertaintyWidth)} pts
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-subtle)' }}>
            Scrub across past logged days and future projections (uncertainty widens over +30/+90 d).
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {milestones.map((m) => {
            const active = selectedOffset === m.offset;
            return (
              <button
                key={m.label}
                type="button"
                className={active ? 'btn-primary' : 'icon-btn'}
                style={{ minHeight: '44px', padding: '0 0.7rem', fontSize: '0.82rem' }}
                onClick={() => onChangeOffset(m.offset)}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="field-label" style={{ gap: '0.2rem' }}>
        <span className="sr-only">Scrub timeline from {minOffset} days to +{maxOffset} days</span>
        <input
          type="range"
          min={minOffset}
          max={maxOffset}
          step={1}
          value={selectedOffset}
          onChange={(e) => onChangeOffset(Number(e.target.value))}
          aria-valuetext={`${snap.date}, ${offsetLabel}, recovery ${Math.round(snap.vitals.recovery)}`}
        />
        <div
          className="numeral"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.75rem',
            color: 'var(--ink-subtle)',
          }}
        >
          <span>{minOffset}d</span>
          <span>0d (Today)</span>
          <span>+{maxOffset}d</span>
        </div>
      </label>
    </section>
  );
}
