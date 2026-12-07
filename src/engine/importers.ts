import { DailyLogArraySchema, DailyLogSchema } from './schema';
import type { ActivityType, DailyLog, MealQualityTag } from './types';

export interface ImportResult {
  logs: DailyLog[];
  warnings: string[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeActivity(raw: string | undefined): ActivityType {
  const val = (raw ?? '').trim().toLowerCase();
  if (val.includes('strength') || val.includes('lift') || val.includes('resist')) return 'strength';
  if (val.includes('cardio') || val.includes('run') || val.includes('cycle') || val.includes('swim')) {
    return 'cardio';
  }
  if (val.includes('mobil') || val.includes('yoga') || val.includes('stretch')) return 'mobility';
  return 'rest';
}

function normalizeMealTag(raw: string | undefined): MealQualityTag {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'whole' || val === 'balanced' || val === 'processed' || val === 'heavy') return val;
  return 'balanced';
}

/**
 * Parse CSV with header row.
 * Supported headers (case-insensitive):
 * date, sleepHours, sleepQuality, bedtime, wake, steps, activeMinutes, activityType,
 * sessionRpe, sittingHours, waterLiters, caffeineCups, lastCaffeineHour,
 * stress, mood, focusHours, screenHours, breaksCount, mealQuality, fiberGrams, proteinGrams, alcoholDrinks,
 * weightKg, restingHrBpm, hrvMs
 */
export function parseLogsCsv(csvText: string): ImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }

  const headers = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
  const dateIdx = headers.indexOf('date');
  if (dateIdx === -1) {
    throw new Error('CSV header is missing the required "date" column (YYYY-MM-DD).');
  }

  const logs: DailyLog[] = [];
  const warnings: string[] = [];

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cells = lines[rowIdx]!.split(',').map((c) => c.trim());
    const get = (key: string) => {
      const idx = headers.indexOf(key.toLowerCase());
      return idx >= 0 ? cells[idx] : undefined;
    };
    const num = (key: string, fallback: number) => {
      const raw = get(key);
      if (raw === undefined || raw === '') return fallback;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const optNum = (key: string) => {
      const raw = get(key);
      if (raw === undefined || raw === '') return undefined;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : undefined;
    };

    const date = get('date') ?? '';
    const sleepHours = clamp(num('sleepHours', 7.5), 0, 16);
    const qualityRaw = Math.round(clamp(num('sleepQuality', 3), 1, 5)) as 1 | 2 | 3 | 4 | 5;

    const candidate: DailyLog = {
      date,
      sleep: {
        durationHours: sleepHours,
        bedtime: get('bedtime') || '23:15',
        wake: get('wake') || '06:45',
        quality: qualityRaw,
      },
      movement: {
        steps: Math.round(clamp(num('steps', 7000), 0, 80000)),
        activeMinutes: clamp(num('activeMinutes', 30), 0, 480),
        activityType: normalizeActivity(get('activityType')),
        sessionRpe: clamp(num('sessionRpe', 5), 1, 10),
        sittingHours: clamp(num('sittingHours', 7), 0, 20),
      },
      nutrition: {
        meals: [
          {
            time: get('dinnerTime') || '19:30',
            qualityTag: normalizeMealTag(get('mealQuality')),
            proteinGrams: optNum('proteinGrams') ?? 85,
            fiberGrams: clamp(num('fiberGrams', 22), 0, 120),
            alcoholDrinks: clamp(num('alcoholDrinks', 0), 0, 15),
          },
        ],
        waterLiters: clamp(num('waterLiters', 2.0), 0, 10),
        caffeineCups: clamp(num('caffeineCups', 1), 0, 15),
        lastCaffeineHour: clamp(num('lastCaffeineHour', 12), 0, 23.9),
      },
      mind: {
        stress: clamp(num('stress', 5), 1, 10),
        mood: clamp(num('mood', 3), 1, 5),
        focusHours: clamp(num('focusHours', 5), 0, 16),
        screenHours: clamp(num('screenHours', 6.5), 0, 20),
        breaksCount: Math.round(clamp(num('breaksCount', 5), 0, 40)),
      },
      optional: {
        weightKg: optNum('weightKg'),
        restingHrBpm: optNum('restingHrBpm'),
        hrvMs: optNum('hrvMs'),
      },
    };

    const parsed = DailyLogSchema.safeParse(candidate);
    if (!parsed.success) {
      warnings.push(`Row ${rowIdx + 1} skipped: ${parsed.error.issues[0]?.message ?? 'invalid format'}`);
      continue;
    }
    logs.push(parsed.data);
  }

  if (logs.length === 0) {
    throw new Error('No valid daily rows found in CSV. Check that dates use YYYY-MM-DD format.');
  }

  return {
    logs: logs.sort((a, b) => a.date.localeCompare(b.date)),
    warnings,
  };
}

/**
 * Parse either native Bodyverse JSON export OR Apple Health / Google Fit style daily export JSON.
 */
