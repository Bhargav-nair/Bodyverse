import { describe, expect, it } from 'vitest';
import { buildSeededDemoLogs } from './demoData';
import { simulateTwinTimeline } from './engine';
import { parseHealthJson, parseLogsCsv } from './importers';

describe('Seeded Persona & Importers', () => {
  it('builds a 30-day exam-season story where sleep debt erodes recovery mid-month then rebounds', () => {
    const logs = buildSeededDemoLogs('2026-12-07');
    expect(logs).toHaveLength(30);

    const timeline = simulateTwinTimeline(logs);
    const baseline = timeline[10]!;
    const examPeak = timeline[18]!;
    const recovered = timeline[29]!;

    expect(examPeak.vitals.sleepDebtHours).toBeGreaterThan(baseline.vitals.sleepDebtHours + 3);
    expect(examPeak.vitals.recovery).toBeLessThan(baseline.vitals.recovery - 12);
    expect(recovered.vitals.recovery).toBeGreaterThan(examPeak.vitals.recovery + 12);
  });

  it('parses valid CSV logs and rejects CSV missing date column with clear error', () => {
    const csv = [
      'date,sleepHours,sleepQuality,steps,activeMinutes,activityType,sessionRpe,sittingHours,waterLiters,caffeineCups,lastCaffeineHour,stress,mood',
      '2026-12-05,7.6,4,9200,45,strength,7,6.0,2.5,2,11.5,4,4',
      '2026-12-06,5.4,2,4200,15,rest,3,10.5,1.4,4,17.5,8,2',
    ].join('\n');

    const res = parseLogsCsv(csv);
    expect(res.logs).toHaveLength(2);
    expect(res.logs[0]!.movement.activityType).toBe('strength');
    expect(res.logs[1]!.sleep.durationHours).toBe(5.4);

    expect(() => parseLogsCsv('steps,sleepHours\n5000,7')).toThrow(/date/i);
  });

  it('parses Apple Health / Google Fit style daily JSON summaries', () => {
    const json = JSON.stringify([
      {
        date: '2026-12-01',
        stepCount: 10420,
        sleepMinutes: 465,
        activeMinutes: 48,
        restingHeartRate: 56,
        hrv: 71,
        weightKg: 72.1,
      },
    ]);

    const res = parseHealthJson(json);
    expect(res.logs).toHaveLength(1);
    expect(res.logs[0]!.sleep.durationHours).toBe(7.75);
    expect(res.logs[0]!.optional?.restingHrBpm).toBe(56);
    expect(res.warnings.length).toBeGreaterThan(0);
  });
});
