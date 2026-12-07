import { TWIN_CONFIG } from './config';
import type {
  CalibrationMultipliers,
  ConfidenceLevel,
  DailyLog,
  ExternalChangeOutput,
  HabitContribution,
  ScoreBand,
  SystemId,
  SystemOutput,
  TrendDirection,
  TwinDaySnapshot,
  TwinLatentState,
} from './types';

const SYSTEM_NAMES: Record<SystemId, string> = {
  muscular: 'Muscular',
  cardiovascular: 'Cardiovascular',
  respiratory: 'Respiratory',
  digestive: 'Digestive',
  skeletal: 'Skeletal',
  nervous: 'Nervous',
};

const DEFAULT_MULTIPLIERS: CalibrationMultipliers = {
  sleepSensitivity: 1,
  trainingStrainSensitivity: 1,
  stressSensitivity: 1,
  caffeineSensitivity: 1,
  sampleSize: 0,
  confidence: 'early',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseClockHour(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 12);
  const m = Number(mStr ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 12;
  return h + m / 60;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  return dt.toISOString().slice(0, 10);
}

function toBand(score: number): ScoreBand {
  if (score >= 76) return 'thriving';
  if (score >= 58) return 'steady';
  if (score >= 40) return 'strained';
  return 'overloaded';
}

function toConfidenceLabel(conf: number): ConfidenceLevel {
  if (conf >= 0.78) return 'high';
  if (conf >= 0.52) return 'moderate';
  return 'early';
}

function toTrend(delta: number): TrendDirection {
  if (delta >= 1.5) return 'rising';
  if (delta <= -1.5) return 'falling';
  return 'steady';
}

function expBlend(prev: number, target: number, tauDays: number): number {
  const alpha = 1 - Math.exp(-1 / Math.max(1, tauDays));
  return prev + alpha * (target - prev);
}

export function createInitialTwinState(initialLog?: DailyLog): TwinLatentState {
  const baselineWeight = initialLog?.optional?.weightKg ?? 72.5;
  const baselineRhr = initialLog?.optional?.restingHrBpm ?? 58;
  const baselineHrv = initialLog?.optional?.hrvMs ?? 65;

  return {
    energy: 74,
    recovery: 76,
    hrvEst: baselineHrv,
    restingHrEst: baselineRhr,
    nervousLoad: 30,
    digestiveLoad: 26,
    hydrationBalance: 74,
    sleepDebtHours: 0.4,
    aerobicFitness: 66,
    muscleAnabolism: 64,
    boneLoad: 64,
    metabolicStrain: 28,
    consecutiveTrainingDays: 0,
    weightBaselineKg: baselineWeight,
    leanMassProxyKg: Number((baselineWeight * 0.76).toFixed(2)),
    fatMassProxyKg: Number((baselineWeight * 0.24).toFixed(2)),
    postureScore: 73,
  };
}

function buildSystemReason(
  sysName: string,
  score: number,
  band: ScoreBand,
  topDrivers: HabitContribution[],
): { reason: string; whatChangesIt: string } {
  const lead = topDrivers
    .map((d) => `${d.habitLabel} (${d.delta >= 0 ? '+' : ''}${round1(d.delta)})`)
    .join(', ');

  const reason = lead
    ? `${sysName} is ${band} (${Math.round(score)}/100) driven by ${lead}.`
    : `${sysName} is ${band} (${Math.round(score)}/100) near baseline.`;

  const neg = topDrivers.find((d) => d.delta < 0);
  let whatChangesIt = 'Maintain consistent sleep timing, hydration, and balanced session intensity.';
  if (neg) {
    if (neg.habitKey.includes('sleep')) {
      whatChangesIt = 'Adding +1 h of sleep over 2 nights lowers sleep debt and restores autonomic balance.';
    } else if (neg.habitKey.includes('caffeine')) {
      whatChangesIt = 'Moving your last caffeine cup before 14:00 protects nocturnal HRV and deep sleep.';
    } else if (neg.habitKey.includes('alcohol')) {
      whatChangesIt = 'An alcohol-free evening avoids second-half sleep fragmentation and lowers nocturnal HR.';
    } else if (neg.habitKey.includes('sitting') || neg.habitKey.includes('screen')) {
      whatChangesIt = 'Adding brief movement breaks every 90 min and 15 min mobility relieves spinal stiffness.';
    } else if (neg.habitKey.includes('training') || neg.habitKey.includes('strain')) {
      whatChangesIt = 'Swapping one high-RPE day for mobility or rest lets peripheral fatigue clear.';
    } else if (neg.habitKey.includes('meal') || neg.habitKey.includes('fiber')) {
      whatChangesIt = 'Earlier dinner (< 21:00) with 28+ g fiber eases overnight digestive load.';
    } else if (neg.habitKey.includes('stress')) {
      whatChangesIt = 'Down-regulating evening cognitive load and taking daytime breaks lowers sympathetic tone.';
    } else if (neg.habitKey.includes('hydration')) {
      whatChangesIt = 'Reaching ~2.4 L water stabilizes plasma volume, tissue fullness, and alertness.';
    }
  }

  return { reason, whatChangesIt };
}

export function stepTwinDay(
  prevState: TwinLatentState,
  log: DailyLog,
  history: DailyLog[] = [],
  multipliers: CalibrationMultipliers = DEFAULT_MULTIPLIERS,
  options: { dayIndex?: number; prevSystems?: Record<SystemId, SystemOutput>; isProjected?: boolean; uncertaintyWidth?: number } = {},
): TwinDaySnapshot {
  const dayIndex = options.dayIndex ?? history.length;
  const isProjected = options.isProjected ?? false;
  const prevDay = history.length > 0 ? history[history.length - 1] : undefined;
  const twoDaysAgo = history.length > 1 ? history[history.length - 2] : undefined;

  // --- Nutrition aggregates ---
  const totalFiber = log.nutrition.meals.reduce((s, m) => s + m.fiberGrams, 0);
  const totalProtein = log.nutrition.meals.reduce((s, m) => s + (m.proteinGrams ?? 25), 0);
  const totalAlcohol = log.nutrition.meals.reduce((s, m) => s + m.alcoholDrinks, 0);
  const processedCount = log.nutrition.meals.filter(
    (m) => m.qualityTag === 'processed' || m.qualityTag === 'heavy',
  ).length;
  const wholeCount = log.nutrition.meals.filter((m) => m.qualityTag === 'whole').length;
  const latestMealHour = log.nutrition.meals.reduce(
    (maxH, m) => Math.max(maxH, parseClockHour(m.time)),
    12,
  );

  // --- Sleep & Sleep Debt (slow tau ~7d retention, sublinear clearance) ---
  const sleepDiff = log.sleep.durationHours - TWIN_CONFIG.sleepTargetHours.value;
  let nextSleepDebt = prevState.sleepDebtHours * TWIN_CONFIG.sleepDebtNaturalDecay.value;
  if (sleepDiff < 0) {
    nextSleepDebt += Math.abs(sleepDiff);
  } else {
    nextSleepDebt = Math.max(
      0,
      nextSleepDebt - sleepDiff * TWIN_CONFIG.sleepDebtDecayPerSurplusHour.value,
    );
  }
  nextSleepDebt = clamp(round1(nextSleepDebt), 0, 24);

  // --- Caffeine, Alcohol, Training Strain ---
  const lateCaffeineHours = Math.max(
    0,
    log.nutrition.lastCaffeineHour - TWIN_CONFIG.caffeineCutoffHour.value,
  );
  const caffeinePenalty =
    log.nutrition.caffeineCups > 0
      ? lateCaffeineHours *
        TWIN_CONFIG.lateCaffeinePenaltyPerHour.value *
        (0.6 + Math.min(log.nutrition.caffeineCups, 5) * 0.12) *
        multipliers.caffeineSensitivity
      : 0;

  const alcoholPenalty = totalAlcohol * TWIN_CONFIG.alcoholPenaltyPerDrink.value;

  const isHardTraining =
    (log.movement.activityType === 'strength' || log.movement.activityType === 'cardio') &&
    log.movement.activeMinutes >= 25 &&
    log.movement.sessionRpe >= 6;
  const nextConsecutiveTraining = isHardTraining ? prevState.consecutiveTrainingDays + 1 : 0;
  const consecutivePenalty =
    nextConsecutiveTraining >= 2
      ? (nextConsecutiveTraining - 1) *
        TWIN_CONFIG.consecutiveTrainingPenalty.value *
        multipliers.trainingStrainSensitivity
      : 0;

  const sessionStrain =
    (log.movement.activeMinutes / 45) *
    (log.movement.sessionRpe / 6) *
    (log.movement.activityType === 'mobility' || log.movement.activityType === 'rest' ? 0.35 : 1) *
    multipliers.trainingStrainSensitivity;

  // --- Fast state updates ---
  const sleepScoreDelta =
    sleepDiff * TWIN_CONFIG.sleepRecoveryGainPerHour.value * multipliers.sleepSensitivity;
  const sleepQualityDelta = (log.sleep.quality - 3) * TWIN_CONFIG.sleepQualityWeight.value;
  const stressExcess = Math.max(0, log.mind.stress - 4);
  const stressPenalty = stressExcess * TWIN_CONFIG.stressNervousGain.value * multipliers.stressSensitivity;
  const hydrationDiff = log.nutrition.waterLiters - TWIN_CONFIG.hydrationTargetLiters.value;
  const hydrationTarget = clamp(74 + hydrationDiff * 14 - totalAlcohol * 6, 20, 100);
  const nextHydration = clamp(expBlend(prevState.hydrationBalance, hydrationTarget, 1.3), 15, 100);

  const lateMealExcess = Math.max(0, latestMealHour - TWIN_CONFIG.lateMealCutoffHour.value);
  const digestiveTargetLoad = clamp(
    24 +
      processedCount * 11 +
      lateMealExcess * 9 +
      totalAlcohol * 8 -
      Math.min(18, (totalFiber / TWIN_CONFIG.fiberTargetGrams.value) * 14) -
      wholeCount * 4,
    5,
    96,
  );
  const nextDigestiveLoad = clamp(expBlend(prevState.digestiveLoad, digestiveTargetLoad, 1.8), 5, 96);

  const screenExcess = Math.max(0, log.mind.screenHours - 7);
  const breakBonus = Math.min(10, log.mind.breaksCount) * TWIN_CONFIG.breakReliefPerBreak.value;
  const nervousTargetLoad = clamp(
    26 +
      stressPenalty +
      nextSleepDebt * 3.1 +
      caffeinePenalty * 1.1 +
      screenExcess * TWIN_CONFIG.screenLatePenalty.value -
      breakBonus * 1.4 -
      (log.movement.activityType === 'mobility' ? 7 : 0),
    5,
    96,
  );
  const nextNervousLoad = clamp(expBlend(prevState.nervousLoad, nervousTargetLoad, 2.0), 5, 96);

  const recoveryTarget = clamp(
    75 +
      sleepScoreDelta +
      sleepQualityDelta -
      nextSleepDebt * 3.2 -
      caffeinePenalty -
      alcoholPenalty -
      consecutivePenalty -
      stressPenalty * 0.85 -
      lateMealExcess * 2.2 +
      (log.movement.activityType === 'mobility' ? 4 : 0) +
      Math.min(4, hydrationDiff * 3),
    8,
    98,
  );
  const nextRecovery = clamp(expBlend(prevState.recovery, recoveryTarget, 1.4), 5, 99);

  const energyTarget = clamp(
    0.58 * nextRecovery +
      0.22 * nextHydration +
      0.2 * (100 - nextNervousLoad) +
      (log.movement.steps >= 6500 && log.movement.steps <= 16000 ? 4 : -3) +
      (wholeCount >= 2 ? 3 : -processedCount * 2),
    8,
    99,
  );
  const nextEnergy = clamp(expBlend(prevState.energy, energyTarget, 1.2), 5, 99);

  // --- Slow state updates ---
  const cardioStimulus =
    log.movement.activityType === 'cardio' && log.movement.activeMinutes >= 20
      ? TWIN_CONFIG.cardioFitnessGain.value * Math.min(1.5, log.movement.activeMinutes / 40)
      : log.movement.steps >= 8000
        ? 0.8
        : -0.6;
  const aerobicTarget = clamp(
    prevState.aerobicFitness +
      cardioStimulus -
      (nextSleepDebt > 5 ? 0.5 : 0) -
      totalAlcohol * 0.4,
    25,
    98,
  );
  const nextAerobicFitness = clamp(
    expBlend(prevState.aerobicFitness, aerobicTarget, TWIN_CONFIG.aerobicFitnessTauDays.value * 0.25),
    25,
    98,
  );

  const proteinFactor = clamp((totalProtein - 65) / 55, -0.5, 1.2);
  const strengthStimulus =
    log.movement.activityType === 'strength' && log.movement.activeMinutes >= 25
      ? TWIN_CONFIG.strengthAnabolismGain.value * (0.7 + Math.max(0, proteinFactor) * 0.4)
      : log.movement.steps >= 7000
        ? 0.3
        : -0.4;
  const muscleTarget = clamp(
    prevState.muscleAnabolism +
      strengthStimulus * 2.2 +
      proteinFactor * 4 -
      nextSleepDebt * 0.9 -
      totalAlcohol * 1.4 -
      consecutivePenalty * 0.6,
    25,
    98,
  );
  const nextMuscleAnabolism = clamp(
    expBlend(prevState.muscleAnabolism, muscleTarget, TWIN_CONFIG.muscleAnabolismTauDays.value * 0.35),
    25,
    98,
  );

  const weightBearingStimulus =
    (log.movement.steps / 9000) * 6 +
    (log.movement.activityType === 'strength' ? 8 : log.movement.activityType === 'cardio' ? 4 : 1);
  const sittingPenalty =
    Math.max(0, log.movement.sittingHours - 6) * TWIN_CONFIG.sittingPenaltyPerHourOver6.value;
  const boneTarget = clamp(
    62 + weightBearingStimulus - sittingPenalty * 0.65 - nextSleepDebt * 0.5,
    25,
    98,
  );
  const nextBoneLoad = clamp(
    expBlend(prevState.boneLoad, boneTarget, TWIN_CONFIG.boneLoadTauDays.value * 0.3),
    25,
    98,
  );

  const metabolicTarget = clamp(
    24 +
      processedCount * 9 +
      totalAlcohol * 7 +
      sittingPenalty * 0.9 +
      nextSleepDebt * 1.8 -
      Math.min(12, log.movement.steps / 1000) -
      Math.min(10, totalFiber / 3),
    6,
    94,
  );
  const nextMetabolicStrain = clamp(expBlend(prevState.metabolicStrain, metabolicTarget, 5), 6, 94);

  // Posture slow/medium dynamics
  const postureTarget = clamp(
    78 -
      sittingPenalty * 1.45 -
      screenExcess * 1.35 +
      breakBonus * 1.35 +
      (log.movement.activityType === 'mobility' ? 9 : 0) +
      (log.movement.activityType === 'strength' ? 4 : 0) +
      (log.optional?.postureScoreHint !== undefined
        ? (log.optional.postureScoreHint - 75) * 0.4
        : 0),
    20,
    98,
  );
  const nextPostureScore = clamp(expBlend(prevState.postureScore, postureTarget, 3.2), 20, 98);

  // HRV & Resting HR estimates (blended gently toward optional measured values if present)
  const hrvTarget = clamp(
    46 +
      nextAerobicFitness * 0.34 +
      (nextRecovery - 65) * 0.38 -
      nextSleepDebt * 1.8 -
      alcoholPenalty * 1.4 -
      caffeinePenalty * 0.9,
    20,
    130,
  );
  const nextHrvEst = clamp(
    log.optional?.hrvMs !== undefined
      ? expBlend(prevState.hrvEst, (hrvTarget + log.optional.hrvMs) / 2, 1.2)
      : expBlend(prevState.hrvEst, hrvTarget, 1.5),
    15,
    140,
  );

  const rhrTarget = clamp(
    72 -
      nextAerobicFitness * 0.21 +
      nextSleepDebt * 0.65 +
      totalAlcohol * 1.6 +
      stressExcess * 0.6 +
      (nextNervousLoad - 35) * 0.12,
    42,
    105,
  );
  const nextRhrEst = clamp(
    log.optional?.restingHrBpm !== undefined
      ? expBlend(prevState.restingHrEst, (rhrTarget + log.optional.restingHrBpm) / 2, 1.2)
      : expBlend(prevState.restingHrEst, rhrTarget, 1.6),
    40,
    115,
  );

  // External lean / fat mass proxy
  const leanDeltaKg =
    (log.movement.activityType === 'strength' ? 0.018 : -0.002) +
    proteinFactor * 0.012 -
    nextSleepDebt * 0.004;
  const fatDeltaKg =
    processedCount * 0.025 +
    totalAlcohol * 0.02 -
    (log.movement.steps - 7500) / 250000 -
    (log.movement.activeMinutes / 60) * 0.018;

  const nextLeanMassKg = prevState.leanMassProxyKg + leanDeltaKg * 0.25;
  const nextFatMassKg = prevState.fatMassProxyKg + fatDeltaKg * 0.3;
  const estimatedWeightKg =
    log.optional?.weightKg !== undefined
      ? round1(expBlend(prevState.leanMassProxyKg + prevState.fatMassProxyKg, log.optional.weightKg, 1.5))
      : round1(nextLeanMassKg + nextFatMassKg);

  const nextState: TwinLatentState = {
    energy: round1(nextEnergy),
    recovery: round1(nextRecovery),
    hrvEst: round1(nextHrvEst),
    restingHrEst: round1(nextRhrEst),
    nervousLoad: round1(nextNervousLoad),
    digestiveLoad: round1(nextDigestiveLoad),
    hydrationBalance: round1(nextHydration),
    sleepDebtHours: nextSleepDebt,
    aerobicFitness: round1(nextAerobicFitness),
    muscleAnabolism: round1(nextMuscleAnabolism),
    boneLoad: round1(nextBoneLoad),
    metabolicStrain: round1(nextMetabolicStrain),
    consecutiveTrainingDays: nextConsecutiveTraining,
    weightBaselineKg: prevState.weightBaselineKg,
    leanMassProxyKg: Number(nextLeanMassKg.toFixed(3)),
    fatMassProxyKg: Number(nextFatMassKg.toFixed(3)),
    postureScore: round1(nextPostureScore),
  };

  // --- Build Signed Contributions for Causal Graph & Why Traces ---
  const contributions: HabitContribution[] = [];
  const pushContrib = (
    habitKey: string,
    habitLabel: string,
    mechanism: string,
    systemId: SystemId,
    delta: number,
    dayOffset = 0,
  ) => {
    if (Math.abs(delta) < 0.4) return;
    const sourceDate =
      dayOffset === 0
        ? log.date
        : dayOffset === -1 && prevDay
          ? prevDay.date
          : dayOffset === -2 && twoDaysAgo
            ? twoDaysAgo.date
            : addDaysIso(log.date, dayOffset);
    contributions.push({
      id: `${log.date}:${systemId}:${habitKey}:${dayOffset}`,
      habitKey,
      habitLabel,
      mechanism,
      systemId,
      delta: round1(delta),
      direction: delta >= 0 ? 'positive' : 'negative',
      dayOffset,
      sourceDate,
    });
  };

  // Sleep & Sleep Debt contributions across systems
  pushContrib(
    'sleep_duration',
    `${log.sleep.durationHours} h sleep`,
    sleepDiff >= 0
      ? 'Restorative sleep -> vagal rebound -> recovery'
      : 'Short sleep -> sleep debt -> sympathetic strain',
    'nervous',
    sleepScoreDelta * 1.15,
    0,
  );
  pushContrib(
    'sleep_duration_cv',
    `${log.sleep.durationHours} h sleep`,
    sleepDiff >= 0
      ? 'Deep sleep -> lower nocturnal HR -> vascular tone'
      : 'Sleep restriction -> elevated nocturnal HR -> CV strain',
    'cardiovascular',
    sleepScoreDelta * 0.85,
    0,
  );
  pushContrib(
    'sleep_muscle',
    `${log.sleep.durationHours} h sleep`,
    sleepDiff >= 0
      ? 'Slow-wave sleep -> GH pulse -> myofibrillar repair'
      : 'Sleep debt -> blunted protein synthesis -> slower repair',
    'muscular',
    sleepScoreDelta * 0.65,
    0,
  );

  if (prevDay && prevDay.sleep.durationHours < 7.0) {
    const prevSleepPenalty = (prevDay.sleep.durationHours - 7.5) * 4.5;
    pushContrib(
      'prior_sleep_debt',
      `Yesterday ${prevDay.sleep.durationHours} h sleep`,
      'Carryover sleep debt -> HRV suppression -> autonomic load',
      'nervous',
      prevSleepPenalty,
      -1,
    );
    pushContrib(
      'prior_sleep_debt_cv',
      `Yesterday ${prevDay.sleep.durationHours} h sleep`,
      'Unpaid sleep debt -> higher resting HR -> CV strain',
      'cardiovascular',
      prevSleepPenalty * 0.75,
      -1,
    );
  }

  if (twoDaysAgo && nextSleepDebt > 3.5) {
    pushContrib(
      'rolling_sleep_debt',
      `2-day debt (${nextSleepDebt} h)`,
      'Multi-day sleep deficit -> elevated baseline cortisol',
      'nervous',
      -Math.min(12, nextSleepDebt * 1.2),
      -2,
    );
  }

  // Caffeine & Alcohol
  if (caffeinePenalty > 0.5) {
    pushContrib(
      'late_caffeine',
      `${Math.floor(log.nutrition.lastCaffeineHour)}:00 caffeine`,
      'Adenosine blockade -> delayed slow-wave sleep -> HRV drop',
      'nervous',
      -caffeinePenalty * 1.1,
      0,
    );
    pushContrib(
      'late_caffeine_cv',
      `${Math.floor(log.nutrition.lastCaffeineHour)}:00 caffeine`,
      'Nocturnal sympathetic tone -> elevated resting HR',
      'cardiovascular',
      -caffeinePenalty * 0.85,
      0,
    );
  }

  if (totalAlcohol > 0) {
    pushContrib(
      'alcohol',
      `${totalAlcohol} alcohol drink${totalAlcohol > 1 ? 's' : ''}`,
      'Ethanol metabolism -> REM fragmentation & tachycardia',
      'cardiovascular',
      -alcoholPenalty * 1.05,
      0,
    );
    pushContrib(
      'alcohol_dig',
      `${totalAlcohol} alcohol drink${totalAlcohol > 1 ? 's' : ''}`,
      'Hepatic clearance load -> gut barrier & sleep disruption',
      'digestive',
      -alcoholPenalty * 1.15,
      0,
    );
  }

  // Movement & Training
  if (log.movement.activityType === 'strength') {
    pushContrib(
      'strength_stimulus',
      `${log.movement.activeMinutes}m strength (RPE ${log.movement.sessionRpe})`,
      'Mechanical tension -> mTOR signaling -> lean adaptation',
      'muscular',
      Math.min(14, log.movement.activeMinutes * 0.22),
      0,
    );
    pushContrib(
      'strength_bone',
      `${log.movement.activeMinutes}m resistance load`,
      'Axial loading -> osteoblast mechanotransduction',
      'skeletal',
      Math.min(12, log.movement.activeMinutes * 0.2),
      0,
    );
  } else if (log.movement.activityType === 'cardio') {
    pushContrib(
      'cardio_stimulus',
      `${log.movement.activeMinutes}m cardio (RPE ${log.movement.sessionRpe})`,
      'Aerobic flow -> mitochondrial & stroke-volume adaptation',
      'cardiovascular',
      Math.min(13, log.movement.activeMinutes * 0.24),
      0,
    );
    pushContrib(
      'cardio_resp',
      `${log.movement.activeMinutes}m aerobic ventilation`,
      'Sustained minute ventilation -> VO2 & diaphragm conditioning',
      'respiratory',
      Math.min(14, log.movement.activeMinutes * 0.26),
      0,
    );
  } else if (log.movement.activityType === 'mobility') {
    pushContrib(
      'mobility_skeletal',
      `${log.movement.activeMinutes}m mobility`,
      'End-range joint loading -> synovial nutrition & alignment',
      'skeletal',
      9,
      0,
    );
    pushContrib(
      'mobility_nervous',
      `${log.movement.activeMinutes}m mobility`,
      'Paced movement -> parasympathetic down-regulation',
      'nervous',
      6,
      0,
    );
  }

  if (consecutivePenalty > 0) {
    pushContrib(
      'consecutive_training',
      `${nextConsecutiveTraining} consecutive hard days`,
      'Stacked peripheral & CNS strain -> blunted recovery',
      'muscular',
      -consecutivePenalty * 1.15,
      -1,
    );
    pushContrib(
      'consecutive_training_cv',
      `${nextConsecutiveTraining} consecutive hard days`,
      'Sustained cardiac workload -> elevated resting HR',
      'cardiovascular',
      -consecutivePenalty * 0.9,
      -1,
    );
  }

  // Steps & Sitting & Breaks
  const stepDelta = (log.movement.steps - 7000) / 700;
  pushContrib(
    'steps_cv',
    `${log.movement.steps.toLocaleString()} steps`,
    stepDelta >= 0
      ? 'Ambulatory shear stress -> endothelial nitric oxide'
      : 'Low daily ambulation -> reduced vascular stimulus',
    'cardiovascular',
    clamp(stepDelta, -8, 10),
    0,
  );
  pushContrib(
    'steps_resp',
    `${log.movement.steps.toLocaleString()} steps`,
    stepDelta >= 0
      ? 'Daily aerobic turnover -> respiratory endurance'
      : 'Low ventilation turnover -> lower aerobic stimulus',
    'respiratory',
    clamp(stepDelta * 0.9, -7, 9),
    0,
  );
  pushContrib(
    'steps_skeletal',
    `${log.movement.steps.toLocaleString()} steps`,
    stepDelta >= 0
      ? 'Impact cycles -> trabecular bone stimulus'
      : 'Under-loading -> lower osteogenic stimulus',
    'skeletal',
    clamp(stepDelta * 0.8, -6, 8),
    0,
  );

  if (sittingPenalty > 0.5) {
    pushContrib(
      'sitting_skeletal',
      `${log.movement.sittingHours} h sitting`,
      'Prolonged flexion -> thoracic stiffness & hip tightness',
      'skeletal',
      -sittingPenalty * 1.3,
      0,
    );
    pushContrib(
      'sitting_resp',
      `${log.movement.sittingHours} h sitting`,
      'Slumped ribcage mechanics -> shallower diaphragmatic excursion',
      'respiratory',
      -sittingPenalty * 0.75,
      0,
    );
  }

  if (breakBonus > 1.5) {
    pushContrib(
      'micro_breaks',
      `${log.mind.breaksCount} movement breaks`,
      'Hourly posture resets -> venous return & spinal decompression',
      'skeletal',
      breakBonus * 0.9,
      0,
    );
    pushContrib(
      'micro_breaks_nerv',
      `${log.mind.breaksCount} movement breaks`,
      'Attention resets -> lower sympathetic drift',
      'nervous',
      breakBonus * 0.75,
      0,
    );
  }

  // Nutrition, Fiber, Hydration, Protein, Late Meal
  const fiberDelta = ((totalFiber - 22) / 14) * 9;
  pushContrib(
    'fiber_intake',
    `${Math.round(totalFiber)} g fiber`,
    fiberDelta >= 0
      ? 'Prebiotic fermentation -> SCFA & steady gut motility'
      : 'Low fiber -> slower transit & glycemic swings',
    'digestive',
    clamp(fiberDelta, -10, 12),
    0,
  );

  if (lateMealExcess > 0.2) {
    pushContrib(
      'late_meal',
      `Dinner at ${Math.floor(latestMealHour)}:${String(Math.round((latestMealHour % 1) * 60)).padStart(2, '0')}`,
      'Late splanchnic blood flow -> delayed circadian core cooling',
      'digestive',
      -lateMealExcess * 4.5,
      0,
    );
  }

  if (processedCount > 0) {
    pushContrib(
      'processed_meals',
      `${processedCount} processed/heavy meal${processedCount > 1 ? 's' : ''}`,
      'Refined glycemic load -> higher digestive & metabolic strain',
      'digestive',
      -processedCount * 5.2,
      0,
    );
  } else if (wholeCount >= 2) {
    pushContrib(
      'whole_meals',
      `${wholeCount} whole-food meals`,
      'Micronutrient & polyphenol density -> low inflammatory load',
      'digestive',
      wholeCount * 3.4,
      0,
    );
  }

  if (Math.abs(hydrationDiff) > 0.25) {
    pushContrib(
      'hydration',
      `${log.nutrition.waterLiters} L water`,
      hydrationDiff >= 0
        ? 'Optimal plasma volume -> tissue turgor & perfusion'
        : 'Mild hypohydration -> higher CV drift & lower tissue fullness',
      'muscular',
      clamp(hydrationDiff * 4.5, -9, 7),
      0,
    );
    pushContrib(
      'hydration_dig',
      `${log.nutrition.waterLiters} L water`,
      hydrationDiff >= 0
        ? 'Luminal hydration -> smooth GI motility'
        : 'Low fluid intake -> sluggish digestive transit',
      'digestive',
      clamp(hydrationDiff * 4.0, -8, 6),
      0,
    );
  }

  if (Math.abs(proteinFactor) > 0.15) {
    pushContrib(
      'protein_intake',
      `${Math.round(totalProtein)} g protein`,
      proteinFactor >= 0
        ? 'Essential amino acids -> positive muscle protein balance'
        : 'Sub-optimal protein -> limited tissue remodeling',
      'muscular',
      proteinFactor * 7.5,
      0,
    );
  }

  // Stress & Screen
  if (stressPenalty > 1) {
    pushContrib(
      'stress_load',
      `Stress ${log.mind.stress}/10`,
      'HPA-axis cortisol -> reduced vagal HRV recovery',
      'nervous',
      -stressPenalty * 1.15,
      0,
    );
  } else if (log.mind.stress <= 3) {
    pushContrib(
      'calm_baseline',
      `Low stress (${log.mind.stress}/10)`,
      'Parasympathetic dominance -> strong vagal tone',
      'nervous',
      5.5,
      0,
    );
  }

  if (screenExcess > 0.5) {
    pushContrib(
      'screen_load',
      `${log.mind.screenHours} h screen`,
      'Sustained blue-light & cognitive load -> visual-neural fatigue',
      'nervous',
      -screenExcess * 1.5,
      0,
    );
  }

  // --- Compute Six System Scores ---
  const rawSystemScores: Record<SystemId, number> = {
    muscular: clamp(
      0.5 * nextMuscleAnabolism +
        0.3 * nextRecovery +
        0.2 * nextHydration -
        consecutivePenalty * 0.7 -
        sessionStrain * 2.2,
      8,
      98,
    ),
    cardiovascular: clamp(
      0.42 * nextAerobicFitness +
        0.34 * nextRecovery +
        0.24 * clamp((nextHrvEst - 30) * 1.1, 15, 98) -
        alcoholPenalty * 0.6 -
        caffeinePenalty * 0.5,
      8,
      98,
    ),
    respiratory: clamp(
      0.55 * nextAerobicFitness +
        0.25 * clamp(55 + (log.movement.steps - 6000) / 140, 25, 95) +
        0.2 * nextPostureScore -
        sittingPenalty * 0.35,
      10,
      98,
    ),
    digestive: clamp(100 - nextDigestiveLoad, 8, 98),
    skeletal: clamp(0.55 * nextBoneLoad + 0.45 * nextPostureScore, 10, 98),
    nervous: clamp(0.52 * (100 - nextNervousLoad) + 0.48 * nextRecovery, 8, 98),
  };

  // Confidence calculation
  const optionalSignalsCount =
    (log.optional?.restingHrBpm !== undefined ? 1 : 0) +
    (log.optional?.hrvMs !== undefined ? 1 : 0) +
    (log.optional?.weightKg !== undefined ? 1 : 0);
  const historyBoost = Math.min(0.22, (history.length / 21) * 0.22);
  const projectionPenalty = isProjected ? Math.min(0.42, (options.uncertaintyWidth ?? 6) / 38) : 0;
  const baseConfidence = clamp(
    0.58 + historyBoost + optionalSignalsCount * 0.065 - projectionPenalty,
    0.25,
    0.96,
  );

  const systems = {} as Record<SystemId, SystemOutput>;
  const allSystemIds: SystemId[] = [
    'muscular',
    'cardiovascular',
    'respiratory',
    'digestive',
    'skeletal',
    'nervous',
  ];

  for (const sysId of allSystemIds) {
    const score = round1(rawSystemScores[sysId]);
    const band = toBand(score);
    const prevScore = options.prevSystems?.[sysId]?.score ?? score;
    const trend = toTrend(score - prevScore);
    const sysDrivers = contributions
      .filter((c) => c.systemId === sysId)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 3);

    const { reason, whatChangesIt } = buildSystemReason(
      SYSTEM_NAMES[sysId],
      score,
      band,
      sysDrivers,
    );
    const sysConf = round1(clamp(baseConfidence - (sysId === 'skeletal' ? 0.05 : 0), 0.25, 0.95) * 100) / 100;

    systems[sysId] = {
      id: sysId,
      name: SYSTEM_NAMES[sysId],
      score,
      band,
      trend,
      topDrivers: sysDrivers,
      reason,
      whatChangesIt,
      confidence: sysConf,
      confidenceLabel: toConfidenceLabel(sysConf),
    };
  }

  // --- External Physical Change Output ---
  const muscleFullness = clamp(
    round1(
      0.42 * nextHydration +
        0.38 * nextMuscleAnabolism +
        0.2 * (log.movement.activityType === 'strength' ? 88 : 66),
    ),
    15,
    98,
  );
  const freshnessProxy = clamp(
    round1(
      0.45 * nextRecovery +
        0.3 * nextHydration +
        0.25 * clamp(92 - nextSleepDebt * 6 - screenExcess * 3 - totalAlcohol * 8, 15, 98),
    ),
    12,
    98,
  );

  const externalDrivers = [...contributions]
    .filter((c) =>
      ['strength_stimulus', 'protein_intake', 'hydration', 'sitting_skeletal', 'mobility_skeletal', 'sleep_duration', 'micro_breaks'].includes(
        c.habitKey,
      ),
    )
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);

  const weightTrendKg = Number((estimatedWeightKg - prevState.weightBaselineKg).toFixed(2));
  const leanTrendIndex = round1(clamp((nextLeanMassKg - prevState.weightBaselineKg * 0.76) * 8, -10, 10));
  const fatTrendIndex = round1(clamp((nextFatMassKg - prevState.weightBaselineKg * 0.24) * 8, -10, 10));

  const external: ExternalChangeOutput = {
    weightTrendKg,
    estimatedWeightKg,
    leanTrendIndex,
    fatTrendIndex,
    postureScore: round1(nextPostureScore),
    muscleFullness,
    freshnessProxy,
    drivers: externalDrivers,
    reason: `Posture (${Math.round(nextPostureScore)}/100) reflects ${log.movement.sittingHours} h sitting and ${log.mind.breaksCount} breaks; fullness & freshness track hydration (${log.nutrition.waterLiters} L) and ${log.sleep.durationHours} h sleep.`,
  };

  return {
    date: log.date,
    dayIndex,
    log,
    state: nextState,
    vitals: {
      recovery: round1(nextRecovery),
      restingHrEst: round1(nextRhrEst),
      hrvEst: round1(nextHrvEst),
      energy: round1(nextEnergy),
      sleepDebtHours: nextSleepDebt,
      confidence: Number(baseConfidence.toFixed(2)),
    },
    systems,
    external,
    contributions,
    uncertaintyWidth: options.uncertaintyWidth ?? (isProjected ? 8 : 3),
    isProjected,
  };
}

