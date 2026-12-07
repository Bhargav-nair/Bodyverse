import type { HabitContribution, ScoreBand, SystemId, TwinDaySnapshot } from '../engine/types';
import { IconTrendDown, IconTrendFlat, IconTrendUp } from './Icons';

interface BodyPlateProps {
  snapshot: TwinDaySnapshot;
  baselineSnapshot?: TwinDaySnapshot;
  selectedSystem: SystemId;
  viewMode: 'inside' | 'outside';
  onSelectSystem: (id: SystemId) => void;
  onChangeViewMode: (mode: 'inside' | 'outside') => void;
}

const SYSTEM_ORDER: SystemId[] = [
  'nervous',
  'respiratory',
  'cardiovascular',
  'digestive',
  'muscular',
  'skeletal',
];

const ANCHORS: Record<SystemId, { x: number; y: number }> = {
  nervous: { x: 256, y: 42 },
  respiratory: { x: 236, y: 126 },
  cardiovascular: { x: 263, y: 138 },
  digestive: { x: 256, y: 192 },
  muscular: { x: 210, y: 148 },
  skeletal: { x: 256, y: 244 },
};

function bandColorVar(band: ScoreBand): string {
  switch (band) {
    case 'thriving':
      return 'var(--signal-teal)';
    case 'steady':
      return 'var(--ink-muted)';
    case 'strained':
      return 'var(--signal-amber)';
    case 'overloaded':
      return 'var(--signal-red)';
  }
}

function getThreadsForSystem(snapshot: TwinDaySnapshot, systemId: SystemId): HabitContribution[] {
  const sysList = snapshot.contributions
    .filter((c) => c.systemId === systemId)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);
  return sysList;
}

