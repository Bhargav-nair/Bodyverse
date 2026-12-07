import type { SystemId, TwinDaySnapshot } from '../engine/types';
import { useTwinStore } from '../store/useTwinStore';
import { downloadTwinCardPng } from '../utils/twinCard';
import { IconDownload, IconLog, IconTrace } from './Icons';

interface SystemDetailPanelProps {
  snapshot: TwinDaySnapshot;
  selectedSystem: SystemId;
  onJumpToWhy: () => void;
  onJumpToToday: () => void;
}

export function SystemDetailPanel({
  snapshot,
  selectedSystem,
  viewMode,
  onJumpToWhy,
  onJumpToToday,
}: SystemDetailPanelProps & { viewMode: 'inside' | 'outside' }) {
  const sys = snapshot.systems[selectedSystem];
  const { external } = snapshot;
  const theme = useTwinStore((s) => s.preferences.theme);

  return (
    <aside className="detail-panel mobile-sheet" aria-label={`${sys.name} explanation panel`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{sys.name} System</h2>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-subtle)' }}>
            Confidence: {Math.round(sys.confidence * 100)}% ({sys.confidenceLabel}) &middot; Trend: {sys.trend}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="numeral" style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1 }}>
            {Math.round(sys.score)}
          </div>
          <span className={`band-badge band-${sys.band}`}>{sys.band}</span>
        </div>
      </div>

      {/* Why this value */}
      <div
        style={{
          padding: '0.75rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-paper)',
          border: '1px solid var(--border-hairline)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
        }}
      >
        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Why this value</div>
        <p style={{ fontSize: '0.92rem' }}>{sys.reason}</p>
        <div style={{ fontWeight: 600, fontSize: '0.85rem', marginTop: '0.25rem' }}>What would shift it</div>
        <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>{sys.whatChangesIt}</p>
      </div>

      {/* Top 3 Signed Drivers */}
      <div>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.35rem' }}>
          Top contributing drivers
        </h3>
        <div>
          {sys.topDrivers.length === 0 ? (
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-subtle)' }}>
              Inputs sit near neutral baseline today.
            </p>
          ) : (
            sys.topDrivers.map((d) => (
              <div key={d.id} className="driver-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    {d.habitLabel}{' '}
                    <span style={{ fontWeight: 400, fontSize: '0.76rem', color: 'var(--ink-subtle)' }}>
                      ({d.dayOffset === 0 ? 'today' : `day ${d.dayOffset}`})
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{d.mechanism}</div>
                </div>
                <div className={d.delta >= 0 ? 'delta-pos' : 'delta-neg'}>
                  {d.delta >= 0 ? '+' : ''}
                  {d.delta.toFixed(1)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* External Physical Change Proxies (hidden in Outside view to avoid duplicating the plate rail) */}
      {viewMode === 'inside' ? (
        <div
          style={{
            borderTop: '1px solid var(--border-hairline)',
            paddingTop: '0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>External adaptation proxies</h3>
            <span className="estimate-tag">model est.</span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.5rem',
              fontSize: '0.84rem',
            }}
          >
            <div style={{ padding: '0.5rem', background: 'var(--bg-paper)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--ink-subtle)', fontSize: '0.75rem' }}>Posture alignment</div>
              <div className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {Math.round(external.postureScore)}/100
              </div>
            </div>
            <div style={{ padding: '0.5rem', background: 'var(--bg-paper)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--ink-subtle)', fontSize: '0.75rem' }}>Muscle fullness</div>
              <div className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {Math.round(external.muscleFullness)}/100
              </div>
            </div>
            <div style={{ padding: '0.5rem', background: 'var(--bg-paper)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--ink-subtle)', fontSize: '0.75rem' }}>Freshness proxy</div>
              <div className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {Math.round(external.freshnessProxy)}/100
              </div>
            </div>
            <div style={{ padding: '0.5rem', background: 'var(--bg-paper)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--ink-subtle)', fontSize: '0.75rem' }}>Mass trend</div>
              <div className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                {external.weightTrendKg >= 0 ? '+' : ''}
                {external.weightTrendKg.toFixed(2)} kg
              </div>
            </div>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{external.reason}</p>
        </div>
      ) : null}

      {/* Actions */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn-primary" onClick={onJumpToToday}>
          <IconLog size={16} />
          Log or adjust today
        </button>
        <button type="button" className="icon-btn" onClick={onJumpToWhy}>
          <IconTrace size={16} />
          Trace causal chain
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => downloadTwinCardPng(snapshot, theme)}
        >
          <IconDownload size={16} />
          Share Twin card
        </button>
      </div>
    </aside>
  );
}
