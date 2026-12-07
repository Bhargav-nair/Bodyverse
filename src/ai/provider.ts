import { DailyLogSchema } from '../engine/schema';
import type { DailyLog, SystemId, TwinDaySnapshot } from '../engine/types';
import { parseFreeTextToDraft, type ParsedFreeTextResult } from './parser';
import { checkSafetyRedFlags } from './safety';

export type AiAdapterKind = 'none' | 'ollama' | 'webllm';

export interface AiStatus {
  activeAdapter: AiAdapterKind;
  ollamaAvailable: boolean;
  ollamaModel: string | null;
  webgpuSupported: boolean;
  checkedAt: string;
}

export interface TwinAskContext {
  latest: TwinDaySnapshot;
  recentDays: TwinDaySnapshot[];
}

function buildCompactContext(ctx: TwinAskContext): string {
  const { latest, recentDays } = ctx;
  const sysList = (Object.keys(latest.systems) as SystemId[])
    .map((id) => `${id}:${Math.round(latest.systems[id].score)}(${latest.systems[id].band})`)
    .join(', ');
  const recent = recentDays
    .slice(-7)
    .map(
      (s) =>
        `${s.date}: rec=${Math.round(s.vitals.recovery)}, sleep=${s.log.sleep.durationHours}h, debt=${s.vitals.sleepDebtHours}h, hrv=${Math.round(s.vitals.hrvEst)}`,
    )
    .join('\n');

  return [
    `Latest date: ${latest.date}`,
    `Vitals: recovery=${Math.round(latest.vitals.recovery)}/100, energy=${Math.round(latest.vitals.energy)}/100, rhr=${Math.round(latest.vitals.restingHrEst)}bpm, hrv=${Math.round(latest.vitals.hrvEst)}ms, sleepDebt=${latest.vitals.sleepDebtHours}h`,
    `Systems: ${sysList}`,
    `External: posture=${Math.round(latest.external.postureScore)}/100, fullness=${Math.round(latest.external.muscleFullness)}/100, freshness=${Math.round(latest.external.freshnessProxy)}/100`,
    `Top drivers today: ${latest.contributions
      .slice()
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 5)
      .map((c) => `${c.habitLabel} -> ${c.systemId} (${c.delta >= 0 ? '+' : ''}${c.delta})`)
      .join('; ')}`,
    `Recent 7d:\n${recent}`,
  ].join('\n');
}

export async function detectAiStatus(): Promise<AiStatus> {
  const webgpuSupported = typeof navigator !== 'undefined' && 'gpu' in navigator;
  let ollamaAvailable = false;
  let ollamaModel: string | null = null;

  try {
    const res = await fetch('http://localhost:11434/api/tags', {
      method: 'GET',
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      const data = (await res.json()) as { models?: { name?: string }[] };
      const first = data.models?.[0]?.name ?? null;
      if (first) {
        ollamaAvailable = true;
        ollamaModel = first;
      }
    }
  } catch {
    ollamaAvailable = false;
  }

  return {
    activeAdapter: ollamaAvailable ? 'ollama' : 'none',
    ollamaAvailable,
    ollamaModel,
    webgpuSupported,
    checkedAt: new Date().toISOString(),
  };
}

async function streamOllamaChat(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  onToken?: (partial: string) => void,
  formatJson = false,
): Promise<string> {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      model,
      stream: true,
      ...(formatJson ? { format: 'json' } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Ollama returned ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as { message?: { content?: string }; response?: string };
        const chunk = parsed.message?.content ?? parsed.response ?? '';
        if (chunk) {
          full += chunk;
          onToken?.(full);
        }
      } catch {
        // Ignore partial NDJSON frame
      }
    }
  }
  return full.trim();
}

export function answerTwinWithTemplate(question: string, ctx: TwinAskContext): string {
  const safety = checkSafetyRedFlags(question);
  if (safety.flagged && safety.message) {
    return safety.message;
  }

  const q = question.toLowerCase();
  const { latest, recentDays } = ctx;

  if (/\b(diagnos|disease|medication|pill|prescription|dosage|supplement)\b/.test(q)) {
    return 'Bodyverse models lifestyle patterns and does not provide medical diagnoses, medication, or supplement advice. Discuss clinical questions with a licensed clinician.';
  }

  if (/\b(blood\s+test|glucose|a1c|cholesterol|vitamin|cortisol\s+lab|thyroid)\b/.test(q)) {
    return 'Not enough data: Bodyverse tracks daily lifestyle logs and state-space estimates, not laboratory blood panels.';
  }

  if (/\b(sleep|debt|tired|fatigue|recovery)\b/.test(q)) {
    const topNeg = latest.contributions
      .filter((c) => c.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, 2)
      .map((c) => `${c.habitLabel} (${c.delta})`)
      .join(' and ');
    return `On ${latest.date}, recovery is ${Math.round(latest.vitals.recovery)}/100 with ${latest.vitals.sleepDebtHours.toFixed(1)} h sleep debt (HRV est. ${Math.round(latest.vitals.hrvEst)} ms). ${
      topNeg ? `Main drains: ${topNeg}.` : 'Recent sleep and hydration are supporting steady recovery.'
    }`;
  }

  if (/\b(heart|cardio|hrv|rhr|pulse)\b/.test(q)) {
    const cv = latest.systems.cardiovascular;
    return `Cardiovascular is ${Math.round(cv.score)}/100 (${cv.band}), with resting HR est. ${Math.round(latest.vitals.restingHrEst)} bpm and HRV est. ${Math.round(latest.vitals.hrvEst)} ms. ${cv.reason}`;
  }

  if (/\b(posture|back|neck|muscle|weight|outside|appearance)\b/.test(q)) {
    return `External proxies on ${latest.date}: posture ${Math.round(latest.external.postureScore)}/100, muscle fullness ${Math.round(latest.external.muscleFullness)}/100, freshness ${Math.round(latest.external.freshnessProxy)}/100, mass trend ${latest.external.weightTrendKg >= 0 ? '+' : ''}${latest.external.weightTrendKg.toFixed(2)} kg.`;
  }

  if (recentDays.length < 2) {
    return 'Not enough data across multiple days yet to compare trends; log a few more days or load the 30-day demo.';
  }

  const avgRec =
    recentDays.reduce((s, d) => s + d.vitals.recovery, 0) / Math.max(1, recentDays.length);
  return `Across your last ${recentDays.length} day(s), average recovery is ${Math.round(avgRec)}/100; today (${latest.date}) sits at ${Math.round(latest.vitals.recovery)}/100. Ask about sleep, cardiovascular/HRV, posture, or a specific system for exact drivers.`;
}

