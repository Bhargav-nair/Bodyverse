import type { DailyLog } from '../engine/types';
import { DailyLogArraySchema } from '../engine/schema';

export type UnitSystem = 'metric' | 'imperial';
export type ThemeMode = 'light' | 'dark';

export interface UserPreferences {
  theme: ThemeMode;
  units: UnitSystem;
  onboardingComplete: boolean;
  demoMode: boolean;
}

export interface PersistedPayload {
  version: 1;
  logs: DailyLog[];
  preferences: UserPreferences;
  updatedAt: string;
}

export interface TwinRepository {
  loadAll(): Promise<PersistedPayload | null>;
  saveLogs(logs: DailyLog[]): Promise<void>;
  savePreferences(preferences: UserPreferences): Promise<void>;
  deleteAll(): Promise<void>;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  units: 'metric',
  onboardingComplete: false,
  demoMode: false,
};

const DB_NAME = 'bodyverse-twin-db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const KEY_PAYLOAD = 'primary';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export class IndexedDbTwinRepository implements TwinRepository {
  private async readRaw(): Promise<PersistedPayload | null> {
    if (typeof indexedDB === 'undefined') return null;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(KEY_PAYLOAD);
      req.onsuccess = () => resolve((req.result as PersistedPayload | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read from IndexedDB'));
    });
  }

  private async writeRaw(payload: PersistedPayload): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, KEY_PAYLOAD);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to write to IndexedDB'));
    });
  }

  async loadAll(): Promise<PersistedPayload | null> {
    const raw = await this.readRaw();
    if (!raw) return null;
    const parsedLogs = DailyLogArraySchema.safeParse(raw.logs);
    return {
      version: 1,
      logs: parsedLogs.success ? parsedLogs.data : [],
      preferences: { ...DEFAULT_PREFERENCES, ...raw.preferences },
      updatedAt: raw.updatedAt ?? new Date().toISOString(),
    };
  }

  async saveLogs(logs: DailyLog[]): Promise<void> {
    const current = (await this.readRaw()) ?? {
      version: 1 as const,
      logs: [],
      preferences: DEFAULT_PREFERENCES,
      updatedAt: new Date().toISOString(),
    };
    await this.writeRaw({
      ...current,
      logs,
      updatedAt: new Date().toISOString(),
    });
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    const current = (await this.readRaw()) ?? {
      version: 1 as const,
      logs: [],
      preferences: DEFAULT_PREFERENCES,
      updatedAt: new Date().toISOString(),
    };
    await this.writeRaw({
      ...current,
      preferences,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteAll(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(KEY_PAYLOAD);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete IndexedDB state'));
    });
  }
}

export class InMemoryTwinRepository implements TwinRepository {
  private payload: PersistedPayload | null = null;

  async loadAll(): Promise<PersistedPayload | null> {
    return this.payload;
  }

  async saveLogs(logs: DailyLog[]): Promise<void> {
    this.payload = {
      version: 1,
      logs,
      preferences: this.payload?.preferences ?? DEFAULT_PREFERENCES,
      updatedAt: new Date().toISOString(),
    };
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    this.payload = {
      version: 1,
      logs: this.payload?.logs ?? [],
      preferences,
      updatedAt: new Date().toISOString(),
    };
  }

  async deleteAll(): Promise<void> {
    this.payload = null;
  }
}
