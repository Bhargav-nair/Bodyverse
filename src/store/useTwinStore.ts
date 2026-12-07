import { create } from 'zustand';
import { buildSeededDemoLogs } from '../engine/demoData';
import { simulateTwinTimeline } from '../engine/engine';
import type { DailyLog, SystemId, TwinDaySnapshot } from '../engine/types';
import {
  IndexedDbTwinRepository,
  type ThemeMode,
  type TwinRepository,
  type UnitSystem,
  type UserPreferences,
} from '../persistence/repository';

export type ScreenId = 'twin' | 'today' | 'why' | 'whatif' | 'patterns' | 'settings';

interface TwinStoreState {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  activeScreen: ScreenId;
  selectedSystem: SystemId;
  viewMode: 'inside' | 'outside';
  selectedDayOffset: number; // 0 = latest logged day, negative = past, positive = projected
  logs: DailyLog[];
  undoStack: DailyLog[][];
  timeline: TwinDaySnapshot[]; // logged days + 90 projected days
  preferences: UserPreferences;
  statusAnnouncement: string;

  init: (repo?: TwinRepository) => Promise<void>;
  setScreen: (screen: ScreenId) => void;
  setSelectedSystem: (system: SystemId) => void;
  setViewMode: (mode: 'inside' | 'outside') => void;
  setDayOffset: (offset: number) => void;
  loadSeededDemo: () => Promise<void>;
  upsertLog: (log: DailyLog) => Promise<void>;
  importLogs: (incoming: DailyLog[], mode: 'merge' | 'replace') => Promise<void>;
  undoLastEdit: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setUnits: (units: UnitSystem) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  deleteAllData: () => Promise<void>;
  clearError: () => void;
}

let activeRepo: TwinRepository = new IndexedDbTwinRepository();

function computeTimeline(logs: DailyLog[]): TwinDaySnapshot[] {
  if (logs.length === 0) return [];
  return simulateTwinTimeline(logs, { projectDays: 90 });
}

