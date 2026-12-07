import type { DailyLog, TwinDaySnapshot } from './types';

export type ExperimentRuleId =
  | 'sleep_7_5'
  | 'caffeine_before_14'
  | 'steps_8500'
  | 'breaks_6'
  | 'water_2_4';

export interface SelfExperiment {
  id: string;
  title: string;
  rule: ExperimentRuleId;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
}

export interface ExperimentEvaluation {
  experiment: SelfExperiment;
  daysTracked: number;
  daysAdherent: number;
  adherenceRate: number; // 0..1
  adherentAvgRecovery: number | null;
  nonAdherentAvgRecovery: number | null;
  effectDelta: number | null;
  confidenceNote: string;
}

export const PRESET_EXPERIMENTS: Omit<SelfExperiment, 'startDate'>[] = [
  {
    id: 'exp-caffeine',
    title: 'Caffeine cutoff before 14:00',
    rule: 'caffeine_before_14',
    durationDays: 7,
  },
  {
    id: 'exp-sleep',
    title: '7.5+ hours sleep target',
    rule: 'sleep_7_5',
    durationDays: 7,
  },
  {
    id: 'exp-breaks',
    title: '6+ movement breaks/day',
    rule: 'breaks_6',
    durationDays: 7,
  },
  {
    id: 'exp-hydration',
    title: '2.4+ L daily hydration',
    rule: 'water_2_4',
    durationDays: 7,
  },
];

function checkRule(rule: ExperimentRuleId, log: DailyLog): boolean {
  switch (rule) {
    case 'sleep_7_5':
      return log.sleep.durationHours >= 7.5;
    case 'caffeine_before_14':
      return log.nutrition.caffeineCups === 0 || log.nutrition.lastCaffeineHour <= 14.0;
    case 'steps_8500':
      return log.movement.steps >= 8500;
    case 'breaks_6':
      return log.mind.breaksCount >= 6;
    case 'water_2_4':
      return log.nutrition.waterLiters >= 2.4;
  }
}

export function evaluateExperiment(
  experiment: SelfExperiment,
  logs: DailyLog[],
  timeline: TwinDaySnapshot[],
): ExperimentEvaluation {
  const windowPairs: { log: DailyLog; snap: TwinDaySnapshot }[] = [];
  for (let i = 0; i < logs.length && i < timeline.length; i++) {
    const log = logs[i]!;
    if (log.date >= experiment.startDate && windowPairs.length < experiment.durationDays) {
      windowPairs.push({ log, snap: timeline[i]! });
    }
  }

  const daysTracked = windowPairs.length;
  const adherent = windowPairs.filter((p) => checkRule(experiment.rule, p.log));
  const nonAdherent = windowPairs.filter((p) => !checkRule(experiment.rule, p.log));

  const avgRecovery = (arr: typeof windowPairs) =>
    arr.length === 0
      ? null
      : Number((arr.reduce((s, p) => s + p.snap.vitals.recovery, 0) / arr.length).toFixed(1));

  const adherentAvgRecovery = avgRecovery(adherent);
  const nonAdherentAvgRecovery = avgRecovery(nonAdherent);

  // Compare against baseline prior to experiment if all days in window are adherent
  const preLogs = timeline.filter((s) => s.date < experiment.startDate && !s.isProjected).slice(-7);
  const preAvg =
    preLogs.length > 0
      ? Number((preLogs.reduce((s, p) => s + p.vitals.recovery, 0) / preLogs.length).toFixed(1))
      : null;

  const comparator = nonAdherentAvgRecovery ?? preAvg;
  const effectDelta =
    adherentAvgRecovery !== null && comparator !== null
      ? Number((adherentAvgRecovery - comparator).toFixed(1))
      : null;

  const confidenceNote =
    daysTracked === 0
      ? 'No logs in experiment window yet'
      : daysTracked < 7
        ? `Early signal, ${daysTracked} day${daysTracked === 1 ? '' : 's'}`
        : daysTracked < 14
          ? `Moderate signal, ${daysTracked} days`
          : `Established signal, ${daysTracked} days`;

  return {
    experiment,
    daysTracked,
    daysAdherent: adherent.length,
    adherenceRate: daysTracked > 0 ? Number((adherent.length / daysTracked).toFixed(2)) : 0,
    adherentAvgRecovery,
    nonAdherentAvgRecovery,
    effectDelta,
    confidenceNote,
  };
}
