import type { ConfidenceLevel, DailyLog, TwinDaySnapshot } from './types';

export interface ScatterPoint {
  date: string;
  x: number;
  y: number;
}

export interface HabitPattern {
  id: string;
  xLabel: string;
  yLabel: string;
  r: number;
  ciLow: number;
  ciHigh: number;
  sampleSize: number;
  strength: 'strong' | 'moderate' | 'weak' | 'negligible';
  confidenceLabel: ConfidenceLevel;
  summary: string;
  disclaimer: string;
  points: ScatterPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pearsonR(points: ScatterPoint[]): number {
  const n = points.length;
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom < 1e-9) return 0;
  return clamp(num / denom, -0.999, 0.999);
}

function fisherConfidenceInterval(r: number, n: number): [number, number] {
  if (n < 5) {
    return [-1, 1];
  }
  const safeR = clamp(r, -0.98, 0.98);
  const z = 0.5 * Math.log((1 + safeR) / (1 - safeR));
  const se = 1 / Math.sqrt(Math.max(1, n - 3));
  const zLow = z - 1.96 * se;
  const zHigh = z + 1.96 * se;
  const toR = (zv: number) => Number(((Math.exp(2 * zv) - 1) / (Math.exp(2 * zv) + 1)).toFixed(2));
  return [clamp(toR(zLow), -1, 1), clamp(toR(zHigh), -1, 1)];
}

function strengthOf(r: number): HabitPattern['strength'] {
  const abs = Math.abs(r);
  if (abs >= 0.65) return 'strong';
  if (abs >= 0.35) return 'moderate';
  if (abs >= 0.15) return 'weak';
  return 'negligible';
}

function confidenceOf(n: number): ConfidenceLevel {
  if (n >= 21) return 'high';
  if (n >= 10) return 'moderate';
  return 'early';
}

interface PairSpec {
  id: string;
  xLabel: string;
  yLabel: string;
  extract: (log: DailyLog, snap: TwinDaySnapshot) => { x: number; y: number };
}

const PAIR_SPECS: PairSpec[] = [
  {
    id: 'sleep_recovery',
    xLabel: 'Sleep duration (h)',
    yLabel: 'Recovery score',
    extract: (log, snap) => ({ x: log.sleep.durationHours, y: snap.vitals.recovery }),
  },
  {
    id: 'caffeine_hrv',
    xLabel: 'Last caffeine hour',
    yLabel: 'Estimated HRV (ms)',
    extract: (log, snap) => ({ x: log.nutrition.lastCaffeineHour, y: snap.vitals.hrvEst }),
  },
  {
    id: 'sitting_posture',
    xLabel: 'Sitting hours',
    yLabel: 'Posture score',
    extract: (log, snap) => ({ x: log.movement.sittingHours, y: snap.external.postureScore }),
  },
  {
    id: 'steps_cardio',
    xLabel: 'Daily steps',
    yLabel: 'Cardiovascular score',
    extract: (log, snap) => ({ x: log.movement.steps, y: snap.systems.cardiovascular.score }),
  },
  {
    id: 'stress_nervous',
    xLabel: 'Perceived stress (1–10)',
    yLabel: 'Nervous system score',
    extract: (log, snap) => ({ x: log.mind.stress, y: snap.systems.nervous.score }),
  },
  {
    id: 'fiber_digestive',
    xLabel: 'Daily fiber (g)',
    yLabel: 'Digestive score',
    extract: (log, snap) => ({
      x: log.nutrition.meals.reduce((s, m) => s + m.fiberGrams, 0),
      y: snap.systems.digestive.score,
    }),
  },
  {
    id: 'water_fullness',
    xLabel: 'Water intake (L)',
    yLabel: 'Muscle fullness',
    extract: (log, snap) => ({ x: log.nutrition.waterLiters, y: snap.external.muscleFullness }),
  },
  {
    id: 'debt_rhr',
    xLabel: 'Sleep debt (h)',
    yLabel: 'Resting HR est. (bpm)',
    extract: (_log, snap) => ({ x: snap.vitals.sleepDebtHours, y: snap.vitals.restingHrEst }),
  },
];

export function computeHabitPatterns(
  logs: DailyLog[],
  timeline: TwinDaySnapshot[],
): HabitPattern[] {
  const n = Math.min(logs.length, timeline.length);
  const conf = confidenceOf(n);

  return PAIR_SPECS.map((spec) => {
    const points: ScatterPoint[] = [];
    for (let i = 0; i < n; i++) {
      const log = logs[i]!;
      const snap = timeline[i]!;
      const { x, y } = spec.extract(log, snap);
      points.push({ date: log.date, x: Number(x.toFixed(2)), y: Number(y.toFixed(1)) });
    }

    const rawR = pearsonR(points);
    const r = Number(rawR.toFixed(2));
    const [ciLow, ciHigh] = fisherConfidenceInterval(rawR, n);
    const strength = strengthOf(r);
    const directionWord = r >= 0 ? 'positively' : 'inversely';

    const summary =
      n < 5
        ? `Only ${n} logged day(s) so far — pattern direction is preliminary until 10+ days accumulate.`
        : strength === 'negligible'
          ? `Little linear association observed between ${spec.xLabel.toLowerCase()} and ${spec.yLabel.toLowerCase()} across ${n} days.`
          : `${spec.xLabel} moves ${directionWord} with ${spec.yLabel.toLowerCase()} (r = ${r.toFixed(2)}, n = ${n}).`;

    return {
      id: spec.id,
      xLabel: spec.xLabel,
      yLabel: spec.yLabel,
      r,
      ciLow,
      ciHigh,
      sampleSize: n,
      strength,
      confidenceLabel: conf,
      summary,
      disclaimer:
        'Observed correlation across your logs — not standalone proof of causation (confounders like exam stress often co-occur).',
      points,
    };
  }).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
}
