import { describe, expect, it } from 'vitest';
import { LoopDirector, SeededRandom } from './LoopDirector';

describe('LoopDirector', () => {
  it('advances on correct judgements and clears at target', () => {
    const director = new LoopDirector({ target: 2 });
    expect(director.judge('normal', false).progress).toBe(1);
    expect(director.judge('anomaly', true).finished).toBe(true);
  });

  it('penalizes mistakes without negative progress and reaches game over', () => {
    const director = new LoopDirector({ maxMistakes: 2 });
    expect(director.judge('anomaly', false).progress).toBe(0);
    expect(director.judge('normal', true).gameOver).toBe(true);
  });

  it('produces reproducible random sequences', () => {
    const a = new SeededRandom(13);
    const b = new SeededRandom(13);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });
});