function buildProjectedLog(recentLogs: DailyLog[], futureDate: string): DailyLog {
  const window = recentLogs.slice(-7);
  const count = Math.max(1, window.length);
  const avg = (fn: (l: DailyLog) => number) =>
    window.reduce((s, l) => s + fn(l), 0) / count;

  const latest = recentLogs[recentLogs.length - 1]!;
  return {
    date: futureDate,
    sleep: {
      durationHours: Number(avg((l) => l.sleep.durationHours).toFixed(2)),
      bedtime: latest.sleep.bedtime,
      wake: latest.sleep.wake,
      quality: Math.round(avg((l) => l.sleep.quality)) as 1 | 2 | 3 | 4 | 5,
    },
    movement: {
      steps: Math.round(avg((l) => l.movement.steps)),
      activeMinutes: Math.round(avg((l) => l.movement.activeMinutes)),
      activityType: latest.movement.activityType,
      sessionRpe: Number(avg((l) => l.movement.sessionRpe).toFixed(1)),
      sittingHours: Number(avg((l) => l.movement.sittingHours).toFixed(1)),
    },
    nutrition: {
      meals: latest.nutrition.meals.map((m) => ({ ...m, alcoholDrinks: 0 })),
      waterLiters: Number(avg((l) => l.nutrition.waterLiters).toFixed(2)),
      caffeineCups: Math.round(avg((l) => l.nutrition.caffeineCups)),
      lastCaffeineHour: Number(avg((l) => l.nutrition.lastCaffeineHour).toFixed(1)),
    },
    mind: {
      stress: Number(avg((l) => l.mind.stress).toFixed(1)),
      mood: Number(avg((l) => l.mind.mood).toFixed(1)),
      focusHours: Number(avg((l) => l.mind.focusHours).toFixed(1)),
      screenHours: Number(avg((l) => l.mind.screenHours).toFixed(1)),
      breaksCount: Math.round(avg((l) => l.mind.breaksCount)),
    },
  };
}

