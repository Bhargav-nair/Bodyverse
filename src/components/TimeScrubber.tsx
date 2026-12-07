import type { TwinDaySnapshot } from '../engine/types';

interface TimeScrubberProps {
  timeline: TwinDaySnapshot[];
  loggedCount: number;
  selectedOffset: number;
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
      ? 'Today'
      : selectedOffset < 0
        ? `${Math.abs(selectedOffset)} days ago`
        : `+${selectedOffset} days projected`;

  return (
    <section className="scrubber-bar" aria-label="Twin timeline scrubber">
      <div className="scrubber-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Timeline</h2>
          <span className="numeral" style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
            {snap.date}
          </span>
          <span style={{ fontSize: '0.84rem', color: 'var(--ink)' }}>{offsetLabel}</span>
          <span
            className={`band-badge ${snap.isProjected ? 'band-strained' : 'band-steady'}`}
            title="Model confidence interval width"
          >
            {snap.isProjected ? 'Projected' : 'Logged'} &plusmn;{Math.round(snap.uncertaintyWidth)} pts
          </span>
        </div>

        <div className="scrubber-presets">
          {milestones.map((m) => {
            const active = selectedOffset === m.offset;
            return (
              <button
                key={m.label}
                type="button"
                className={active ? 'btn-primary' : 'icon-btn'}
                onClick={() => onChangeOffset(m.offset)}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="scrubber-slider-row">
        <span className="scrubber-bound numeral">{minOffset}d</span>
        <label style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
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
        </label>
        <span className="scrubber-bound numeral">+{maxOffset}d</span>
      </div>
    </section>
  );
}
