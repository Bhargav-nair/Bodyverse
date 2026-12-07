import { z } from 'zod';

export const ActivityTypeSchema = z.enum(['strength', 'cardio', 'mobility', 'rest']);
export const MealQualityTagSchema = z.enum(['whole', 'balanced', 'processed', 'heavy']);

export const MealEntrySchema = z.object({
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM time'),
  qualityTag: MealQualityTagSchema,
  proteinGrams: z.number().min(0).max(250).optional(),
  carbsGrams: z.number().min(0).max(400).optional(),
  fatGrams: z.number().min(0).max(200).optional(),
  fiberGrams: z.number().min(0).max(120),
  alcoholDrinks: z.number().min(0).max(15),
});

export const DailyLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date'),
  sleep: z.object({
    durationHours: z.number().min(0).max(16),
    bedtime: z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM'),
    wake: z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM'),
    quality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  }),
  movement: z.object({
    steps: z.number().int().min(0).max(80000),
    activeMinutes: z.number().min(0).max(480),
    activityType: ActivityTypeSchema,
    sessionRpe: z.number().min(1).max(10),
    sittingHours: z.number().min(0).max(20),
  }),
  nutrition: z.object({
    meals: z.array(MealEntrySchema).min(1).max(12),
    waterLiters: z.number().min(0).max(10),
    caffeineCups: z.number().min(0).max(15),
    lastCaffeineHour: z.number().min(0).max(23.9),
  }),
  mind: z.object({
    stress: z.number().min(1).max(10),
    mood: z.number().min(1).max(5),
    focusHours: z.number().min(0).max(16),
    screenHours: z.number().min(0).max(20),
    breaksCount: z.number().int().min(0).max(40),
  }),
  optional: z
    .object({
      weightKg: z.number().min(30).max(250).optional(),
      waistCm: z.number().min(45).max(180).optional(),
      restingHrBpm: z.number().min(30).max(150).optional(),
      hrvMs: z.number().min(5).max(220).optional(),
      postureScoreHint: z.number().min(0).max(100).optional(),
    })
    .optional(),
});

export const DailyLogArraySchema = z.array(DailyLogSchema);
