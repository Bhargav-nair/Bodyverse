import { describe, expect, it } from 'vitest';
import {
  createInitialTwinState,
  recomputeCounterfactual,
  simulateTwinTimeline,
  stepTwinDay,
} from './engine';
import type { DailyLog, SystemId } from './types';

function makeLog(overrides: Partial<DailyLog> = {}, date = '2026-11-01'): DailyLog {
  return {
    date,
    sleep: {
      durationHours: 7.8,
      bedtime: '23:00',
      wake: '06:48',
      quality: 4,
      ...overrides.sleep,
    },
    movement: {
      steps: 8500,
      activeMinutes: 40,
      activityType: 'cardio',
      sessionRpe: 6,
      sittingHours: 6.5,
      ...overrides.movement,
    },
    nutrition: {
      meals: overrides.nutrition?.meals ?? [
        { time: '08:30', qualityTag: 'whole', proteinGrams: 32, fiberGrams: 10, alcoholDrinks: 0 },
        { time: '13:00', qualityTag: 'balanced', proteinGrams: 38, fiberGrams: 11, alcoholDrinks: 0 },
        { time: '19:15', qualityTag: 'whole', proteinGrams: 36, fiberGrams: 10, alcoholDrinks: 0 },
      ],
      waterLiters: overrides.nutrition?.waterLiters ?? 2.5,
      caffeineCups: overrides.nutrition?.caffeineCups ?? 2,
      lastCaffeineHour: overrides.nutrition?.lastCaffeineHour ?? 11.5,
    },
    mind: {
      stress: 4,
      mood: 4,
      focusHours: 5.5,
      screenHours: 6.5,
      breaksCount: 6,
      ...overrides.mind,
    },
    optional: overrides.optional,
  };
}

