import { describe, expect, it } from 'vitest';
import { buildSeededDemoLogs } from './demoData';
import { simulateTwinTimeline } from './engine';
import { computeHabitPatterns } from './patterns';

describe('Habit Patterns & Correlations', () => {
  it('computes bounded Pearson r, sample size, CI, and non-causal phrasing on 30-day demo', () => {
    const logs = buildSeededDemoLogs('2026-12-07');
    const timeline = simulateTwinTimeline(logs);
    const patterns = computeHabitPatterns(logs, timeline);

    expect(patterns.length).toBeGreaterThanOrEqual(6);

    const sleepRec = patterns.find((p) => p.id === 'sleep_recovery');
    expect(sleepRec).toBeDefined();
    expect(sleepRec!.sampleSize).toBe(30);
    expect(sleepRec!.r).toBeGreaterThan(0.5);
    expect(sleepRec!.ciLow).toBeLessThanOrEqual(sleepRec!.r);
    expect(sleepRec!.ciHigh).toBeGreaterThanOrEqual(sleepRec!.r);
    expect(sleepRec!.disclaimer.toLowerCase()).toContain('not');

    const sitPosture = patterns.find((p) => p.id === 'sitting_posture');
    expect(sitPosture).toBeDefined();
    expect(sitPosture!.r).toBeLessThan(-0.5);
  });

  it('handles sparse logs (< 5 days) honestly without NaN or claiming certainty', () => {
    const logs = buildSeededDemoLogs('2026-12-07').slice(0, 3);
    const timeline = simulateTwinTimeline(logs);
    const patterns = computeHabitPatterns(logs, timeline);

    for (const p of patterns) {
      expect(Number.isFinite(p.r)).toBe(true);
      expect(p.confidenceLabel).toBe('early');
    }
  });
});
