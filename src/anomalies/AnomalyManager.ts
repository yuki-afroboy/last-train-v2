import { SeededRandom } from '../core/LoopDirector';
import type { AnomalyContext, AnomalyDefinition } from './definitions';
import { ANOMALIES } from './definitions';

export interface ActiveLoop { hasAnomaly: boolean; anomaly: AnomalyDefinition | null; }

export class AnomalyManager {
  active: ActiveLoop = { hasAnomaly: false, anomaly: null };
  private readonly history: string[] = [];
  private cleanup: (() => void) | null = null;
  private forceId: string | 'normal' | null = null;

  constructor(private readonly context: AnomalyContext, private readonly random: SeededRandom, private readonly definitions = ANOMALIES) {}

  begin(progress: number, firstLoop = false): ActiveLoop {
    this.end();
    const forced = this.forceId; this.forceId = null;
    if (firstLoop || forced === 'normal' || (!forced && this.random.next() < Math.max(.19, .34 - progress * .018))) {
      this.active = { hasAnomaly: false, anomaly: null };
      return this.active;
    }
    const available = this.definitions.filter((item) => (item.minProgress ?? 0) <= progress && !this.history.slice(-5).includes(item.id));
    const pool = available.length ? available : this.definitions.filter((item) => (item.minProgress ?? 0) <= progress);
    const selected = forced ? this.definitions.find((item) => item.id === forced) ?? this.weighted(pool) : this.weighted(pool);
    this.cleanup = selected.apply(this.context);
    this.history.push(selected.id); if (this.history.length > 12) this.history.shift();
    this.active = { hasAnomaly: true, anomaly: selected };
    return this.active;
  }

  end(): void { this.cleanup?.(); this.cleanup = null; this.context.station.resetDynamicState(); this.active = { hasAnomaly: false, anomaly: null }; }
  forceNext(id: string | 'normal'): void { this.forceId = id; }

  private weighted(pool: readonly AnomalyDefinition[]): AnomalyDefinition {
    const total = pool.reduce((sum, item) => sum + (item.weight ?? 1), 0); let cursor = this.random.next() * total;
    for (const item of pool) { cursor -= item.weight ?? 1; if (cursor <= 0) return item; }
    return pool[pool.length - 1] ?? this.definitions[0];
  }
}