describe('Twin Engine — State-Space Daily Update', () => {
  it('satisfies sleep monotonicity: more sleep within normal range never worsens recovery', () => {
    const initial = createInitialTwinState();
    const durations = [4.5, 5.5, 6.5, 7.5, 8.2, 8.8];
    const recoveries = durations.map((durationHours) => {
      const snap = stepTwinDay(initial, makeLog({ sleep: { durationHours, bedtime: '23:00', wake: '07:00', quality: 4 } }));
      return snap.vitals.recovery;
    });

    for (let i = 1; i < recoveries.length; i++) {
      expect(recoveries[i]).toBeGreaterThanOrEqual(recoveries[i - 1]!);
    }
  });

  it('accumulates sleep debt on short nights and decays it on restorative nights', () => {
    let state = createInitialTwinState();
    // 3 short nights (5.2 h)
    for (let d = 1; d <= 3; d++) {
      const snap = stepTwinDay(
        state,
        makeLog({ sleep: { durationHours: 5.2, bedtime: '01:30', wake: '06:42', quality: 2 } }, `2026-11-0${d}`),
      );
      state = snap.state;
    }
    const peakDebt = state.sleepDebtHours;
    expect(peakDebt).toBeGreaterThan(4.0);

    // 2 recovery nights (8.8 h)
    for (let d = 4; d <= 5; d++) {
      const snap = stepTwinDay(
        state,
        makeLog({ sleep: { durationHours: 8.8, bedtime: '22:15', wake: '07:03', quality: 5 } }, `2026-11-0${d}`),
      );
      state = snap.state;
    }
    expect(state.sleepDebtHours).toBeLessThan(peakDebt);
  });

  it('keeps all system scores, vitals, and confidences strictly within valid bounds even under extremes', () => {
    const extremeLow = makeLog({
      sleep: { durationHours: 1.5, bedtime: '04:00', wake: '05:30', quality: 1 },
      movement: { steps: 300, activeMinutes: 180, activityType: 'strength', sessionRpe: 10, sittingHours: 16 },
      nutrition: {
        meals: [{ time: '23:30', qualityTag: 'heavy', proteinGrams: 10, fiberGrams: 2, alcoholDrinks: 6 }],
        waterLiters: 0.3,
        caffeineCups: 8,
        lastCaffeineHour: 22.5,
      },
      mind: { stress: 10, mood: 1, focusHours: 12, screenHours: 16, breaksCount: 0 },
    });

    const extremeHigh = makeLog({
      sleep: { durationHours: 11, bedtime: '21:30', wake: '08:30', quality: 5 },
      movement: { steps: 24000, activeMinutes: 75, activityType: 'mobility', sessionRpe: 5, sittingHours: 1 },
      nutrition: {
        meals: [{ time: '12:00', qualityTag: 'whole', proteinGrams: 120, fiberGrams: 42, alcoholDrinks: 0 }],
        waterLiters: 4.0,
        caffeineCups: 1,
        lastCaffeineHour: 9,
      },
      mind: { stress: 1, mood: 5, focusHours: 4, screenHours: 2, breaksCount: 14 },
    });

    const timeline = simulateTwinTimeline([
      extremeLow,
      { ...extremeLow, date: '2026-11-02' },
      { ...extremeHigh, date: '2026-11-03' },
      { ...extremeHigh, date: '2026-11-04' },
    ], { projectDays: 14 });

    const systemIds: SystemId[] = [
      'muscular',
      'cardiovascular',
      'respiratory',
      'digestive',
      'skeletal',
      'nervous',
    ];

    for (const snap of timeline) {
      expect(snap.vitals.recovery).toBeGreaterThanOrEqual(0);
      expect(snap.vitals.recovery).toBeLessThanOrEqual(100);
      expect(snap.vitals.energy).toBeGreaterThanOrEqual(0);
      expect(snap.vitals.energy).toBeLessThanOrEqual(100);
      expect(snap.vitals.hrvEst).toBeGreaterThanOrEqual(15);
      expect(snap.vitals.hrvEst).toBeLessThanOrEqual(140);
      expect(snap.vitals.restingHrEst).toBeGreaterThanOrEqual(40);
      expect(snap.vitals.restingHrEst).toBeLessThanOrEqual(115);
      expect(snap.vitals.sleepDebtHours).toBeGreaterThanOrEqual(0);

      for (const sysId of systemIds) {
        const sys = snap.systems[sysId];
        expect(sys.score).toBeGreaterThanOrEqual(0);
        expect(sys.score).toBeLessThanOrEqual(100);
        expect(sys.confidence).toBeGreaterThanOrEqual(0);
        expect(sys.confidence).toBeLessThanOrEqual(1);
        expect(sys.topDrivers.length).toBeGreaterThan(0);
        expect(sys.topDrivers.length).toBeLessThanOrEqual(3);
        expect(sys.reason.length).toBeGreaterThan(10);
        expect(sys.whatChangesIt.length).toBeGreaterThan(10);
      }

      expect(snap.external.postureScore).toBeGreaterThanOrEqual(0);
      expect(snap.external.postureScore).toBeLessThanOrEqual(100);
      expect(snap.external.muscleFullness).toBeGreaterThanOrEqual(0);
      expect(snap.external.muscleFullness).toBeLessThanOrEqual(100);
      expect(snap.external.freshnessProxy).toBeGreaterThanOrEqual(0);
      expect(snap.external.freshnessProxy).toBeLessThanOrEqual(100);
    }
  });

  it('is strictly deterministic for identical input logs', () => {
    const logs = [
      makeLog({}, '2026-11-01'),
      makeLog({ sleep: { durationHours: 5.5, bedtime: '01:00', wake: '06:30', quality: 2 }, nutrition: { meals: [{ time: '22:15', qualityTag: 'processed', fiberGrams: 8, alcoholDrinks: 1 }], waterLiters: 1.4, caffeineCups: 4, lastCaffeineHour: 17.5 } }, '2026-11-02'),
      makeLog({ movement: { steps: 11200, activeMinutes: 55, activityType: 'strength', sessionRpe: 8, sittingHours: 5 } }, '2026-11-03'),
    ];

    const runA = simulateTwinTimeline(logs, { projectDays: 10 });
    const runB = simulateTwinTimeline(logs, { projectDays: 10 });
    expect(runA).toEqual(runB);
  });

  it('produces signed, traceable external-change proxies and counterfactual recovery improvements', () => {
    const logs = Array.from({ length: 10 }, (_, idx) => {
      const day = String(idx + 1).padStart(2, '0');
      if (idx >= 3 && idx <= 6) {
        // Exam-season crunch: short sleep, late caffeine, long sitting
        return makeLog(
          {
            sleep: { durationHours: 5.2, bedtime: '01:30', wake: '06:42', quality: 2 },
            movement: { steps: 4100, activeMinutes: 15, activityType: 'rest', sessionRpe: 3, sittingHours: 11.5 },
            nutrition: {
              meals: [{ time: '22:00', qualityTag: 'processed', proteinGrams: 40, fiberGrams: 10, alcoholDrinks: 0 }],
              waterLiters: 1.3,
              caffeineCups: 4,
              lastCaffeineHour: 18.0,
            },
            mind: { stress: 8, mood: 2, focusHours: 9.5, screenHours: 11, breaksCount: 2 },
          },
          `2026-11-${day}`,
        );
      }
      return makeLog({}, `2026-11-${day}`);
    });

    const editedDay = makeLog(
      {
        sleep: { durationHours: 8.2, bedtime: '22:45', wake: '06:57', quality: 4 },
        nutrition: {
          meals: [{ time: '19:00', qualityTag: 'whole', proteinGrams: 90, fiberGrams: 30, alcoholDrinks: 0 }],
          waterLiters: 2.8,
          caffeineCups: 2,
          lastCaffeineHour: 11.5,
        },
      },
      logs[4]!.date,
    );

    const { baseline, counterfactual, deltas } = recomputeCounterfactual(logs, 4, editedDay, 14);
    expect(baseline.length).toBe(counterfactual.length);
    // Downstream day immediately after edit should have strictly higher recovery
    expect(counterfactual[5]!.vitals.recovery).toBeGreaterThan(baseline[5]!.vitals.recovery);
    expect(deltas.nervous).toBeGreaterThan(0);
    expect(deltas.cardiovascular).toBeGreaterThan(0);
  });
});
