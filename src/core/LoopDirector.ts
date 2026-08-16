import type { Judgement, LoopResult } from './types';

export interface DirectorOptions {
  target?: number;
  maxMistakes?: number;
}

export class LoopDirector {
  readonly target: number;
  readonly maxMistakes: number;
  progress = 0;
  mistakes = 0;
  loops = 0;

  constructor(options: DirectorOptions = {}) {
    this.target = options.target ?? 7;
    this.maxMistakes = options.maxMistakes ?? 3;
  }

  judge(choice: Judgement, hasAnomaly: boolean): LoopResult {
    const correct = (choice === 'anomaly') === hasAnomaly;
    this.loops += 1;
    if (correct) this.progress += 1;
    else {
      this.progress = Math.max(0, this.progress - 1);
      this.mistakes += 1;
    }
    return {
      correct,
      progress: this.progress,
      mistakes: this.mistakes,
      finished: this.progress >= this.target,
      gameOver: this.mistakes >= this.maxMistakes,
    };
  }

  reset(): void {
    this.progress = 0;
    this.mistakes = 0;
    this.loops = 0;
  }
}

export class SeededRandom {
  constructor(private seed: number) { this.seed = seed >>> 0 || 0x131313; }
  next(): number {
    this.seed += 0x6d2b79f5;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