export function BodyPlate({
  snapshot,
  baselineSnapshot,
  selectedSystem,
  viewMode,
  onSelectSystem,
  onChangeViewMode,
}: BodyPlateProps) {
  const activeSys = snapshot.systems[selectedSystem];
  const anchor = ANCHORS[selectedSystem];
  const threads = getThreadsForSystem(snapshot, selectedSystem);

  // Outside / Future-You posture geometry shift
  const posture = snapshot.external.postureScore;
  const baselinePosture = baselineSnapshot?.external.postureScore ?? posture;
  // Lower posture shifts head & upper shoulder forward (in px) in the lateral silhouette
  const forwardTilt = Math.max(0, (88 - posture) * 0.34);
  const baselineTilt = Math.max(0, (88 - baselinePosture) * 0.34);
  const fullnessScale = 0.94 + (snapshot.external.muscleFullness / 100) * 0.1;

  return (
    <section className="plate-panel plate-entrance" aria-label="Anatomical digital twin plate">
      <div className="plate-header">
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            {viewMode === 'inside' ? 'Internal Physiological Plate' : 'External & Future-You Plate'}
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            {viewMode === 'inside'
              ? `${snapshot.date} · Causal threads trace habits & lag into ${activeSys.name}`
              : `${snapshot.date} · Posture, fullness, freshness & mass trajectory`}
          </p>
        </div>

        <div className="segmented-toggle" role="group" aria-label="Body view mode">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={viewMode === 'inside'}
            onClick={() => onChangeViewMode('inside')}
          >
            Inside
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={viewMode === 'outside'}
            onClick={() => onChangeViewMode('outside')}
          >
            Outside
          </button>
        </div>
      </div>

      {viewMode === 'inside' ? (
        <>
          <div className="plate-stage-causal">
            {/* Unified Living Causal Thread + Anatomical Body SVG */}
            <div className="causal-svg-wrap">
              <svg
                viewBox="0 0 380 420"
                width="100%"
                role="img"
                aria-label={`Living causal graph for ${activeSys.name} (${Math.round(activeSys.score)}/100) with ${threads.length} contributing habit threads`}
                style={{ display: 'block', height: 'auto' }}
              >
                <defs>
                  <marker
                    id="arrow-pos"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--signal-teal)" />
                  </marker>
                  <marker
                    id="arrow-neg"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--signal-red)" />
                  </marker>
                </defs>

                {/* Subtle divider between habit origin zone and anatomical figure */}
                <line
                  x1="154"
                  y1="16"
                  x2="154"
                  y2="404"
                  stroke="var(--border-hairline)"
                  strokeDasharray="3 4"
                />
                <text x="10" y="22" fontSize="10.5" fill="var(--ink-subtle)" fontWeight="600">
                  Habit inputs &amp; lag
                </text>
                <text x="166" y="22" fontSize="10.5" fill="var(--ink-subtle)" fontWeight="600">
                  Anatomical target
                </text>

                {/* Human anatomical silhouette (centered at x=256) */}
                <g transform="translate(116, 0)">
                  <path
                    d="M140 24
                       C154 24 163 35 163 49
                       C163 61 156 71 150 76
                       L152 86
                       L190 99
                       C202 104 209 116 211 133
                       L219 212
                       C220 220 214 226 207 226
                       C201 226 197 220 195 212
                       L188 144
                       L182 144
                       L180 226
                       L186 304
                       L181 400
                       C181 408 174 412 168 412
                       C162 412 157 407 157 399
                       L152 304
                       L145 246
                       L135 246
                       L128 304
                       L123 399
                       C123 407 118 412 112 412
                       C106 412 99 408 99 400
                       L94 304
                       L100 226
                       L98 144
                       L92 144
                       L85 212
                       C83 220 79 226 73 226
                       C66 226 60 220 61 212
                       L69 133
                       C71 116 78 104 90 99
                       L128 86
                       L130 76
                       C124 71 117 61 117 49
                       C117 35 126 24 140 24 Z"
                    fill="var(--plate-figure-fill)"
                    stroke="var(--plate-figure-stroke)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />

                  {/* Skeletal axis */}
                  <g
                    stroke={
                      selectedSystem === 'skeletal'
                        ? bandColorVar(snapshot.systems.skeletal.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'skeletal' ? 2.2 : 1.1}
                    fill="none"
                  >
                    <path d="M104 98 Q140 106 176 98" />
                    <line x1="140" y1="76" x2="140" y2="230" strokeDasharray="4 4" />
                    <path d="M110 224 Q140 242 170 224 Q162 249 140 247 Q118 249 110 224 Z" />
                  </g>

                  {/* Nervous system */}
                  <g
                    stroke={
                      selectedSystem === 'nervous'
                        ? bandColorVar(snapshot.systems.nervous.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'nervous' ? 2.2 : 1.1}
                    fill="none"
                  >
                    <path d="M126 44 C126 32 154 32 154 44 C154 54 146 58 140 58 C134 58 126 54 126 44 Z" />
                    <path d="M140 58 L140 175 M140 99 L114 118 M140 99 L166 118" />
                  </g>

                  {/* Respiratory system */}
                  <g
                    stroke={
                      selectedSystem === 'respiratory'
                        ? bandColorVar(snapshot.systems.respiratory.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'respiratory' ? 2.2 : 1.1}
                    fill={
                      selectedSystem === 'respiratory'
                        ? bandColorVar(snapshot.systems.respiratory.band)
                        : 'none'
                    }
                    fillOpacity={selectedSystem === 'respiratory' ? 0.18 : 0}
                  >
                    <line x1="140" y1="86" x2="140" y2="112" />
                    <path d="M137 110 C118 106 106 124 109 146 C111 158 128 160 136 152 Z" />
                    <path d="M143 110 C162 106 174 124 171 146 C169 158 152 160 144 152 Z" />
                  </g>

                  {/* Cardiovascular system */}
                  <g
                    stroke={
                      selectedSystem === 'cardiovascular'
                        ? bandColorVar(snapshot.systems.cardiovascular.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'cardiovascular' ? 2.4 : 1.2}
                    fill={
                      selectedSystem === 'cardiovascular'
                        ? bandColorVar(snapshot.systems.cardiovascular.band)
                        : 'none'
                    }
                    fillOpacity={selectedSystem === 'cardiovascular' ? 0.24 : 0}
                  >
                    <path d="M144 126 C137 120 129 128 134 140 C139 150 150 154 155 144 C159 135 151 124 144 126 Z" />
                    <path d="M144 125 L144 84 M144 148 L142 222" fill="none" />
                  </g>

                  {/* Digestive system */}
                  <g
                    stroke={
                      selectedSystem === 'digestive'
                        ? bandColorVar(snapshot.systems.digestive.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'digestive' ? 2.2 : 1.1}
                    fill="none"
                  >
                    <path d="M136 164 C124 166 122 182 134 184 C146 186 156 178 152 170" />
                    <path d="M122 192 H158 C162 192 162 206 154 206 H126 C118 206 118 220 128 220 H154" />
                  </g>

                  {/* Muscular overlays */}
                  <g
                    stroke={
                      selectedSystem === 'muscular'
                        ? bandColorVar(snapshot.systems.muscular.band)
                        : 'var(--plate-organ-muted)'
                    }
                    strokeWidth={selectedSystem === 'muscular' ? 2.2 : 1.1}
                    fill="none"
                  >
                    <path d="M88 106 Q80 128 84 154" />
                    <path d="M192 106 Q200 128 196 154" />
                    <path d="M106 266 Q116 300 112 338" />
                    <path d="M174 266 Q164 300 168 338" />
                  </g>
                </g>

                {/* LIVING CAUSAL THREADS (Animated spline connections from habits -> target organ) */}
                <g key={`${selectedSystem}-${snapshot.date}`}>
                  {threads.map((t, idx) => {
                    const startY = 66 + idx * 82;
                    const startX = 136;
                    const c1x = 178;
                    const c2x = Math.max(185, anchor.x - 42);
                    const pathD = `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${anchor.y}, ${anchor.x - 10} ${anchor.y}`;
                    const strokeW = Math.min(6, Math.max(1.8, Math.abs(t.delta) * 0.26));
                    const isPos = t.delta >= 0;
                    const color = isPos ? 'var(--signal-teal)' : 'var(--signal-red)';

                    return (
                      <g key={t.id}>
                        {/* Faint guide track */}
                        <path
                          d={pathD}
                          fill="none"
                          stroke={color}
                          strokeOpacity={0.18}
                          strokeWidth={strokeW + 2}
                        />
                        {/* Animated causal thread */}
                        <path
                          d={pathD}
                          fill="none"
                          stroke={color}
                          strokeWidth={strokeW}
                          strokeLinecap="round"
                          markerEnd={isPos ? 'url(#arrow-pos)' : 'url(#arrow-neg)'}
                          className="causal-thread-path"
                          style={{ animationDelay: `${idx * 45}ms` }}
                        />
                        {/* Flowing signal pulse along active thread */}
                        <path
                          d={pathD}
                          fill="none"
                          stroke="var(--bg-surface)"
                          strokeOpacity={0.85}
                          strokeWidth={Math.max(1.2, strokeW * 0.35)}
                          strokeDasharray="4 22"
                          className="causal-thread-pulse"
                        />

                        {/* Habit node pill */}
                        <rect
                          x="4"
                          y={startY - 22}
                          width="142"
                          height="44"
                          rx="6"
                          fill="var(--bg-surface)"
                          stroke={color}
                          strokeWidth="1.2"
                        />
                        <text
                          x="11"
                          y={startY - 5}
                          fontSize="10"
                          fontWeight="600"
                          fill="var(--ink)"
                        >
                          {t.habitLabel.length > 22
                            ? `${t.habitLabel.slice(0, 20)}..`
                            : t.habitLabel}
                        </text>
                        <text
                          x="11"
                          y={startY + 12}
                          fontSize="9.5"
                          fontWeight="700"
                          fill={isPos ? 'var(--signal-teal-ink)' : 'var(--signal-red-ink)'}
                        >
                          {t.delta >= 0 ? '+' : ''}
                          {t.delta.toFixed(1)} · {t.dayOffset === 0 ? 'today' : `day ${t.dayOffset}`}
                        </text>
                      </g>
                    );
                  })}
                </g>

                {/* Interactive system nodes */}
                {SYSTEM_ORDER.map((sysId) => {
                  const pt = ANCHORS[sysId];
                  const sys = snapshot.systems[sysId];
                  const isSelected = sysId === selectedSystem;
                  const col = bandColorVar(sys.band);
                  return (
                    <g
                      key={sysId}
                      role="button"
                      tabIndex={0}
                      aria-label={`${sys.name} system: ${Math.round(sys.score)} out of 100, ${sys.band}`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectSystem(sysId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectSystem(sysId);
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 10 : 6.5}
                        fill="var(--bg-surface)"
                        stroke={col}
                        strokeWidth={isSelected ? 3 : 2}
                      />
                      <circle cx={pt.x} cy={pt.y} r={isSelected ? 3.8 : 2.5} fill={col} />
                    </g>
                  );
                })}
              </svg>

              {/* Named Mechanism Chain Strip */}
              {threads.length > 0 ? (
                <div className="mechanism-strip" aria-label="Active causal mechanisms">
                  {threads.map((t) => (
                    <div key={t.id} className="mechanism-pill">
                      <span
                        className={t.delta >= 0 ? 'delta-pos' : 'delta-neg'}
                        style={{ fontSize: '0.78rem' }}
                      >
                        {t.delta >= 0 ? '+' : ''}
                        {t.delta.toFixed(1)}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {t.mechanism}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Accessible System Selector Rail */}
            <div className="system-list-rail" role="group" aria-label="Body systems">
              {SYSTEM_ORDER.map((sysId) => {
                const sys = snapshot.systems[sysId];
                const isSelected = sysId === selectedSystem;
                return (
                  <button
                    key={sysId}
                    type="button"
                    className="system-chip-btn"
                    aria-pressed={isSelected}
                    onClick={() => onSelectSystem(sysId)}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{sys.name}</div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--ink-subtle)',
                          textTransform: 'capitalize',
                        }}
                      >
                        {sys.band} &middot; {sys.confidenceLabel} conf.
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {sys.trend === 'rising' ? (
                        <IconTrendUp size={15} style={{ color: 'var(--signal-teal-ink)' }} />
                      ) : sys.trend === 'falling' ? (
                        <IconTrendDown size={15} style={{ color: 'var(--signal-red-ink)' }} />
                      ) : (
                        <IconTrendFlat size={15} style={{ color: 'var(--ink-subtle)' }} />
                      )}
                      <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                        {Math.round(sys.score)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        /* OUTSIDE / FUTURE-YOU VIEW */
        <div className="plate-stage">
          <div className="body-svg-wrap">
            <svg
              viewBox="0 0 280 420"
              width="100%"
              role="img"
              aria-label={`External posture and adaptation silhouette for ${snapshot.date}: posture ${Math.round(posture)}/100, muscle fullness ${Math.round(snapshot.external.muscleFullness)}/100`}
              style={{ display: 'block', height: 'auto' }}
            >
              {/* Plumb reference line for posture alignment */}
              <line
                x1="140"
                y1="20"
                x2="140"
                y2="404"
                stroke="var(--border-strong)"
                strokeDasharray="4 4"
              />
              <text x="148" y="32" fontSize="10" fill="var(--ink-subtle)">
                Plumb axis
              </text>

              {/* Baseline ghost silhouette when viewing past or future */}
              {baselineSnapshot && baselineSnapshot.date !== snapshot.date ? (
                <g opacity="0.35">
                  <path
                    d={`M ${140 + baselineTilt} 48 C ${152 + baselineTilt} 48 ${152 + baselineTilt} 74 ${140 + baselineTilt} 76 L ${138 + baselineTilt * 0.5} 120 Q 130 185 138 245 L 140 398`}
                    fill="none"
                    stroke="var(--ink-subtle)"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                </g>
              ) : null}

              {/* Dynamic Lateral Posture & Fullness Silhouette */}
              <g transform={`translate(${140}, 215) scale(${fullnessScale}, 1) translate(-140, -215)`}>
                <path
                  d={`M ${140 + forwardTilt} 30
                      C ${156 + forwardTilt} 30 ${160 + forwardTilt} 56 ${151 + forwardTilt} 68
                      L ${148 + forwardTilt * 0.7} 86
                      C ${168 + forwardTilt * 0.4} 98 ${170 + forwardTilt * 0.2} 145 ${162} 195
                      L ${158} 250
                      L ${154} 398
                      L ${128} 398
                      L ${126} 252
                      C ${116} 200 ${114 + forwardTilt * 0.2} 135 ${124 + forwardTilt * 0.6} 86
                      L ${127 + forwardTilt} 68
                      C ${120 + forwardTilt} 54 ${124 + forwardTilt} 30 ${140 + forwardTilt} 30 Z`}
                  fill="var(--plate-figure-fill)"
                  stroke="var(--signal-teal)"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              </g>

              {/* Spinal alignment vector */}
              <path
                d={`M ${140 + forwardTilt} 52 Q ${132 + forwardTilt * 0.4} 130 138 236`}
                fill="none"
                stroke={
                  posture >= 75
                    ? 'var(--signal-teal)'
                    : posture >= 55
                      ? 'var(--signal-amber)'
                      : 'var(--signal-red)'
                }
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle
                cx={140 + forwardTilt}
                cy="52"
                r="5"
                fill="var(--bg-surface)"
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <text
                x={Math.min(200, 150 + forwardTilt)}
                y="56"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--ink)"
              >
                {forwardTilt > 3 ? `+${forwardTilt.toFixed(0)} mm drift` : 'Aligned'}
              </text>
            </svg>
          </div>

          <div className="system-list-rail">
            <div className="panel-section" style={{ padding: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700 }}>Posture Alignment</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                  {Math.round(snapshot.external.postureScore)}/100
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Driven by {snapshot.log.movement.sittingHours} h sitting, {snapshot.log.mind.breaksCount}{' '}
                breaks, and {snapshot.log.movement.activityType} work.
              </p>
            </div>

            <div className="panel-section" style={{ padding: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700 }}>Muscle Fullness</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                  {Math.round(snapshot.external.muscleFullness)}/100
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Hydration ({snapshot.log.nutrition.waterLiters} L) + glycogen + resistance stimulus.
              </p>
            </div>

            <div className="panel-section" style={{ padding: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700 }}>Freshness Proxy</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                  {Math.round(snapshot.external.freshnessProxy)}/100
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Tracks sleep debt ({snapshot.vitals.sleepDebtHours.toFixed(1)} h), hydration, and late screen load.
              </p>
            </div>

            <div className="panel-section" style={{ padding: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700 }}>Lean / Mass Trend</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {snapshot.external.weightTrendKg >= 0 ? '+' : ''}
                  {snapshot.external.weightTrendKg.toFixed(2)} kg
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Est. {snapshot.external.estimatedWeightKg.toFixed(1)} kg &middot; Lean index{' '}
                {snapshot.external.leanTrendIndex >= 0 ? '+' : ''}
                {snapshot.external.leanTrendIndex.toFixed(1)}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