export function simulateTwinTimeline(
  logs: DailyLog[],
  options: { projectDays?: number; multipliers?: CalibrationMultipliers } = {},
): TwinDaySnapshot[] {
  if (logs.length === 0) return [];
  const sortedLogs = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const multipliers = options.multipliers ?? DEFAULT_MULTIPLIERS;
  const projectDays = options.projectDays ?? 0;

  let state = createInitialTwinState(sortedLogs[0]);
  const snapshots: TwinDaySnapshot[] = [];

  for (let i = 0; i < sortedLogs.length; i++) {
    const log = sortedLogs[i]!;
    const prevSystems = snapshots[i - 1]?.systems;
    const snap = stepTwinDay(state, log, sortedLogs.slice(0, i), multipliers, {
      dayIndex: i,
      prevSystems,
      isProjected: false,
      uncertaintyWidth: log.optional?.hrvMs !== undefined ? 2.5 : 4.5,
    });
    snapshots.push(snap);
    state = snap.state;
  }

  const lastDate = sortedLogs[sortedLogs.length - 1]!.date;
  const rollingLogs = [...sortedLogs];
  for (let p = 1; p <= projectDays; p++) {
    const futureDate = addDaysIso(lastDate, p);
    const projLog = buildProjectedLog(rollingLogs, futureDate);
    const uncertainty = Math.min(24, 5 + Math.sqrt(p) * 2.1);
    const snap = stepTwinDay(
      state,
      projLog,
      rollingLogs,
      multipliers,
      {
        dayIndex: sortedLogs.length - 1 + p,
        prevSystems: snapshots[snapshots.length - 1]?.systems,
        isProjected: true,
        uncertaintyWidth: round1(uncertainty),
      },
    );
    snapshots.push(snap);
    rollingLogs.push(projLog);
    state = snap.state;
  }

  return snapshots;
}