function getSystemDefaultTheme(): ThemeMode {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export const useTwinStore = create<TwinStoreState>((set, get) => ({
  initialized: false,
  loading: true,
  error: null,
  activeScreen: 'twin',
  selectedSystem: 'cardiovascular',
  viewMode: 'inside',
  selectedDayOffset: 0,
  logs: [],
  undoStack: [],
  timeline: [],
  preferences: {
    theme: getSystemDefaultTheme(),
    units: 'metric',
    onboardingComplete: false,
    demoMode: false,
  },
  statusAnnouncement: '',

  init: async (repo) => {
    if (repo) activeRepo = repo;
    set({ loading: true, error: null });
    try {
      const saved = await activeRepo.loadAll();
      if (saved && saved.logs.length > 0) {
        const timeline = computeTimeline(saved.logs);
        set({
          initialized: true,
          loading: false,
          logs: saved.logs,
          timeline,
          preferences: saved.preferences,
          selectedDayOffset: 0,
        });
      } else {
        // Zero-friction demo ready on first visit while keeping onboarding flag
        const seeded = buildSeededDemoLogs();
        const timeline = computeTimeline(seeded);
        const prefs: UserPreferences = saved?.preferences ?? {
          theme: getSystemDefaultTheme(),
          units: 'metric',
          onboardingComplete: true,
          demoMode: true,
        };
        await activeRepo.saveLogs(seeded);
        await activeRepo.savePreferences(prefs);
        set({
          initialized: true,
          loading: false,
          logs: seeded,
          timeline,
          preferences: prefs,
          selectedDayOffset: 0,
          statusAnnouncement: 'Loaded 30-day exam-season demo persona.',
        });
      }
    } catch (err) {
      set({
        initialized: true,
        loading: false,
        error:
          err instanceof Error
            ? `Could not read local storage (${err.message}). Using in-memory session.`
            : 'Could not read local storage. Using in-memory session.',
        logs: buildSeededDemoLogs(),
        timeline: computeTimeline(buildSeededDemoLogs()),
      });
    }
  },

  setScreen: (screen) => set({ activeScreen: screen }),
  setSelectedSystem: (system) => set({ selectedSystem: system }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setDayOffset: (offset) => set({ selectedDayOffset: offset }),

  loadSeededDemo: async () => {
    const prev = get().logs;
    const seeded = buildSeededDemoLogs();
    const timeline = computeTimeline(seeded);
    const prefs = { ...get().preferences, demoMode: true, onboardingComplete: true };
    set((s) => ({
      logs: seeded,
      timeline,
      undoStack: prev.length > 0 ? [...s.undoStack.slice(-9), prev] : s.undoStack,
      selectedDayOffset: 0,
      preferences: prefs,
      statusAnnouncement: '30-day exam-season demo persona loaded.',
    }));
    await activeRepo.saveLogs(seeded);
    await activeRepo.savePreferences(prefs);
  },

  upsertLog: async (log) => {
    const prev = get().logs;
    const exists = prev.some((l) => l.date === log.date);
    const nextLogs = (exists ? prev.map((l) => (l.date === log.date ? log : l)) : [...prev, log]).sort(
      (a, b) => a.date.localeCompare(b.date),
    );
    const timeline = computeTimeline(nextLogs);
    const prefs = { ...get().preferences, demoMode: false };
    set((s) => ({
      logs: nextLogs,
      timeline,
      undoStack: [...s.undoStack.slice(-9), prev],
      selectedDayOffset: 0,
      preferences: prefs,
      statusAnnouncement: `Updated ${log.date}; twin systems recalculated.`,
    }));
    await activeRepo.saveLogs(nextLogs);
    await activeRepo.savePreferences(prefs);
  },

  importLogs: async (incoming, mode) => {
    const prev = get().logs;
    let nextLogs: DailyLog[];
    if (mode === 'replace') {
      nextLogs = [...incoming].sort((a, b) => a.date.localeCompare(b.date));
    } else {
      const map = new Map<string, DailyLog>();
      for (const l of prev) map.set(l.date, l);
      for (const l of incoming) map.set(l.date, l);
      nextLogs = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    }
    const timeline = computeTimeline(nextLogs);
    const prefs = { ...get().preferences, demoMode: false, onboardingComplete: true };
    set((s) => ({
      logs: nextLogs,
      timeline,
      undoStack: [...s.undoStack.slice(-9), prev],
      selectedDayOffset: 0,
      preferences: prefs,
      statusAnnouncement: `Imported ${incoming.length} daily log(s).`,
    }));
    await activeRepo.saveLogs(nextLogs);
    await activeRepo.savePreferences(prefs);
  },

  undoLastEdit: async () => {
    const stack = get().undoStack;
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1]!;
    const timeline = computeTimeline(previous);
    set({
      logs: previous,
      timeline,
      undoStack: stack.slice(0, -1),
      selectedDayOffset: 0,
      statusAnnouncement: 'Reverted last log edit.',
    });
    await activeRepo.saveLogs(previous);
  },

  setTheme: async (theme) => {
    const prefs = { ...get().preferences, theme };
    set({ preferences: prefs });
    await activeRepo.savePreferences(prefs);
  },

  setUnits: async (units) => {
    const prefs = { ...get().preferences, units };
    set({ preferences: prefs });
    await activeRepo.savePreferences(prefs);
  },

  completeOnboarding: async () => {
    const prefs = { ...get().preferences, onboardingComplete: true };
    set({ preferences: prefs });
    await activeRepo.savePreferences(prefs);
  },

  deleteAllData: async () => {
    const prefs = { ...get().preferences, demoMode: false };
    set({
      logs: [],
      timeline: [],
      undoStack: [],
      selectedDayOffset: 0,
      preferences: prefs,
      statusAnnouncement: 'All local twin data erased.',
    });
    await activeRepo.deleteAll();
    await activeRepo.savePreferences(prefs);
  },

  clearError: () => set({ error: null }),
}));
