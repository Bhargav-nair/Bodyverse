# Wearable & Sensing Layer Integration

Bodyverse decouples **sensing** (`DailyLog`) from **modeling** (`stepTwinDay` / `simulateTwinTimeline`). Any wearable or health aggregator plugs in by mapping a day's biometric and activity summary into a `DailyLog` validated by `DailyLogSchema` (`src/engine/schema.ts`).

## Adapter Contract

```ts
export interface WearableAdapter {
  readonly id: 'apple-health' | 'google-fit' | 'oura' | 'garmin' | 'whoop';
  parse(payload: unknown): Promise<DailyLog[]>;
}
```

## Field Mapping

| Wearable Signal | `DailyLog` Field | Fallback When Absent |
| :--- | :--- | :--- |
| Sleep duration & stages | `sleep.durationHours`, `sleep.quality` (1–5) | Manual entry or 7.4 h neutral estimate (lowers confidence) |
| Bedtime / wake timestamps | `sleep.bedtime`, `sleep.wake` | `23:15` / `06:45` |
| Daily steps & active minutes | `movement.steps`, `movement.activeMinutes` | Manual entry |
| Workout classification & HR zone | `movement.activityType`, `movement.sessionRpe` | Derived from active minutes |
| Overnight resting HR & RMSSD HRV | `optional.restingHrBpm`, `optional.hrvMs` | Engine predicts `restingHrEst` & `hrvEst` from state-space |
| Smart scale / body mass | `optional.weightKg` | Engine estimates weight trend from lean/fat proxy |

## Calibration & Honesty

- When `optional.hrvMs` or `optional.restingHrBpm` are present, the engine blends its state-space estimate toward the measured biometric and increases `confidence`.
- When wearables are absent, the twin remains 100% functional using behavioral logs and explicitly lowers `confidence` and widens uncertainty intervals.
- See `src/engine/importers.ts` (`parseHealthJson`) for the working Apple Health / Google Fit JSON normalization pipeline.
