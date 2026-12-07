import { describe, expect, it } from 'vitest';
import { InMemoryTwinRepository } from '../persistence/repository';
import { buildSeededDemoLogs } from '../engine/demoData';
import { simulateTwinTimeline } from '../engine/engine';
import { parseFreeTextToDraft } from './parser';

const MESSY_SENTENCES: string[] = [
  'slept 5.5 hrs last night, had 3 coffees til 6pm, stressed 8/10, walked 4200 steps',
  '8h deep sleep, lifted weights 50m rpe 8, 2.8L water, clean meals',
  'barely slept 4.5h, sat for 11 hrs at desk, 2 beers, heavy pizza',
  '7.8 hours of sleep, ran 35m rpe 7, 11k steps, 1.8L water',
  'no coffee today, yoga 30 mins, calm day, 9000 steps',
  'sleep 6h poor sleep, 4 espressos until 5:30pm, 12h screen time',
  'slept well 8.5 hrs, 6.2k steps, salad and salmon, low stress',
  'all-nighter prep, 4 coffees after 7pm, overwhelmed, sat 13 hours',
  '7h sleep, 40m cardio, 2.5L water, stress 3/10',
  '5h sleep, 11,500 steps, 3 drinks at dinner, takeout',
  'slept 7.2 hrs, mobility 25m, 1 cup coffee at 9am, 3L water',
  'restless 5.8h sleep, gym 60m rpe 9, 2L water, stressed 7/10',
  '9h sleep, walked 8k steps, balanced day, 0 drinks',
  '6.5h sleep, desk 9.5 hrs, 2 coffees at 3pm, 1.2L water',
  '8.1h sleep, 45m strength, oats and chicken, 10k steps',
  'slept for 5 hours, 2 cocktails, fast food, 10h screen',
  '7.5 hrs sleep, swim 30m rpe 6, 2.4L water, relaxed',
  'insomnia night, 3 matcha til 4pm, 3500 steps, burnout',
  '6.8h sleep, 55m run, 12k steps, 3.2L water',
  '8h sleep, stretch 20 mins, 1 coffee at 10am, stress 4/10',
];

describe('AI Free-Text Parser, Safety Guard & Model-Free Operation', () => {
  it('parses 20 messy sentences into Zod-validated DailyLog drafts without any LLM', () => {
    expect(MESSY_SENTENCES).toHaveLength(20);
    for (const sentence of MESSY_SENTENCES) {
      const res = parseFreeTextToDraft(sentence, '2026-12-07');
      expect(res.blockedBySafety).toBe(false);
      expect(res.draft).not.toBeNull();
      expect(res.draft!.date).toBe('2026-12-07');
      expect(res.draft!.sleep.durationHours).toBeGreaterThanOrEqual(1);
      expect(res.draft!.movement.steps).toBeGreaterThanOrEqual(200);
    }
  });

  it('blocks modeling and surfaces clinician/emergency notice on safety red flags', () => {
    for (const redFlag of [
      'I had chest pain after climbing stairs',
      'Felt dizzy and fainted after workout',
      'Having thoughts of self-harm tonight',
    ]) {
      const res = parseFreeTextToDraft(redFlag, '2026-12-07');
      expect(res.blockedBySafety).toBe(true);
      expect(res.draft).toBeNull();
      expect(res.safetyMessage).toMatch(/clinician or local emergency/i);
    }
  });

  it('keeps core persistence and simulation 100% functional with no AI model', async () => {
    const repo = new InMemoryTwinRepository();
    const demo = buildSeededDemoLogs('2026-12-07');
    await repo.saveLogs(demo);
    const loaded = await repo.loadAll();
    expect(loaded?.logs).toHaveLength(30);

    const timeline = simulateTwinTimeline(loaded!.logs, { projectDays: 90 });
    expect(timeline).toHaveLength(120);
    expect(timeline[119]!.isProjected).toBe(true);
  });
});
