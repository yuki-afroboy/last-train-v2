import './styles.css';
import { Game } from './core/Game';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) throw new Error('Game canvas is missing');

Game.boot(canvas).catch((error: unknown) => {
  console.error(error);
  const loading = document.querySelector<HTMLElement>('#loading');
  const label = document.querySelector<HTMLElement>('#loading-label');
  if (label) label.textContent = '3Dホームを開始できませんでした。WebGL対応ブラウザで再読み込みしてください。';
  if (loading) {
    loading.style.removeProperty('opacity');
    loading.style.removeProperty('visibility');
    loading.style.removeProperty('pointer-events');
    loading.classList.add('visible');
  }
});
