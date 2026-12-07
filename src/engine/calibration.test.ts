import { describe, expect, it } from 'vitest';
import { fitPersonalCalibration } from './calibration';
import { buildSeededDemoLogs } from './demoData';
import { simulateTwinTimeline } from './engine';
import { evaluateExperiment } from './experiments';

describe('Personal Calibration & Self-Experiments', () => {
  it('requires >= 7 days before fitting multipliers and bounds multipliers to [0.75, 1.25]', () => {
    const logs = buildSeededDemoLogs('2026-12-07');
    const tooShort = fitPersonalCalibration(logs.slice(0, 5));
    expect(tooShort.eligible).toBe(false);
    expect(tooShort.sleepSensitivity).toBe(1);

    const fitted = fitPersonalCalibration(logs);
    expect(fitted.eligible).toBe(true);
    expect(fitted.sampleSize).toBe(30);
    for (const val of [
      fitted.sleepSensitivity,
      fitted.caffeineSensitivity,
      fitted.stressSensitivity,
      fitted.trainingStrainSensitivity,
    ]) {
      expect(val).toBeGreaterThanOrEqual(0.75);
      expect(val).toBeLessThanOrEqual(1.25);
    }
  });

  it('evaluates a self-experiment with adherence rate, effect size, and honest confidence note', () => {
    const logs = buildSeededDemoLogs('2026-12-07');
    const timeline = simulateTwinTimeline(logs);
    const startDate = logs[24]!.date; // structured recovery phase (6 days)

    const evalRes = evaluateExperiment(
      {
        id: 'test-exp',
        title: 'Caffeine before 14:00',
        rule: 'caffeine_before_14',
        durationDays: 7,
        startDate,
      },
      logs,
      timeline,
    );

    expect(evalRes.daysTracked).toBe(6);
    expect(evalRes.adherenceRate).toBe(1);
    expect(evalRes.effectDelta).toBeGreaterThan(0);
    expect(evalRes.confidenceNote).toMatch(/early signal, 6 days/i);
  });
});
