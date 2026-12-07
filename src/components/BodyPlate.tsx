import { lazy, Suspense, useState } from 'react';
import type { HabitContribution, ScoreBand, SystemId, TwinDaySnapshot } from '../engine/types';
import { useTwinStore } from '../store/useTwinStore';
import { IconTrendDown, IconTrendFlat, IconTrendUp } from './Icons';

const BodyTwin3D = lazy(() =>
  import('./BodyTwin3D').then((m) => ({ default: m.BodyTwin3D })),
);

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
  nervous: { x: 266, y: 42 },
  respiratory: { x: 247, y: 125 },
  cardiovascular: { x: 273, y: 138 },
  digestive: { x: 266, y: 190 },
  muscular: { x: 217, y: 146 },
  skeletal: { x: 266, y: 242 },
};

function bandColorVar(band: ScoreBand): string {
  switch (band) {
    case 'thriving':
      return 'var(--signal-teal)';
    case 'steady':
      return 'var(--ink-subtle)';
    case 'strained':
      return 'var(--signal-amber)';
    case 'overloaded':
      return 'var(--signal-red)';
  }
}

function bandTextColorVar(band: ScoreBand): string {
  switch (band) {
    case 'thriving':
      return 'var(--signal-teal-ink)';
    case 'steady':
      return 'var(--ink-muted)';
    case 'strained':
      return 'var(--signal-amber-ink)';
    case 'overloaded':
      return 'var(--signal-red-ink)';
  }
}

function formatDayOffset(offset: number): string {
  if (offset === 0) return 'Today';
  return `${Math.abs(offset)}d ago`;
}

function formatHabitLabel(label: string): string {
  const clean = label.replace(/^Yesterday\s+/i, '');
  return clean.length > 21 ? `${clean.slice(0, 19)}…` : clean;
}

function getThreadsForSystem(snapshot: TwinDaySnapshot, systemId: SystemId): HabitContribution[] {
  return snapshot.contributions
    .filter((c) => c.systemId === systemId)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);
}

