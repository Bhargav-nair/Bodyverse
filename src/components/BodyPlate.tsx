import type { ScoreBand, SystemId, TwinDaySnapshot } from '../engine/types';
import { IconTrendDown, IconTrendFlat, IconTrendUp } from './Icons';

interface BodyPlateProps {
  snapshot: TwinDaySnapshot;
  selectedSystem: SystemId;
  onSelectSystem: (id: SystemId) => void;
}

const SYSTEM_ORDER: SystemId[] = [
  'nervous',
  'respiratory',
  'cardiovascular',
  'digestive',
  'muscular',
  'skeletal',
];

const ANCHORS: Record<SystemId, { x: number; y: number; calloutX: number; calloutY: number }> = {
  nervous: { x: 140, y: 42, calloutX: 226, calloutY: 42 },
  respiratory: { x: 118, y: 126, calloutX: 40, calloutY: 114 },
  cardiovascular: { x: 146, y: 138, calloutX: 226, calloutY: 138 },
  digestive: { x: 140, y: 192, calloutX: 226, calloutY: 192 },
  muscular: { x: 93, y: 148, calloutX: 38, calloutY: 170 },
  skeletal: { x: 140, y: 244, calloutX: 40, calloutY: 244 },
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

export function BodyPlate({ snapshot, selectedSystem, onSelectSystem }: BodyPlateProps) {
  const activeSys = snapshot.systems[selectedSystem];
  const anchor = ANCHORS[selectedSystem];

  return (
    <section className="plate-panel plate-entrance" aria-label="Anatomical digital twin plate">
      <div className="plate-header">
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Internal Physiological Plate</h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Date {snapshot.date} &middot; Select any system to inspect drivers and mechanisms
          </p>
        </div>
        <span className={`band-badge band-${activeSys.band}`}>
          {activeSys.name}: {Math.round(activeSys.score)} ({activeSys.band})
        </span>
      </div>

      <div className="plate-stage">
        {/* Clinical Vector Illustration */}
        <div className="body-svg-wrap">
          <svg
            viewBox="0 0 280 440"
            width="100%"
            role="img"
            aria-label={`Human anatomical diagram with ${activeSys.name} system highlighted at score ${Math.round(activeSys.score)}`}
            style={{ display: 'block', height: 'auto' }}
          >
            {/* Calibration axis ticks on left margin */}
            <g stroke="var(--border-strong)" strokeWidth="1" opacity="0.7">
              <line x1="12" y1="26" x2="12" y2="416" />
              {[26, 90, 154, 218, 282, 346, 416].map((tickY) => (
                <line key={tickY} x1="8" y1={tickY} x2="16" y2={tickY} />
              ))}
            </g>

            {/* Human anatomical silhouette */}
            <path
              d="M140 20
                 C154 20 163 31 163 46
                 C163 59 156 69 150 74
                 L152 84
                 L192 98
                 C204 103 211 115 213 132
                 L221 215
                 C222 223 216 229 209 229
                 C203 229 199 223 197 215
                 L190 144
                 L184 144
                 L182 228
                 L188 308
                 L183 412
                 C183 420 176 424 170 424
                 C164 424 159 419 159 411
                 L154 308
                 L145 248
                 L135 248
                 L126 308
                 L121 411
                 C121 419 116 424 110 424
                 C104 424 97 420 97 412
                 L92 308
                 L98 228
                 L96 144
                 L90 144
                 L83 215
                 C81 223 77 229 71 229
                 C64 229 58 223 59 215
                 L67 132
                 C69 115 76 103 88 98
                 L128 84
                 L130 74
                 C124 69 117 59 117 46
                 C117 31 126 20 140 20 Z"
              fill="var(--plate-figure-fill)"
              stroke="var(--plate-figure-stroke)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Skeletal axis (clavicle, spine, pelvis, femur hints) */}
            <g
              stroke={
                selectedSystem === 'skeletal'
                  ? bandColorVar(snapshot.systems.skeletal.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'skeletal' ? 2.2 : 1.2}
              fill="none"
              strokeLinecap="round"
            >
              <path d="M104 97 Q140 105 176 97" />
              <line x1="140" y1="74" x2="140" y2="232" strokeDasharray="4 4" />
              <path d="M110 226 Q140 245 170 226 Q162 252 140 250 Q118 252 110 226 Z" />
              <line x1="117" y1="252" x2="112" y2="352" />
              <line x1="163" y1="252" x2="168" y2="352" />
            </g>

            {/* Nervous system (brain + vagus/spinal branch) */}
            <g
              stroke={
                selectedSystem === 'nervous'
                  ? bandColorVar(snapshot.systems.nervous.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'nervous' ? 2.2 : 1.2}
              fill="none"
            >
              <path d="M126 42 C126 30 154 30 154 42 C154 52 146 56 140 56 C134 56 126 52 126 42 Z" />
              <path d="M140 56 L140 175 M140 98 L112 118 M140 98 L168 118 M140 132 L120 152" />
            </g>

            {/* Respiratory system (trachea & lungs) */}
            <g
              stroke={
                selectedSystem === 'respiratory'
                  ? bandColorVar(snapshot.systems.respiratory.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'respiratory' ? 2.2 : 1.2}
              fill={
                selectedSystem === 'respiratory'
                  ? bandColorVar(snapshot.systems.respiratory.band)
                  : 'none'
              }
              fillOpacity={selectedSystem === 'respiratory' ? 0.16 : 0}
            >
              <line x1="140" y1="84" x2="140" y2="112" />
              <path d="M137 110 C118 106 106 124 109 148 C111 160 128 162 136 154 Z" />
              <path d="M143 110 C162 106 174 124 171 148 C169 160 152 162 144 154 Z" />
            </g>

            {/* Cardiovascular system (heart + vessels) */}
            <g
              stroke={
                selectedSystem === 'cardiovascular'
                  ? bandColorVar(snapshot.systems.cardiovascular.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'cardiovascular' ? 2.4 : 1.3}
              fill={
                selectedSystem === 'cardiovascular'
                  ? bandColorVar(snapshot.systems.cardiovascular.band)
                  : 'none'
              }
              fillOpacity={selectedSystem === 'cardiovascular' ? 0.22 : 0}
            >
              <path d="M144 126 C137 120 129 128 134 140 C139 150 150 154 155 144 C159 135 151 124 144 126 Z" />
              <path d="M144 125 L144 82 M144 148 L142 225" fill="none" />
            </g>

            {/* Digestive system */}
            <g
              stroke={
                selectedSystem === 'digestive'
                  ? bandColorVar(snapshot.systems.digestive.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'digestive' ? 2.2 : 1.2}
              fill="none"
              strokeLinecap="round"
            >
              <path d="M136 164 C124 166 122 182 134 184 C146 186 156 178 152 170" />
              <path d="M122 192 H158 C162 192 162 206 154 206 H126 C118 206 118 220 128 220 H154" />
            </g>

            {/* Muscular overlays (pectoral, deltoid, quadriceps striations) */}
            <g
              stroke={
                selectedSystem === 'muscular'
                  ? bandColorVar(snapshot.systems.muscular.band)
                  : 'var(--plate-organ-muted)'
              }
              strokeWidth={selectedSystem === 'muscular' ? 2.2 : 1.2}
              fill="none"
            >
              <path d="M88 106 Q80 128 84 154" />
              <path d="M192 106 Q200 128 196 154" />
              <path d="M106 266 Q116 300 112 338" />
              <path d="M174 266 Q164 300 168 338" />
            </g>

            {/* Active leader callout */}
            <g>
              <polyline
                points={`${anchor.x},${anchor.y} ${anchor.calloutX},${anchor.calloutY}`}
                fill="none"
                stroke={bandColorVar(activeSys.band)}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle
                cx={anchor.calloutX}
                cy={anchor.calloutY}
                r="4"
                fill={bandColorVar(activeSys.band)}
              />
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
                  {/* 22px radius hit target for >= 44px effective pointer size */}
                  <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 9 : 6.5}
                    fill="var(--bg-surface)"
                    stroke={col}
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <circle cx={pt.x} cy={pt.y} r={isSelected ? 3.5 : 2.5} fill={col} />
                </g>
              );
            })}
          </svg>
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
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-subtle)', textTransform: 'capitalize' }}>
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
    </section>
  );
}
