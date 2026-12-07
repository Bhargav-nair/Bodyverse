import type { CalibrationMultipliers, ConfidenceLevel, DailyLog } from './types';

export interface CalibrationReport extends CalibrationMultipliers {
  eligible: boolean;
  measuredBiometricDays: number;
  summary: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Fits bounded per-user sensitivity multipliers shrunk toward population priors (1.0).
 * Requires >= 7 logged days; shrinks strongly toward 1.0 when measured biometrics are sparse.
 */
export function fitPersonalCalibration(logs: DailyLog[]): CalibrationReport {
  const n = logs.length;
  if (n < 7) {
    return {
      sleepSensitivity: 1,
      trainingStrainSensitivity: 1,
      stressSensitivity: 1,
      caffeineSensitivity: 1,
      sampleSize: n,
      confidence: 'early',
      eligible: false,
      measuredBiometricDays: logs.filter(
        (l) => l.optional?.hrvMs !== undefined || l.optional?.restingHrBpm !== undefined,
      ).length,
      summary: `Needs at least 7 logged days for personal calibration (${n}/7 logged). Using population priors (1.00x).`,
    };
  }

  const biometricLogs = logs.filter(
    (l) => l.optional?.hrvMs !== undefined || l.optional?.restingHrBpm !== undefined,
  );
  const effectiveN = biometricLogs.length >= 7 ? biometricLogs.length : Math.floor(n * 0.5);
  const shrinkage = effectiveN / (effectiveN + 14); // 0..0.75 weight on personal data

  // Estimate personal responsiveness from logged sleep-HRV and strain-RHR slopes
  let sleepSignalSum = 0;
  let sleepWeightSum = 0;
  let caffeineSignalSum = 0;
  let caffeineWeightSum = 0;
  let stressSignalSum = 0;
  let stressWeightSum = 0;
  let strainSignalSum = 0;
  let strainWeightSum = 0;

  const meanHrv =
    biometricLogs.length > 0
      ? biometricLogs.reduce((s, l) => s + (l.optional?.hrvMs ?? 60), 0) / biometricLogs.length
      : 60;
  const meanRhr =
    biometricLogs.length > 0
      ? biometricLogs.reduce((s, l) => s + (l.optional?.restingHrBpm ?? 60), 0) / biometricLogs.length
      : 60;

  for (const log of logs) {
    const hrvDelta = log.optional?.hrvMs !== undefined ? (log.optional.hrvMs - meanHrv) / 15 : 0;
    const rhrDelta =
      log.optional?.restingHrBpm !== undefined ? (log.optional.restingHrBpm - meanRhr) / 6 : 0;

    if (log.sleep.durationHours < 6.5) {
      const expectedDrop = (7.5 - log.sleep.durationHours) * 0.4;
      const observedDrop = Math.max(0, -hrvDelta + rhrDelta * 0.6);
      sleepSignalSum += observedDrop / Math.max(0.4, expectedDrop);
      sleepWeightSum += 1;
    }

    if (log.nutrition.lastCaffeineHour >= 15.5 && log.nutrition.caffeineCups > 0) {
      const obs = Math.max(0.6, 1 + (rhrDelta - hrvDelta) * 0.25);
      caffeineSignalSum += obs;
      caffeineWeightSum += 1;
    }

    if (log.mind.stress >= 7) {
      const obs = Math.max(0.6, 1 + (rhrDelta - hrvDelta) * 0.22);
      stressSignalSum += obs;
      stressWeightSum += 1;
    }

    if (log.movement.sessionRpe >= 7 && log.movement.activeMinutes >= 35) {
      const obs = Math.max(0.6, 1 + rhrDelta * 0.2);
      strainSignalSum += obs;
      strainWeightSum += 1;
    }
  }

  const shrinkToPrior = (rawRatio: number, w: number) => {
    if (w === 0) return 1;
    const localW = shrinkage * Math.min(1, w / 5);
    return round2(clamp(1 * (1 - localW) + rawRatio * localW, 0.75, 1.25));
  };

  const sleepSensitivity = shrinkToPrior(
    sleepWeightSum > 0 ? clamp(sleepSignalSum / sleepWeightSum, 0.7, 1.35) : 1,
    sleepWeightSum,
  );
  const caffeineSensitivity = shrinkToPrior(
    caffeineWeightSum > 0 ? clamp(caffeineSignalSum / caffeineWeightSum, 0.7, 1.35) : 1,
    caffeineWeightSum,
  );
  const stressSensitivity = shrinkToPrior(
    stressWeightSum > 0 ? clamp(stressSignalSum / stressWeightSum, 0.7, 1.35) : 1,
    stressWeightSum,
  );
  const trainingStrainSensitivity = shrinkToPrior(
    strainWeightSum > 0 ? clamp(strainSignalSum / strainWeightSum, 0.7, 1.35) : 1,
    strainWeightSum,
  );

  const confidence: ConfidenceLevel =
    biometricLogs.length >= 21 ? 'high' : biometricLogs.length >= 10 ? 'moderate' : 'early';

  return {
    sleepSensitivity,
    trainingStrainSensitivity,
    stressSensitivity,
    caffeineSensitivity,
    sampleSize: n,
    confidence,
    eligible: true,
    measuredBiometricDays: biometricLogs.length,
    summary: `Calibrated from ${n} logged days (${biometricLogs.length} with measured HR/HRV), shrunk toward population priors (1.00x).`,
  };
}
