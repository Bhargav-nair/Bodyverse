export type ActivityType = 'strength' | 'cardio' | 'mobility' | 'rest';

export type MealQualityTag = 'whole' | 'balanced' | 'processed' | 'heavy';

export type SystemId =
  | 'muscular'
  | 'cardiovascular'
  | 'respiratory'
  | 'digestive'
  | 'skeletal'
  | 'nervous';

export type ScoreBand = 'thriving' | 'steady' | 'strained' | 'overloaded';
export type TrendDirection = 'rising' | 'steady' | 'falling';
export type ConfidenceLevel = 'high' | 'moderate' | 'early';

export interface MealEntry {
  time: string; // HH:MM
  qualityTag: MealQualityTag;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
  fiberGrams: number;
  alcoholDrinks: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  sleep: {
    durationHours: number;
    bedtime: string; // HH:MM
    wake: string; // HH:MM
    quality: 1 | 2 | 3 | 4 | 5;
  };
  movement: {
    steps: number;
    activeMinutes: number;
    activityType: ActivityType;
    sessionRpe: number; // 1-10
    sittingHours: number;
  };
  nutrition: {
    meals: MealEntry[];
    waterLiters: number;
    caffeineCups: number;
    lastCaffeineHour: number; // 0-23.9
  };
  mind: {
    stress: number; // 1-10
    mood: number; // 1-5
    focusHours: number;
    screenHours: number;
    breaksCount: number;
  };
  optional?: {
    weightKg?: number;
    waistCm?: number;
    restingHrBpm?: number;
    hrvMs?: number;
    postureScoreHint?: number;
  };
}

export interface TwinLatentState {
  // Fast variables (tau 1-3 days)
  energy: number; // 0-100
  recovery: number; // 0-100
  hrvEst: number; // ms
  restingHrEst: number; // bpm
  nervousLoad: number; // 0-100
  digestiveLoad: number; // 0-100
  hydrationBalance: number; // 0-100

  // Slow variables (tau 7-35 days)
  sleepDebtHours: number; // 0-24
  aerobicFitness: number; // 0-100
  muscleAnabolism: number; // 0-100
  boneLoad: number; // 0-100
  metabolicStrain: number; // 0-100
  consecutiveTrainingDays: number;

  // External physical state proxies
  weightBaselineKg: number;
  leanMassProxyKg: number;
  fatMassProxyKg: number;
  postureScore: number; // 0-100
}

export interface HabitContribution {
  id: string;
  habitKey: string;
  habitLabel: string;
  mechanism: string;
  systemId: SystemId;
  delta: number; // signed impact on system score (-30..+30)
  direction: 'positive' | 'negative';
  dayOffset: number; // 0 = same day, -1 = yesterday, -2 = 2 days ago
  sourceDate: string;
}

export interface SystemOutput {
  id: SystemId;
  name: string;
  score: number; // 0-100
  band: ScoreBand;
  trend: TrendDirection;
  topDrivers: HabitContribution[]; // up to 3, sorted by |delta| desc
  reason: string; // plain language: why this value + what would change it
  whatChangesIt: string;
  confidence: number; // 0-1
  confidenceLabel: ConfidenceLevel;
}

export interface ExternalChangeOutput {
  weightTrendKg: number; // delta vs initial baseline
  estimatedWeightKg: number;
  leanTrendIndex: number; // signed -10..+10
  fatTrendIndex: number; // signed -10..+10
  postureScore: number; // 0-100
  muscleFullness: number; // 0-100 (glycogen + hydration + strength stimulus)
  freshnessProxy: number; // 0-100 (sleep + hydration + low late screen/caffeine)
  drivers: HabitContribution[];
  reason: string;
}

export interface TwinVitals {
  recovery: number;
  restingHrEst: number;
  hrvEst: number;
  energy: number;
  sleepDebtHours: number;
  confidence: number;
}

export interface TwinDaySnapshot {
  date: string;
  dayIndex: number;
  log: DailyLog;
  state: TwinLatentState;
  vitals: TwinVitals;
  systems: Record<SystemId, SystemOutput>;
  external: ExternalChangeOutput;
  contributions: HabitContribution[]; // full list for causal graph & Why traces
  uncertaintyWidth: number; // +/- points for future or sparse logs
  isProjected: boolean;
}

export interface CalibrationMultipliers {
  sleepSensitivity: number; // 0.7 - 1.3
  trainingStrainSensitivity: number; // 0.7 - 1.3
  stressSensitivity: number; // 0.7 - 1.3
  caffeineSensitivity: number; // 0.7 - 1.3
  sampleSize: number;
  confidence: ConfidenceLevel;
}