export function recomputeCounterfactual(
  logs: DailyLog[],
  editIndex: number,
  editedLog: DailyLog,
  horizonDays = 14,
  multipliers: CalibrationMultipliers = DEFAULT_MULTIPLIERS,
): {
  baseline: TwinDaySnapshot[];
  counterfactual: TwinDaySnapshot[];
  deltas: Record<SystemId, number>;
} {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const clampedIdx = clamp(editIndex, 0, Math.max(0, sorted.length - 1));
  const alteredLogs = sorted.map((l, idx) => (idx === clampedIdx ? editedLog : l));

  const neededExtra = Math.max(0, clampedIdx + horizonDays - (sorted.length - 1));
  const baseline = simulateTwinTimeline(sorted, { projectDays: neededExtra, multipliers });
  const counterfactual = simulateTwinTimeline(alteredLogs, { projectDays: neededExtra, multipliers });

  const endIdx = Math.min(baseline.length - 1, clampedIdx + Math.min(horizonDays, 7));
  const baseEnd = baseline[endIdx]!;
  const cfEnd = counterfactual[endIdx]!;

  const systemIds: SystemId[] = [
    'muscular',
    'cardiovascular',
    'respiratory',
    'digestive',
    'skeletal',
    'nervous',
  ];

  const deltas = {} as Record<SystemId, number>;
  for (const id of systemIds) {
    deltas[id] = round1(cfEnd.systems[id].score - baseEnd.systems[id].score);
  }

  return { baseline, counterfactual, deltas };
}
