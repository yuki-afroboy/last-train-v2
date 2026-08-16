import type { GraphicsQuality, SaveData } from '../core/types';
import type { SaveSystem } from '../core/SaveSystem';

interface UICallbacks {
  onStart: () => void;
  onEnter: () => void;
  onResume: () => void;
  onQuit: () => void;
  onRetry: () => void;
  onSettingsChanged: (save: Readonly<SaveData>) => void;
}

export class UIController {
  private readonly title = query<HTMLElement>('#title-screen');
  private readonly intro = query<HTMLElement>('#intro');
  private readonly pause = query<HTMLElement>('#pause-screen');
  private readonly result = query<HTMLElement>('#result-screen');
  private readonly hud = query<HTMLElement>('#hud');
  private readonly loading = query<HTMLElement>('#loading');
  private readonly settings = query<HTMLElement>('#settings-panel');
  private readonly mobile = query<HTMLElement>('#mobile-controls');
  private readonly toastElement = query<HTMLElement>('#toast');
  private readonly promptElement = query<HTMLElement>('#interaction-prompt');
  private readonly pips = query<HTMLElement>('#progress-pips');
  private toastTimer = 0;
  private settingsWasOpenFromPause = false;

  constructor(private readonly save: SaveSystem, private readonly callbacks: UICallbacks, target: number) {
    this.pips.replaceChildren(...Array.from({ length: target }, () => document.createElement('i')));
    this.syncSettings(); this.syncTitleStatus(); this.bindButtons();
  }

  ready(): void {
    this.loading.classList.remove('visible');
    this.loading.style.opacity = '0';
    this.loading.style.visibility = 'hidden';
    this.loading.style.pointerEvents = 'none';
    this.title.classList.add('visible');
  }
  showLoading(label = 'ホームを準備しています'): void { query<HTMLElement>('#loading-label').textContent = label; this.loading.classList.add('visible'); }

  showTitle(): void {
    this.hideAll(); this.title.classList.add('visible'); this.syncTitleStatus();
  }

  showIntro(): void { this.hideAll(); this.intro.classList.add('visible'); }

  showPlaying(): void {
    this.hideAll(); this.hud.classList.add('visible'); this.hud.setAttribute('aria-hidden', 'false');
    if (matchMedia('(pointer: coarse)').matches) this.mobile.classList.add('active');
  }

  showPause(): void { this.pause.classList.add('visible'); this.pause.setAttribute('aria-hidden', 'false'); this.mobile.classList.remove('active'); }
  hidePause(): void { this.pause.classList.remove('visible'); this.pause.setAttribute('aria-hidden', 'true'); if (matchMedia('(pointer: coarse)').matches) this.mobile.classList.add('active'); }

  showResult(cleared: boolean, progress: number): void {
    this.hideAll(); this.result.classList.add('visible');
    query<HTMLElement>('#result-kicker').textContent = cleared ? 'LAST TRAIN ARRIVED' : 'THE PLATFORM REMEMBERS';
    query<HTMLElement>('#result-title').textContent = cleared ? '0:14' : '始発は来ない';
    query<HTMLElement>('#result-body').textContent = cleared ? '時計が、初めて一分だけ進んだ。' : `到達記録 ${progress} / 7。雨音だけが、また同じ場所から始まる。`;
  }

  updateProgress(progress: number): void { [...this.pips.children].forEach((pip, index) => pip.classList.toggle('done', index < progress)); }
  toast(message: string, wrong = false, duration = 1800): void {
    clearTimeout(this.toastTimer); this.toastElement.textContent = message; this.toastElement.classList.toggle('wrong', wrong); this.toastElement.classList.add('visible');
    this.toastTimer = window.setTimeout(() => this.toastElement.classList.remove('visible'), duration);
  }
  prompt(message: string | null): void { this.promptElement.textContent = message ?? ''; this.promptElement.classList.toggle('visible', !!message); }

  private bindButtons(): void {
    query<HTMLButtonElement>('#start-button').onclick = this.callbacks.onStart;
    query<HTMLButtonElement>('#enter-button').onclick = this.callbacks.onEnter;
    query<HTMLButtonElement>('#resume-button').onclick = this.callbacks.onResume;
    query<HTMLButtonElement>('#quit-button').onclick = this.callbacks.onQuit;
    query<HTMLButtonElement>('#retry-button').onclick = this.callbacks.onRetry;
    query<HTMLButtonElement>('#result-title-button').onclick = this.callbacks.onQuit;
    query<HTMLButtonElement>('#settings-button').onclick = () => this.openSettings(false);
    query<HTMLButtonElement>('#pause-settings-button').onclick = () => this.openSettings(true);
    query<HTMLButtonElement>('#settings-close').onclick = () => this.closeSettings();
    query<HTMLButtonElement>('#reset-save').onclick = () => { if (confirm('保存した進行と設定を消去しますか？')) { this.save.reset(); this.syncSettings(); this.syncTitleStatus(); this.callbacks.onSettingsChanged(this.save.value); } };
    query<HTMLInputElement>('#volume-input').oninput = (event) => { const value = Number((event.target as HTMLInputElement).value); query<HTMLOutputElement>('#volume-value').value = String(value); this.callbacks.onSettingsChanged(this.save.update({ volume: value / 100 })); };
    query<HTMLInputElement>('#sensitivity-input').oninput = (event) => { const value = Number((event.target as HTMLInputElement).value); query<HTMLOutputElement>('#sensitivity-value').value = String(value); this.callbacks.onSettingsChanged(this.save.update({ sensitivity: value / 100 })); };
    query<HTMLSelectElement>('#quality-input').onchange = (event) => { const quality = (event.target as HTMLSelectElement).value as GraphicsQuality; this.callbacks.onSettingsChanged(this.save.update({ quality })); this.toast('画質設定は再読み込み後に反映されます'); };
  }

  private hideAll(): void {
    [this.title, this.intro, this.pause, this.result].forEach((element) => { element.classList.remove('visible'); element.setAttribute('aria-hidden', 'true'); });
    this.hud.classList.remove('visible'); this.hud.setAttribute('aria-hidden', 'true'); this.mobile.classList.remove('active');
  }
  private openSettings(fromPause: boolean): void { this.settingsWasOpenFromPause = fromPause; this.settings.classList.add('visible'); this.settings.setAttribute('aria-hidden', 'false'); }
  private closeSettings(): void { this.settings.classList.remove('visible'); this.settings.setAttribute('aria-hidden', 'true'); if (this.settingsWasOpenFromPause) this.pause.classList.add('visible'); }
  private syncSettings(): void {
    const data = this.save.value; query<HTMLInputElement>('#volume-input').value = String(Math.round(data.volume * 100)); query<HTMLOutputElement>('#volume-value').value = String(Math.round(data.volume * 100));
    query<HTMLInputElement>('#sensitivity-input').value = String(Math.round(data.sensitivity * 100)); query<HTMLOutputElement>('#sensitivity-value').value = String(Math.round(data.sensitivity * 100)); query<HTMLSelectElement>('#quality-input').value = data.quality;
  }
  private syncTitleStatus(): void { const data = this.save.value; query<HTMLElement>('#title-status').textContent = data.cleared ? `0:14を見た夜 ${data.clears}回　／　BEST ${data.bestProgress}/7` : data.bestProgress ? `BEST ${data.bestProgress}/7　—　雨の夜、終電のあとのホーム。` : '雨の夜、終電のあとのホーム。'; }
}

function query<T extends Element>(selector: string): T { const element = document.querySelector<T>(selector); if (!element) throw new Error(`Missing UI element: ${selector}`); return element; }