export function BodyPlate({
  snapshot,
  baselineSnapshot,
  selectedSystem,
  viewMode,
  onSelectSystem,
  onChangeViewMode,
}: BodyPlateProps) {
  const theme = useTwinStore((s) => s.preferences.theme);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [webglFailed, setWebglFailed] = useState(false);

  const activeSys = snapshot.systems[selectedSystem];
  const anchor = ANCHORS[selectedSystem];
  const threads = getThreadsForSystem(snapshot, selectedSystem);

  const posture = snapshot.external.postureScore;
  const baselinePosture = baselineSnapshot?.external.postureScore ?? posture;
  const forwardTilt = Math.max(0, (88 - posture) * 0.36);
  const baselineTilt = Math.max(0, (88 - baselinePosture) * 0.36);
  const fullnessScale = 0.94 + (snapshot.external.muscleFullness / 100) * 0.1;
  const postureColor =
    posture >= 75
      ? 'var(--signal-teal)'
      : posture >= 55
        ? 'var(--signal-amber)'
        : 'var(--signal-red)';

  const use3D = renderMode === '3d' && !webglFailed;

  const renderFallback2DInside = () => (
    <div className="causal-svg-wrap">
      <svg
        viewBox="0 0 390 420"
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
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--signal-teal)" />
          </marker>
          <marker
            id="arrow-neg"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--signal-red)" />
          </marker>
        </defs>

        <g transform="translate(126, 0)">
          <path
            d="M140 20
               C153 20 161 30 161 45
               C161 58 154 67 148 72
               L149 84
               C163 87 183 94 192 101
               C203 108 208 122 211 142
               L220 208
               C221 217 216 225 209 225
               C203 225 198 218 197 209
               L189 144
               L182 142
               C181 174 178 196 177 214
               C180 229 183 244 182 266
               L177 328
               L174 398
               C174 407 168 412 162 412
               C156 412 152 406 152 397
               L151 322
               L145 250
               L135 250
               L129 322
               L128 397
               C128 406 124 412 118 412
               C112 412 106 407 106 398
               L103 328
               L98 266
               C97 244 100 229 103 214
               C102 196 99 174 98 142
               L91 144
               L83 209
               C82 218 77 225 71 225
               C64 225 59 217 60 208
               L69 142
               C72 122 77 108 88 101
               C97 94 117 87 131 84
               L132 72
               C126 67 119 58 119 45
               C119 30 127 20 140 20 Z"
            fill="var(--plate-figure-fill)"
            stroke="var(--plate-figure-stroke)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          <g
            stroke={selectedSystem === 'skeletal' ? bandColorVar(snapshot.systems.skeletal.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'skeletal' ? 2.1 : 1}
            fill="none"
          >
            <path d="M106 96 Q140 105 174 96" />
            <line x1="140" y1="74" x2="140" y2="232" strokeDasharray="3.5 3.5" />
            <path d="M116 114 Q140 121 164 114 M114 128 Q140 135 166 128 M118 142 Q140 148 162 142" />
            <path d="M112 224 Q140 242 168 224 Q160 248 140 246 Q120 248 112 224 Z" />
          </g>

          <g
            stroke={selectedSystem === 'nervous' ? bandColorVar(snapshot.systems.nervous.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'nervous' ? 2.1 : 1}
            fill={selectedSystem === 'nervous' ? bandColorVar(snapshot.systems.nervous.band) : 'none'}
            fillOpacity={selectedSystem === 'nervous' ? 0.16 : 0}
          >
            <path d="M126 42 C126 29 154 29 154 42 C154 52 146 57 140 57 C134 57 126 52 126 42 Z" />
            <path d="M140 57 L140 176 M140 98 L113 118 M140 98 L167 118" fill="none" />
          </g>

          <g
            stroke={selectedSystem === 'respiratory' ? bandColorVar(snapshot.systems.respiratory.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'respiratory' ? 2.1 : 1}
            fill={selectedSystem === 'respiratory' ? bandColorVar(snapshot.systems.respiratory.band) : 'none'}
            fillOpacity={selectedSystem === 'respiratory' ? 0.18 : 0}
          >
            <line x1="140" y1="84" x2="140" y2="110" fill="none" />
            <path d="M137 109 C118 105 106 124 109 146 C111 157 128 159 136 151 Z" />
            <path d="M143 109 C162 105 174 124 171 146 C169 157 152 159 144 151 Z" />
          </g>

          <g
            stroke={selectedSystem === 'cardiovascular' ? bandColorVar(snapshot.systems.cardiovascular.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'cardiovascular' ? 2.3 : 1.1}
            fill={selectedSystem === 'cardiovascular' ? bandColorVar(snapshot.systems.cardiovascular.band) : 'none'}
            fillOpacity={selectedSystem === 'cardiovascular' ? 0.24 : 0}
          >
            <path d="M145 126 C138 120 130 128 135 140 C140 150 151 153 156 143 C160 134 152 124 145 126 Z" />
            <path d="M144 124 L144 84 M144 148 L142 222" fill="none" />
          </g>

          <g
            stroke={selectedSystem === 'digestive' ? bandColorVar(snapshot.systems.digestive.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'digestive' ? 2.1 : 1}
            fill="none"
          >
            <path d="M135 163 C122 165 120 181 133 183 C146 185 157 177 153 169" />
            <path d="M122 191 H158 C162 191 162 204 154 204 H126 C118 204 118 218 128 218 H154" />
          </g>

          <g
            stroke={selectedSystem === 'muscular' ? bandColorVar(snapshot.systems.muscular.band) : 'var(--plate-organ-muted)'}
            strokeWidth={selectedSystem === 'muscular' ? 2.1 : 1}
            fill="none"
          >
            <path d="M88 106 Q80 128 84 154" />
            <path d="M192 106 Q200 128 196 154" />
            <path d="M107 268 Q116 302 113 338" />
            <path d="M173 268 Q164 302 167 338" />
          </g>
        </g>

        <g key={`${selectedSystem}-${snapshot.date}`}>
          {threads.map((t, idx) => {
            const startY = 64 + idx * 84;
            const startX = 148;
            const c1x = 186;
            const c2x = Math.max(196, anchor.x - 42);
            const pathD = `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${anchor.y}, ${anchor.x - 11} ${anchor.y}`;
            const strokeW = Math.min(4.8, Math.max(1.6, Math.abs(t.delta) * 0.24));
            const isPos = t.delta >= 0;
            const color = isPos ? 'var(--signal-teal)' : 'var(--signal-red)';

            return (
              <g key={t.id}>
                <path d={pathD} fill="none" stroke={color} strokeOpacity={0.14} strokeWidth={strokeW + 2} />
                <path
                  d={pathD}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  markerEnd={isPos ? 'url(#arrow-pos)' : 'url(#arrow-neg)'}
                  className="causal-thread-path"
                  style={{ animationDelay: `${idx * 40}ms` }}
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke="var(--bg-surface)"
                  strokeOpacity={0.8}
                  strokeWidth={Math.max(1.1, strokeW * 0.34)}
                  strokeDasharray="4 22"
                  className="causal-thread-pulse"
                />
                <rect x="4" y={startY - 22} width="144" height="44" rx="7" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1" />
                <rect x="4" y={startY - 22} width="4" height="44" rx="2" fill={color} />
                <text x="15" y={startY - 4} fontSize="10.5" fontWeight="600" fill="var(--ink)">
                  {formatHabitLabel(t.habitLabel)}
                </text>
                <text x="15" y={startY + 12} fontSize="9.8" fontWeight="700" fill={isPos ? 'var(--signal-teal-ink)' : 'var(--signal-red-ink)'}>
                  {t.delta >= 0 ? '+' : ''}
                  {t.delta.toFixed(1)} pts
                </text>
                <text x="140" y={startY + 12} textAnchor="end" fontSize="9" fill="var(--ink-subtle)">
                  {formatDayOffset(t.dayOffset)}
                </text>
              </g>
            );
          })}
        </g>

        {SYSTEM_ORDER.map((sysId) => {
          const pt = ANCHORS[sysId];
          const sys = snapshot.systems[sysId];
          const isSelected = sysId === selectedSystem;
          const col = bandColorVar(sys.band);
          return (
            <g
              key={sysId}
              onClick={() => onSelectSystem(sysId)}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
              <circle cx={pt.x} cy={pt.y} r={isSelected ? 9.5 : 6} fill="var(--bg-surface)" stroke={col} strokeWidth={isSelected ? 2.8 : 1.8} />
              <circle cx={pt.x} cy={pt.y} r={isSelected ? 3.5 : 2.3} fill={col} />
            </g>
          );
        })}
      </svg>
    </div>
  );

  const renderFallback2DOutside = () => (
    <div className="body-svg-wrap">
      <svg
        viewBox="0 0 280 420"
        width="100%"
        role="img"
        aria-label={`External posture and adaptation silhouette for ${snapshot.date}: posture ${Math.round(posture)}/100, muscle fullness ${Math.round(snapshot.external.muscleFullness)}/100`}
        style={{ display: 'block', height: 'auto' }}
      >
        <line x1="140" y1="18" x2="140" y2="404" stroke="var(--border-strong)" strokeDasharray="4 4" />
        <text x="148" y="28" fontSize="9.5" fill="var(--ink-subtle)">
          Plumb line
        </text>
        {baselineSnapshot && baselineSnapshot.date !== snapshot.date ? (
          <g opacity="0.32">
            <path
              d={`M ${140 + baselineTilt} 48 C ${152 + baselineTilt} 48 ${152 + baselineTilt} 74 ${140 + baselineTilt} 76 L ${138 + baselineTilt * 0.5} 120 Q 130 185 138 245 L 140 398`}
              fill="none"
              stroke="var(--ink-subtle)"
              strokeWidth="2"
              strokeDasharray="3 3"
            />
          </g>
        ) : null}
        <g transform={`translate(140, 215) scale(${fullnessScale}, 1) translate(-140, -215)`}>
          <path
            d={`M ${138 + forwardTilt} 28
                C ${152 + forwardTilt} 28 ${161 + forwardTilt} 39 ${160 + forwardTilt} 51
                L ${163 + forwardTilt} 57
                L ${158 + forwardTilt} 60
                C ${157 + forwardTilt} 67 ${152 + forwardTilt} 71 ${147 + forwardTilt * 0.9} 72
                L ${148 + forwardTilt * 0.72} 87
                C ${164 + forwardTilt * 0.45} 98 ${167 + forwardTilt * 0.25} 134 ${158} 168
                C ${154} 188 ${156} 214 ${158} 236
                C ${160} 268 ${157} 302 ${153} 332
                L ${152} 392
                L ${168} 400
                C ${170} 404 ${167} 408 ${160} 408
                L ${130} 408
                L ${128} 332
                C ${123} 302 ${123} 268 ${124} 236
                C ${119} 216 ${118} 194 ${124} 168
                C ${117 + forwardTilt * 0.25} 138 ${119 + forwardTilt * 0.45} 104 ${128 + forwardTilt * 0.72} 86
                L ${128 + forwardTilt * 0.9} 71
                C ${121 + forwardTilt} 64 ${120 + forwardTilt} 42 ${127 + forwardTilt} 33
                C ${130 + forwardTilt} 29 ${134 + forwardTilt} 28 ${138 + forwardTilt} 28 Z`}
            fill="var(--plate-figure-fill)"
            stroke={postureColor}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
        <path
          d={`M ${139 + forwardTilt} 50 Q ${131 + forwardTilt * 0.42} 130 138 236`}
          fill="none"
          stroke={postureColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx={139 + forwardTilt} cy="50" r="4.8" fill="var(--bg-surface)" stroke="var(--ink)" strokeWidth="2" />
        <text x={Math.min(204, 158 + forwardTilt)} y="45" fontSize="9.5" fontWeight="700" fill="var(--ink)">
          {forwardTilt > 3 ? `+${forwardTilt.toFixed(0)} mm drift` : 'Aligned'}
        </text>
      </svg>
    </div>
  );

  const render3DViewport = () => (
    <Suspense
      fallback={
        <div
          className="twin-3d-stage"
          style={{
            background: 'var(--bg-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--ink-subtle)',
            fontSize: '0.86rem',
          }}
        >
          Initializing 3D twin…
        </div>
      }
    >
      <BodyTwin3D
        snapshot={snapshot}
        baselineSnapshot={baselineSnapshot}
        selectedSystem={selectedSystem}
        viewMode={viewMode}
        theme={theme}
        onSelectSystem={onSelectSystem}
        onWebGLUnsupported={() => setWebglFailed(true)}
      />
    </Suspense>
  );

  return (
    <section className="plate-panel plate-entrance" aria-label="Anatomical digital twin plate">
      <div className="plate-header">
        <div>
          <h1 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            {viewMode === 'inside' ? 'Internal Physiological Plate' : 'External & Future-You Plate'}
          </h1>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {viewMode === 'inside'
              ? `Inspect 3D anatomy or pick a system to trace habits feeding ${activeSys.name.toLowerCase()}`
              : 'Posture alignment, muscular fullness, freshness & mass trajectory'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {!webglFailed ? (
            <div className="segmented-toggle" role="group" aria-label="Render dimension">
              <button
                type="button"
                className="seg-btn"
                aria-pressed={renderMode === '3d'}
                onClick={() => setRenderMode('3d')}
              >
                3D
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={renderMode === '2d'}
                onClick={() => setRenderMode('2d')}
              >
                2D
              </button>
            </div>
          ) : null}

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
      </div>

      {viewMode === 'inside' ? (
        <div className="plate-stage-causal">
          {use3D ? render3DViewport() : renderFallback2DInside()}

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
                  aria-label={`${sys.name} system: ${Math.round(sys.score)} out of 100, ${sys.band}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSystem(sysId)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <span
                      className="system-dot"
                      style={{ backgroundColor: bandColorVar(sys.band) }}
                      aria-hidden="true"
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.2 }}>
                        {sys.name}
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: bandTextColorVar(sys.band),
                          textTransform: 'capitalize',
                        }}
                      >
                        {sys.band}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {sys.trend === 'rising' ? (
                      <IconTrendUp size={14} style={{ color: 'var(--signal-teal-ink)' }} />
                    ) : sys.trend === 'falling' ? (
                      <IconTrendDown size={14} style={{ color: 'var(--signal-red-ink)' }} />
                    ) : (
                      <IconTrendFlat size={14} style={{ color: 'var(--ink-subtle)' }} />
                    )}
                    <span className="numeral" style={{ fontWeight: 700, fontSize: '1rem' }}>
                      {Math.round(sys.score)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* OUTSIDE / FUTURE-YOU VIEW */
        <div className="plate-stage">
          {use3D ? render3DViewport() : renderFallback2DOutside()}

          <div className="adaptation-rail">
            <div className="adaptation-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Posture alignment</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {Math.round(snapshot.external.postureScore)}/100
                </span>
              </div>
              <div className="adaptation-bar-track">
                <div
                  className="adaptation-bar-fill"
                  style={{
                    width: `${Math.round(snapshot.external.postureScore)}%`,
                    backgroundColor: postureColor,
                  }}
                />
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {snapshot.log.movement.sittingHours}h sitting, {snapshot.log.mind.breaksCount} breaks, and{' '}
                {snapshot.log.movement.activityType} work.
              </p>
            </div>

            <div className="adaptation-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Muscle fullness</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {Math.round(snapshot.external.muscleFullness)}/100
                </span>
              </div>
              <div className="adaptation-bar-track">
                <div
                  className="adaptation-bar-fill"
                  style={{ width: `${Math.round(snapshot.external.muscleFullness)}%` }}
                />
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Hydration ({snapshot.log.nutrition.waterLiters}L), glycogen, and strength stimulus.
              </p>
            </div>

            <div className="adaptation-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Recovery freshness</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {Math.round(snapshot.external.freshnessProxy)}/100
                </span>
              </div>
              <div className="adaptation-bar-track">
                <div
                  className="adaptation-bar-fill"
                  style={{ width: `${Math.round(snapshot.external.freshnessProxy)}%` }}
                />
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Sleep debt ({snapshot.vitals.sleepDebtHours.toFixed(1)}h), hydration, and evening screen time.
              </p>
            </div>

            <div className="adaptation-row" style={{ borderBottom: 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Mass trajectory</span>
                <span className="numeral" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {snapshot.external.weightTrendKg >= 0 ? '+' : ''}
                  {snapshot.external.weightTrendKg.toFixed(2)} kg
                </span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Estimated {snapshot.external.estimatedWeightKg.toFixed(1)} kg (lean index{' '}
                {snapshot.external.leanTrendIndex >= 0 ? '+' : ''}
                {snapshot.external.leanTrendIndex.toFixed(1)})
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
