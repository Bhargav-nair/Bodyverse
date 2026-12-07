import type { ActivityType, DailyLog, MealQualityTag } from './types';

function addDaysIso(startIso: string, offsetDays: number): string {
  const [y, m, d] = startIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + offsetDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Deterministic 30-day "Exam-Season Crunch & Recovery" persona.
 * Designed so every curve, causal thread, and counterfactual reflects true model dynamics:
 * - Days 0..11: steady baseline
 * - Days 12..18: exam crunch (sleep debt accumulation, late caffeine, prolonged sitting, stacked RPE)
 * - Days 19..23: post-exam rebound & gentle mobility
 * - Days 24..29: structured sleep, nutrition, and training restoration
 */
export function buildSeededDemoLogs(endDateIso = '2026-12-07'): DailyLog[] {
  const startIso = addDaysIso(endDateIso, -29);
  const logs: DailyLog[] = [];

  for (let i = 0; i < 30; i++) {
    const date = addDaysIso(startIso, i);
    let sleepDuration = 7.8;
    let bedtime = '23:00';
    let wake = '06:48';
    let sleepQuality: 1 | 2 | 3 | 4 | 5 = 4;
    let steps = 8800;
    let activeMinutes = 42;
    let activityType: ActivityType = i % 3 === 0 ? 'strength' : i % 3 === 1 ? 'cardio' : 'mobility';
    let sessionRpe = activityType === 'mobility' ? 4 : 6;
    let sittingHours = 6.5;
    let mealTag: MealQualityTag = 'whole';
    let dinnerTime = '19:15';
    let fiberGrams = 30;
    let proteinGrams = 108;
    let alcoholDrinks = 0;
    let waterLiters = 2.6;
    let caffeineCups = 2;
    let lastCaffeineHour = 11.5;
    let stress = 4;
    let mood = 4;
    let focusHours = 5.5;
    let screenHours = 6.5;
    let breaksCount = 7;
    let weightKg = 72.4;
    let restingHrBpm: number | undefined = 57;
    let hrvMs: number | undefined = 68;

    if (i >= 12 && i <= 18) {
      // Exam-season crunch week
      const depth = i - 12; // 0..6
      sleepDuration = Number((6.4 - depth * 0.21).toFixed(2));
      bedtime = depth >= 3 ? '01:35' : '00:45';
      wake = '06:50';
      sleepQuality = depth >= 3 ? 2 : 3;
      steps = 4600 - depth * 220;
      sittingHours = 9.8 + depth * 0.35;
      screenHours = 9.5 + depth * 0.35;
      focusHours = 8.5 + depth * 0.25;
      breaksCount = 2;
      stress = Math.min(9, 6 + Math.floor(depth / 2));
      mood = depth >= 4 ? 2 : 3;
      caffeineCups = depth >= 2 ? 4 : 3;
      lastCaffeineHour = depth >= 2 ? 18.0 : 16.0;
      waterLiters = 1.45 - depth * 0.04;
      mealTag = depth >= 2 ? 'processed' : 'balanced';
      dinnerTime = depth >= 2 ? '22:15' : '21:10';
      fiberGrams = 13;
      proteinGrams = 68;
      // Two consecutive hard training sessions mid-crunch (days 15 and 16)
      if (i === 15 || i === 16) {
        activityType = i === 15 ? 'strength' : 'cardio';
        activeMinutes = 55;
        sessionRpe = 8;
      } else {
        activityType = 'rest';
        activeMinutes = 12;
        sessionRpe = 3;
      }
      weightKg = 72.7 + depth * 0.08;
      restingHrBpm = 61 + depth;
      hrvMs = Math.max(38, 60 - depth * 3);
    } else if (i >= 19 && i <= 23) {
      // Post-exam transition
      const p = i - 19;
      sleepDuration = Number((7.0 + p * 0.25).toFixed(2));
      bedtime = p === 0 ? '01:00' : '23:20';
      wake = '07:10';
      sleepQuality = p === 0 ? 2 : 4;
      alcoholDrinks = p === 0 ? 2 : 0;
      activityType = p % 2 === 0 ? 'mobility' : 'cardio';
      activeMinutes = 30;
      sessionRpe = 4;
      steps = 7400 + p * 400;
      sittingHours = 7.4 - p * 0.25;
      caffeineCups = 2;
      lastCaffeineHour = p === 0 ? 15.0 : 12.5;
      waterLiters = 2.2 + p * 0.1;
      mealTag = p === 0 ? 'heavy' : 'balanced';
      dinnerTime = p === 0 ? '21:45' : '19:45';
      fiberGrams = 22 + p * 2;
      proteinGrams = 88 + p * 4;
      stress = 5 - Math.min(2, Math.floor(p / 2));
      mood = 3 + (p >= 2 ? 1 : 0);
      screenHours = 6.8;
      breaksCount = 5 + p;
      weightKg = 72.9 - p * 0.08;
      restingHrBpm = 63 - p;
      hrvMs = 46 + p * 4;
    } else if (i >= 24) {
      // Structured recovery & adaptation
      const r = i - 24;
      sleepDuration = Number((7.95 + (r % 2) * 0.25).toFixed(2));
      bedtime = '22:45';
      wake = '06:50';
      sleepQuality = 5;
      activityType = r % 3 === 0 ? 'strength' : r % 3 === 1 ? 'mobility' : 'cardio';
      activeMinutes = activityType === 'mobility' ? 32 : 48;
      sessionRpe = activityType === 'mobility' ? 4 : 7;
      steps = 9600 + r * 220;
      sittingHours = 5.6;
      caffeineCups = 1;
      lastCaffeineHour = 10.5;
      waterLiters = 2.75;
      mealTag = 'whole';
      dinnerTime = '18:55';
      fiberGrams = 34;
      proteinGrams = 118;
      stress = 3;
      mood = 5;
      focusHours = 6.0;
      screenHours = 5.5;
      breaksCount = 9;
      weightKg = 72.3 - r * 0.04;
      restingHrBpm = 56 - Math.floor(r / 3);
      hrvMs = 67 + r * 2;
    } else {
      // Days 0..11 gentle natural variance
      const wave = (i % 4) - 1.5;
      sleepDuration = Number((7.75 + wave * 0.18).toFixed(2));
      steps = 8600 + (i % 3) * 750;
      restingHrBpm = 57 + (i % 2);
      hrvMs = 66 + (i % 3) * 2;
    }

    logs.push({
      date,
      sleep: {
        durationHours: sleepDuration,
        bedtime,
        wake,
        quality: sleepQuality,
      },
      movement: {
        steps,
        activeMinutes,
        activityType,
        sessionRpe,
        sittingHours: Number(sittingHours.toFixed(1)),
      },
      nutrition: {
        meals: [
          {
            time: '08:30',
            qualityTag: mealTag === 'processed' ? 'balanced' : 'whole',
            proteinGrams: Math.round(proteinGrams * 0.28),
            fiberGrams: Math.round(fiberGrams * 0.3),
            alcoholDrinks: 0,
          },
          {
            time: '13:15',
            qualityTag: mealTag,
            proteinGrams: Math.round(proteinGrams * 0.36),
            fiberGrams: Math.round(fiberGrams * 0.35),
            alcoholDrinks: 0,
          },
          {
            time: dinnerTime,
            qualityTag: mealTag,
            proteinGrams: Math.round(proteinGrams * 0.36),
            fiberGrams: Math.round(fiberGrams * 0.35),
            alcoholDrinks,
          },
        ],
        waterLiters: Number(waterLiters.toFixed(2)),
        caffeineCups,
        lastCaffeineHour,
      },
      mind: {
        stress,
        mood,
        focusHours: Number(focusHours.toFixed(1)),
        screenHours: Number(screenHours.toFixed(1)),
        breaksCount,
      },
      optional: {
        weightKg: Number(weightKg.toFixed(1)),
        restingHrBpm,
        hrvMs,
      },
    });
  }

  return logs;
}
