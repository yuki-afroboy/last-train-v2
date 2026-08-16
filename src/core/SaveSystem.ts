import type { SaveData } from './types';

const STORAGE_KEY = 'last-train-0013-save-v1';

export const DEFAULT_SAVE: SaveData = {
  bestProgress: 0,
  cleared: false,
  clears: 0,
  volume: 0.7,
  sensitivity: 0.5,
  quality: 'auto',
};

export class SaveSystem {
  private data: SaveData;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = globalThis.localStorage ?? null) {
    this.data = this.load();
  }

  get value(): Readonly<SaveData> { return this.data; }

  update(patch: Partial<SaveData>): Readonly<SaveData> {
    this.data = { ...this.data, ...patch };
    this.persist();
    return this.data;
  }

  reset(): Readonly<SaveData> {
    this.data = { ...DEFAULT_SAVE };
    try { this.storage?.removeItem(STORAGE_KEY); } catch { /* private mode */ }
    return this.data;
  }

  private load(): SaveData {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        ...DEFAULT_SAVE,
        ...parsed,
        volume: clamp(parsed.volume ?? DEFAULT_SAVE.volume, 0, 1),
        sensitivity: clamp(parsed.sensitivity ?? DEFAULT_SAVE.sensitivity, 0.15, 1),
      };
    } catch { return { ...DEFAULT_SAVE }; }
  }

  private persist(): void {
    try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch { /* storage can be unavailable */ }
  }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
