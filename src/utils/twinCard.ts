import type { SystemId, TwinDaySnapshot } from '../engine/types';
import type { ThemeMode } from '../persistence/repository';

const SYSTEM_IDS: SystemId[] = [
  'nervous',
  'cardiovascular',
  'respiratory',
  'digestive',
  'muscular',
  'skeletal',
];

/**
 * Renders a shareable 1200x630 clinical-plate PNG Twin Card on canvas and triggers download.
 */
export function downloadTwinCardPng(snapshot: TwinDaySnapshot, theme: ThemeMode): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = theme === 'dark';
  const bg = isDark ? '#0B101D' : '#F2F4F8';
  const card = isDark ? '#111829' : '#FFFFFF';
  const ink = isDark ? '#EDF1F8' : '#0F1424';
  const muted = isDark ? '#A7B3C8' : '#465066';
  const hairline = isDark ? 'rgba(237,241,248,0.16)' : 'rgba(15,20,36,0.14)';
  const teal = isDark ? '#3DD0C0' : '#0E7469';
  const amber = isDark ? '#F2C363' : '#8E5F08';
  const red = isDark ? '#F56B79' : '#B81D2F';

  // Background plate
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle plate grid
  ctx.strokeStyle = isDark ? 'rgba(237,241,248,0.04)' : 'rgba(15,20,36,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1200; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 630);
    ctx.stroke();
  }
  for (let y = 0; y < 630; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }

  // Main surface panel
  ctx.fillStyle = card;
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(40, 36, 1120, 558, 14);
  ctx.fill();
  ctx.stroke();

  // Header
  ctx.fillStyle = ink;
  ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('Bodyverse · Human Digital Twin', 76, 94);

  ctx.fillStyle = muted;
  ctx.font = '500 18px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(
    `Snapshot: ${snapshot.date}  |  ${snapshot.isProjected ? 'Projected' : 'Logged'} (±${Math.round(snapshot.uncertaintyWidth)} pts)  |  Confidence ${Math.round(snapshot.vitals.confidence * 100)}%`,
    76,
    126,
  );

  // Vitals row
  const vitals: [string, string][] = [
    ['Recovery (est.)', `${Math.round(snapshot.vitals.recovery)} / 100`],
    ['Resting HR (est.)', `${Math.round(snapshot.vitals.restingHrEst)} bpm`],
    ['HRV (est.)', `${Math.round(snapshot.vitals.hrvEst)} ms`],
    ['Sleep debt (7d)', `${snapshot.vitals.sleepDebtHours.toFixed(1)} h`],
    ['Posture score', `${Math.round(snapshot.external.postureScore)} / 100`],
  ];

  vitals.forEach(([label, val], idx) => {
    const x = 76 + idx * 212;
    ctx.fillStyle = bg;
    ctx.strokeStyle = hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, 156, 198, 96, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '500 14px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(label, x + 14, 184);

    ctx.fillStyle = ink;
    ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(val, x + 14, 228);
  });

  // 6 Systems grid
  ctx.fillStyle = ink;
  ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('Six Physiological Systems', 76, 298);

  SYSTEM_IDS.forEach((id, idx) => {
    const sys = snapshot.systems[id];
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 76 + col * 354;
    const y = 318 + row * 102;

    ctx.fillStyle = bg;
    ctx.strokeStyle = hairline;
    ctx.beginPath();
    ctx.roundRect(x, y, 338, 86, 8);
    ctx.fill();
    ctx.stroke();

    const sigColor =
      sys.band === 'thriving'
        ? teal
        : sys.band === 'strained'
          ? amber
          : sys.band === 'overloaded'
            ? red
            : muted;

    ctx.fillStyle = ink;
    ctx.font = '700 18px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(sys.name, x + 16, y + 32);

    ctx.fillStyle = sigColor;
    ctx.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`${Math.round(sys.score)}`, x + 272, y + 34);

    ctx.fillStyle = muted;
    ctx.font = '400 13px "IBM Plex Sans", system-ui, sans-serif';
    const topD = sys.topDrivers[0];
    const dLine = topD
      ? `Top driver: ${topD.habitLabel} (${topD.delta >= 0 ? '+' : ''}${topD.delta.toFixed(1)})`
      : `${sys.band} · ${sys.trend}`;
    ctx.fillText(dLine.slice(0, 44), x + 16, y + 64);
  });

  // Footer disclaimer
  ctx.fillStyle = muted;
  ctx.font = '400 13px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(
    'Non-medical simulation: estimates derived from logged daily habits and documented physiological time constants.',
    76,
    562,
  );

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bodyverse-twin-card-${snapshot.date}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}