export function parseHealthJson(jsonText: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('Could not parse JSON file. Ensure the file contains valid JSON.');
  }

  // Case 1: Native Bodyverse export object { logs: [...] } or direct DailyLog[]
  const maybeLogs =
    Array.isArray(raw) ? raw : typeof raw === 'object' && raw !== null && 'logs' in raw ? (raw as { logs: unknown }).logs : null;
  if (maybeLogs) {
    const direct = DailyLogArraySchema.safeParse(maybeLogs);
    if (direct.success) {
      return {
        logs: [...direct.data].sort((a, b) => a.date.localeCompare(b.date)),
        warnings: [],
      };
    }
  }

  // Case 2: Apple Health / Google Fit simplified daily summary array:
  // e.g. [{ date, stepCount|steps, sleepMinutes|sleepHours, activeMinutes, restingHeartRate|restingHrBpm, hrv|hrvMs, weightKg }]
  const records: Record<string, unknown>[] = Array.isArray(raw)
    ? (raw as Record<string, unknown>[])
    : typeof raw === 'object' && raw !== null && 'days' in raw && Array.isArray((raw as { days: unknown }).days)
      ? ((raw as { days: unknown[] }).days as Record<string, unknown>[])
      : typeof raw === 'object' && raw !== null && 'data' in raw && Array.isArray((raw as { data: unknown }).data)
        ? ((raw as { data: unknown[] }).data as Record<string, unknown>[])
        : [];

  if (records.length === 0) {
    throw new Error(
      'Unrecognized JSON structure. Provide Bodyverse logs JSON or an Apple Health / Google Fit daily array with date fields.',
    );
  }

  const warnings: string[] = [];
  const logs: DailyLog[] = [];

  for (let i = 0; i < records.length; i++) {
    const rec = records[i]!;
    const dateVal = String(rec.date ?? rec.startDate ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      warnings.push(`Entry ${i + 1} skipped: missing YYYY-MM-DD date.`);
      continue;
    }

    const sleepHours =
      typeof rec.sleepHours === 'number'
        ? rec.sleepHours
        : typeof rec.sleepMinutes === 'number'
          ? Number((rec.sleepMinutes / 60).toFixed(2))
          : 7.4;

    const steps =
      typeof rec.steps === 'number'
        ? rec.steps
        : typeof rec.stepCount === 'number'
          ? rec.stepCount
          : 7500;

    const activeMinutes = typeof rec.activeMinutes === 'number' ? rec.activeMinutes : 30;
    const restingHrBpm =
      typeof rec.restingHrBpm === 'number'
        ? rec.restingHrBpm
        : typeof rec.restingHeartRate === 'number'
          ? rec.restingHeartRate
          : undefined;
    const hrvMs = typeof rec.hrvMs === 'number' ? rec.hrvMs : typeof rec.hrv === 'number' ? rec.hrv : undefined;
    const weightKg = typeof rec.weightKg === 'number' ? rec.weightKg : undefined;

    const mapped: DailyLog = {
      date: dateVal,
      sleep: {
        durationHours: clamp(sleepHours, 0, 16),
        bedtime: '23:15',
        wake: '06:45',
        quality: sleepHours >= 7.5 ? 4 : sleepHours >= 6 ? 3 : 2,
      },
      movement: {
        steps: Math.round(clamp(steps, 0, 80000)),
        activeMinutes: clamp(activeMinutes, 0, 480),
        activityType: normalizeActivity(typeof rec.workoutType === 'string' ? rec.workoutType : activeMinutes >= 35 ? 'cardio' : 'rest'),
        sessionRpe: activeMinutes >= 40 ? 6 : 4,
        sittingHours: typeof rec.sittingHours === 'number' ? clamp(rec.sittingHours, 0, 20) : 7,
      },
      nutrition: {
        meals: [{ time: '19:30', qualityTag: 'balanced', fiberGrams: 22, alcoholDrinks: 0, proteinGrams: 85 }],
        waterLiters: typeof rec.waterLiters === 'number' ? clamp(rec.waterLiters, 0, 10) : 2.1,
        caffeineCups: typeof rec.caffeineCups === 'number' ? clamp(rec.caffeineCups, 0, 15) : 1,
        lastCaffeineHour: typeof rec.lastCaffeineHour === 'number' ? clamp(rec.lastCaffeineHour, 0, 23.9) : 12,
      },
      mind: {
        stress: typeof rec.stress === 'number' ? clamp(rec.stress, 1, 10) : 5,
        mood: typeof rec.mood === 'number' ? clamp(rec.mood, 1, 5) : 3,
        focusHours: 5,
        screenHours: 6.5,
        breaksCount: 5,
      },
      optional: {
        weightKg,
        restingHrBpm,
        hrvMs,
      },
    };

    const validated = DailyLogSchema.safeParse(mapped);
    if (validated.success) {
      logs.push(validated.data);
    } else {
      warnings.push(`Entry ${dateVal} skipped: invalid numeric bounds.`);
    }
  }

  if (logs.length === 0) {
    throw new Error('No valid entries could be imported from the JSON file.');
  }

  warnings.push('Imported wearable summary; nutrition & stress defaulted to neutral baselines until edited.');

  return {
    logs: logs.sort((a, b) => a.date.localeCompare(b.date)),
    warnings,
  };
}
