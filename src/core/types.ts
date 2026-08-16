export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type RuntimeQuality = Exclude<GraphicsQuality, 'auto'>;
export type GamePhase = 'title' | 'intro' | 'playing' | 'paused' | 'transition' | 'clear' | 'gameover';
export type Judgement = 'anomaly' | 'normal';

export interface SaveData {
  bestProgress: number;
  cleared: boolean;
  clears: number;
  volume: number;
  sensitivity: number;
  quality: GraphicsQuality;
}

export interface LoopResult {
  correct: boolean;
  progress: number;
  mistakes: number;
  finished: boolean;
  gameOver: boolean;
}