export function buildTemplateWeeklyNarrative(snapshots: TwinDaySnapshot[]): string {
  const week = snapshots.filter((s) => !s.isProjected).slice(-7);
  if (week.length === 0) {
    return 'No logged days available for a weekly narrative yet.';
  }
  const first = week[0]!;
  const last = week[week.length - 1]!;
  const avgSleep =
    week.reduce((s, d) => s + d.log.sleep.durationHours, 0) / week.length;
  const avgRec = week.reduce((s, d) => s + d.vitals.recovery, 0) / week.length;
  const deltaRec = last.vitals.recovery - first.vitals.recovery;

  return `Over the last ${week.length} logged day(s) (${first.date} to ${last.date}), sleep averaged ${avgSleep.toFixed(1)} h/night and model recovery averaged ${Math.round(avgRec)}/100 (${deltaRec >= 0 ? '+' : ''}${deltaRec.toFixed(1)} pts from start to end of week). Ending sleep debt is ${last.vitals.sleepDebtHours.toFixed(1)} h with cardiovascular at ${Math.round(last.systems.cardiovascular.score)}/100 and nervous system at ${Math.round(last.systems.nervous.score)}/100.`;
}

export async function askTwin(
  question: string,
  ctx: TwinAskContext,
  status: AiStatus,
  onToken?: (partial: string) => void,
): Promise<{ text: string; providerUsed: AiAdapterKind }> {
  const safety = checkSafetyRedFlags(question);
  if (safety.flagged && safety.message) {
    onToken?.(safety.message);
    return { text: safety.message, providerUsed: 'none' };
  }

  if (status.activeAdapter === 'ollama' && status.ollamaModel) {
    try {
      const compact = buildCompactContext(ctx);
      const sysPrompt =
        'You are Bodyverse Twin Explainer. Answer strictly using the provided engine context. Never invent numbers, never diagnose, and never advise medications or supplements. If the context does not contain enough information, reply "Not enough data". Keep it under 80 words.';
      const answer = await streamOllamaChat(
        status.ollamaModel,
        sysPrompt,
        `Context:\n${compact}\n\nQuestion: ${question}`,
        onToken,
      );
      if (answer) return { text: answer, providerUsed: 'ollama' };
    } catch {
      // Fallback transparently to template
    }
  }

  const fallback = answerTwinWithTemplate(question, ctx);
  onToken?.(fallback);
  return { text: fallback, providerUsed: 'none' };
}

export async function parseFreeTextWithAi(
  text: string,
  dateIso: string,
  status: AiStatus,
): Promise<ParsedFreeTextResult & { providerUsed: AiAdapterKind }> {
  const base = parseFreeTextToDraft(text, dateIso);
  if (base.blockedBySafety || !base.draft) {
    return { ...base, providerUsed: 'none' };
  }

  if (status.activeAdapter === 'ollama' && status.ollamaModel) {
    try {
      const jsonText = await streamOllamaChat(
        status.ollamaModel,
        'Extract a JSON DailyLog matching the schema. Keep numbers conservative. Do not invent biometrics not stated.',
        `Date: ${dateIso}\nText: ${text}\nBase template JSON: ${JSON.stringify(base.draft)}`,
        undefined,
        true,
      );
      const parsed = DailyLogSchema.safeParse(JSON.parse(jsonText) as DailyLog);
      if (parsed.success) {
        return {
          blockedBySafety: false,
          safetyMessage: null,
          draft: parsed.data,
          extractedNotes: [...base.extractedNotes, `Refined by Ollama (${status.ollamaModel})`],
          providerUsed: 'ollama',
        };
      }
    } catch {
      // Fall back cleanly to deterministic template parse
    }
  }

  return { ...base, providerUsed: 'none' };
}
