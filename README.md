# Bodyverse — Causal Human Digital Twin

> Understand your body as a dynamic, interconnected system: trace how daily sleep, nutrition, movement, stress, and screen habits drive six physiological systems and visible physical change over time.

## Problem

Fitness trackers and health dashboards show isolated numbers (*"6,200 steps"*, *"HRV 42 ms"*, *"Sleep 5.5 h"*) without answering two real questions:
1. **Why did this state happen across the last 2–7 days?**
2. **What would change if I had acted differently—or if I keep this up for 30 to 90 days?**

## Approach

Bodyverse models a person as a **state-space dynamical system** with fast variables ($\tau \approx 1\text{--}3$ days: `energy`, `recovery`, `hrvEst`, `restingHrEst`, `nervousLoad`, `digestiveLoad`, `hydrationBalance`) and slow variables ($\tau \approx 7\text{--}30$ days: `sleepDebtHours`, `aerobicFitness`, `muscleAnabolism`, `boneLoad`, `metabolicStrain`, `postureScore`, `leanMassProxyKg`, `fatMassProxyKg`). Every output answers *"why this value, and what would change it?"* via signed, multi-day causal chains.

## Architecture

```text
+-------------------------------------------------------------------------+
| Sensing Layer (src/engine/schema.ts, importers.ts, ai/parser.ts)       |
|  Manual 20s Log | CSV | Apple Health/Google Fit JSON | Seeded 30d Demo  |
+------------------------------------+------------------------------------+
                                     | Zod-validated DailyLog[]
                                     v
+-------------------------------------------------------------------------+
| Pure TypeScript Twin Engine (src/engine/engine.ts, config.ts)           |
|  State-Space Update -> 6 Systems + External Proxies + Causal Edges      |
|  Calibration (calibration.ts) | Patterns (patterns.ts) | N-of-1 Exp.    |
+------------------------------------+------------------------------------+
                                     | Snapshots (-30d .. +90d)
          +--------------------------+--------------------------+
          v                                                     v
+-------------------------------+             +---------------------------+
| Local Persistence (IndexedDB) |             | Clinical UI (React+Vite)  |
|  TwinRepository interface     |             |  Twin (Inside/Outside +   |
|  Export JSON / Delete-All     |             |   Living Causal Threads)  |
+-------------------------------+             |  Today | Why | What-if    |
                                              |  Patterns | Settings      |
                                              +---------------------------+
                                                            | optional
                                              +---------------------------+
                                              | AI Layer (Templates /     |
                                              | Ollama localhost:11434)   |
                                              +---------------------------+
```

## Model Assumptions & Limits

- **Not a medical device:** Outputs are deterministic mathematical estimates built on documented physiological time constants (`src/engine/config.ts`), not clinical measurements or diagnoses.
- **Confidence & uncertainty:** Projections (`+1d` to `+90d`) widen uncertainty bounds (`±sqrt(days)`). Missing wearables (`HRV`, `resting HR`, `weight`) reduce confidence honestly.
- **Correlations vs. causation:** The `Patterns` view reports Pearson $r$, sample size $n$, and Fisher-z 95% confidence intervals—explicitly labeled as observational associations, never standalone proof of causation.
- **Safety boundary:** Inputs mentioning chest pain, fainting, breathing trouble, or self-harm bypass modeling and display an immediate clinician/emergency notice.

## Run, Test & Deploy Commands

```bash
# Install dependencies
npm install

# One-command local run (dev server)
npm run dev

# Unit tests (Vitest — engine, importers, patterns, calibration, 20-sentence AI parser)
npm test

# Typecheck & Lint
npm run typecheck
npm run lint

# Production build & local preview
npm run build
npm run preview
```

### Deploy (Static SPA / PWA)
Build outputs to `dist/` with offline service worker (`public/sw.js`) and web manifest (`public/manifest.webmanifest`). Deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages) with zero backend required.

## Screenshots

| Living Causal Graph (Light, 1440px) | Living Causal Graph (Dark, 1440px) |
| :---: | :---: |
| ![Living Causal Graph Light](docs/screenshots/twin-causal-light.png) | ![Living Causal Graph Dark](docs/screenshots/twin-causal-dark.png) |

| Outside Future-You (+90d) | What-If Counterfactuals (14d) |
| :---: | :---: |
| ![Outside Future-You](docs/screenshots/twin-outside-90d.png) | ![What-If Counterfactuals](docs/screenshots/whatif-counterfactual.png) |

| Patterns & Self-Experiments | Mobile Clinical Plate (360px) |
| :---: | :---: |
| ![Patterns and Experiments](docs/screenshots/patterns-experiments.png) | ![Mobile 360px](docs/screenshots/twin-mobile-360.png) |

## Judging Criteria Mapping

| Judging Criterion | Where Bodyverse Delivers |
| :--- | :--- |
| **Problem understanding** | Shifts from raw step/calorie counting to multi-day cause-and-effect across fast & slow physiological memory. |
| **Uniqueness vs. tracker** | Living Causal Graph threads (`habit -> mechanism -> organ`), 14-day Counterfactual `What-if` timelines, and `+30/+90d` Future-You posture silhouette. |
| **Explainability** | Every system exposes score band, trend, confidence, top 3 signed drivers, plain-language reason, and `"How the twin thinks"` parameter rationales. |
| **Demo completeness** | One-click 30-day exam-season story, `< 45s` onboarding, skippable/replayable 90s Judge Tour, CSV/Health JSON import, PNG Twin card export, offline PWA. |
| **Design** | Clinical plate (`#F2F4F8` / `#0F1424`) + semantic signals (`#1FA89A`, `#E3A93B`, `#E5384B`), dual Light/Dark themes, custom 1.5px SVG icons, 0 horizontal scroll `360–1440px`. |
| **Feasibility** | Pure TypeScript engine (`0` backend needed), local-only IndexedDB, optional local Ollama/template AI layer, unit-tested math and importers. |
