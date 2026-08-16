import { describe, expect, it, vi } from 'vitest';
import { SeededRandom } from '../core/LoopDirector';
import { AnomalyManager } from './AnomalyManager';

describe('AnomalyManager', () => {
  it('supports forced normal and forced anomaly loops', () => {
    const station = { resetDynamicState: vi.fn() };
    const apply = vi.fn(() => vi.fn());
    const manager = new AnomalyManager({ station, audio: {} } as never, new SeededRandom(13), [{ id: 'test', label: 'test', tier: 'subtle', apply }]);
    manager.forceNext('normal'); expect(manager.begin(2).hasAnomaly).toBe(false);
    manager.forceNext('test'); expect(manager.begin(2).anomaly?.id).toBe('test'); expect(apply).toHaveBeenCalledOnce();
  });
});
