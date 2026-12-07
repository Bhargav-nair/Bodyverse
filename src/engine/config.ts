export interface CoefficientSpec {
  key: string;
  label: string;
  value: number;
  unit: string;
  timeConstantDays?: number;
  rationale: string;
}

export const TWIN_CONFIG = {
  // Sleep & Recovery Time Constants
  sleepTargetHours: {
    key: 'sleepTargetHours',
    label: 'Baseline Sleep Need',
    value: 7.75,
    unit: 'hours/night',
    rationale: 'Midpoint of adult restorative sleep need (7–8.5 h) before sleep debt accumulates.',
  },
  sleepDebtDecayPerSurplusHour: {
    key: 'sleepDebtDecayPerSurplusHour',
    label: 'Sleep Debt Clearance Rate',
    value: 0.65,
    unit: 'h cleared / surplus h',
    timeConstantDays: 4,
    rationale: 'Recovery sleep clears debt sub-linearly; one long night cannot erase a full week.',
  },
  sleepDebtNaturalDecay: {
    key: 'sleepDebtNaturalDecay',
    label: 'Sleep Debt Carryover Factor',
    value: 0.86,
    unit: 'daily retention',
    timeConstantDays: 7,
    rationale: 'Unpaid sleep debt persists over roughly a 7-day rolling horizon.',
  },
  sleepRecoveryGainPerHour: {
    key: 'sleepRecoveryGainPerHour',
    label: 'Sleep Recovery Gain',
    value: 8.5,
    unit: 'pts / hour around target',
    timeConstantDays: 1.5,
    rationale: 'Each hour above or below target shifts next-day autonomic recovery sharply.',
  },
  sleepQualityWeight: {
    key: 'sleepQualityWeight',
    label: 'Sleep Architecture Quality Weight',
    value: 4.2,
    unit: 'pts / quality step',
    timeConstantDays: 1,
    rationale: 'Fragmented sleep reduces slow-wave and REM restoration even at adequate duration.',
  },

  // Caffeine, Alcohol & Circadian Timing
  caffeineCutoffHour: {
    key: 'caffeineCutoffHour',
    label: 'Caffeine Clearance Threshold',
    value: 14.0,
    unit: '24h clock hour',
    rationale: 'With a ~5–6 h half-life, caffeine after 14:00 leaves measurable adenosine blockade at bedtime.',
  },
  lateCaffeinePenaltyPerHour: {
    key: 'lateCaffeinePenaltyPerHour',
    label: 'Late Caffeine HRV/Sleep Penalty',
    value: 2.1,
    unit: 'pts / hour past 14:00',
    timeConstantDays: 1,
    rationale: 'Late caffeine elevates nocturnal sympathetic tone and suppresses deep-sleep HRV.',
  },
  alcoholPenaltyPerDrink: {
    key: 'alcoholPenaltyPerDrink',
    label: 'Alcohol Autonomic Disruption',
    value: 4.8,
    unit: 'pts / drink',
    timeConstantDays: 1.5,
    rationale: 'Ethanol fragments second-half sleep, raises resting heart rate, and slows glycogen/protein synthesis.',
  },

  // Movement, Strain & Adaptation
  consecutiveTrainingPenalty: {
    key: 'consecutiveTrainingPenalty',
    label: 'Back-to-Back High Strain Penalty',
    value: 4.5,
    unit: 'pts / consecutive day > 1',
    timeConstantDays: 2,
    rationale: 'Stacking moderate-to-hard sessions without a deload compounds peripheral and neural fatigue.',
  },
  aerobicFitnessTauDays: {
    key: 'aerobicFitnessTauDays',
    label: 'Aerobic Adaptation Time Constant',
    value: 21,
    unit: 'days (tau)',
    timeConstantDays: 21,
    rationale: 'Cardiorespiratory mitochondrial and stroke-volume adaptations build and decay over ~3 weeks.',
  },
  muscleAnabolismTauDays: {
    key: 'muscleAnabolismTauDays',
    label: 'Muscular Remodeling Time Constant',
    value: 14,
    unit: 'days (tau)',
    timeConstantDays: 14,
    rationale: 'Myofibrillar synthesis responds to mechanical tension + protein over a ~2-week window.',
  },
  boneLoadTauDays: {
    key: 'boneLoadTauDays',
    label: 'Skeletal Mechanotransduction Tau',
    value: 30,
    unit: 'days (tau)',
    timeConstantDays: 30,
    rationale: 'Bone and tendon remodeling lags muscular changes, integrating weight-bearing stimulus over ~30 days.',
  },
  cardioFitnessGain: {
    key: 'cardioFitnessGain',
    label: 'Cardio Stimulus Gain',
    value: 2.4,
    unit: 'pts / qualified session',
    rationale: 'Sustained aerobic minutes raise stroke volume and lower baseline resting heart rate.',
  },
  strengthAnabolismGain: {
    key: 'strengthAnabolismGain',
    label: 'Strength Stimulus Gain',
    value: 2.8,
    unit: 'pts / strength session',
    rationale: 'Resistance training drives net positive muscle protein balance when protein and sleep support it.',
  },

  // Nutrition & Hydration
  hydrationTargetLiters: {
    key: 'hydrationTargetLiters',
    label: 'Hydration Baseline',
    value: 2.4,
    unit: 'liters/day',
    timeConstantDays: 1,
    rationale: 'Adequate plasma volume stabilizes stroke volume, thermoregulation, and tissue fullness.',
  },
  fiberTargetGrams: {
    key: 'fiberTargetGrams',
    label: 'Daily Fiber Target',
    value: 28,
    unit: 'grams/day',
    timeConstantDays: 2,
    rationale: 'Dietary fiber supports gut motility, glycemic stability, and lower post-prandial inflammatory load.',
  },
  lateMealCutoffHour: {
    key: 'lateMealCutoffHour',
    label: 'Late Dinner Digestive Cutoff',
    value: 21.0,
    unit: '24h clock hour',
    rationale: 'Large meals within 2 hours of sleep divert splanchnic blood flow and keep nocturnal HR elevated.',
  },

  // Stress, Sedentary & Posture
  sittingPenaltyPerHourOver6: {
    key: 'sittingPenaltyPerHourOver6',
    label: 'Prolonged Sitting Posture Penalty',
    value: 1.9,
    unit: 'pts / hour > 6 h',
    timeConstantDays: 3,
    rationale: 'Unbroken sitting stiffens hip flexors, rounds thoracic posture, and lowers venous return.',
  },
  breakReliefPerBreak: {
    key: 'breakReliefPerBreak',
    label: 'Micro-Break Posture & Focus Relief',
    value: 0.75,
    unit: 'pts / break (capped)',
    timeConstantDays: 1,
    rationale: 'Brief movement breaks reset spinal loading and interrupt sympathetic stress accumulation.',
  },
  stressNervousGain: {
    key: 'stressNervousGain',
    label: 'Perceived Stress Sympathetic Load',
    value: 3.4,
    unit: 'pts / stress step > 4',
    timeConstantDays: 2,
    rationale: 'Sustained psychological stress elevates cortisol and narrows vagal HRV rebound.',
  },
  screenLatePenalty: {
    key: 'screenLatePenalty',
    label: 'High Screen Cognitive Fatigue',
    value: 1.4,
    unit: 'pts / hour > 7 h',
    timeConstantDays: 1.5,
    rationale: 'Excessive screen exposure strains visual-vestibular attention and delays evening melatonin onset.',
  },
} as const satisfies Record<string, CoefficientSpec>;

export const TWIN_CONFIG_LIST: CoefficientSpec[] = Object.values(TWIN_CONFIG);
