import * as THREE from 'three';
import { AnomalyManager } from '../anomalies/AnomalyManager';
import { ANOMALIES } from '../anomalies/definitions';
import { AudioSystem } from '../audio/AudioSystem';
import { PlayerController } from '../player/PlayerController';
import { Station } from '../station/Station';
import { UIController } from '../ui/UIController';
import { GraphicsManager } from './GraphicsManager';
import { LoopDirector, SeededRandom } from './LoopDirector';
import { SaveSystem } from './SaveSystem';
import type { GamePhase, Judgement, SaveData } from './types';

export class Game {
  private readonly clock = new THREE.Clock();
  private readonly save = new SaveSystem();
  private readonly graphics: GraphicsManager;
  private readonly audio = new AudioSystem();
  private readonly director = new LoopDirector({ target: 7, maxMistakes: 3 });
  private readonly ui: UIController;
  private station!: Station;
  private player!: PlayerController;
  private anomalies!: AnomalyManager;
  private phase: GamePhase = 'title';
  private inspectTimer = 0;
  private currentInspectable: string | null = null;
  private titleCameraTime = 0;
  private debug: HTMLDivElement | null = null;

  private constructor(canvas: HTMLCanvasElement) {
    this.graphics = new GraphicsManager(canvas, this.save.value.quality);
    this.ui = new UIController(this.save, {
      onStart: () => this.showIntro(), onEnter: () => this.startRun(), onResume: () => this.resume(), onQuit: () => this.quitToTitle(), onRetry: () => this.startRun(), onSettingsChanged: (data) => this.applySettings(data),
    }, this.director.target);
    this.applySettings(this.save.value);
  }

  static async boot(canvas: HTMLCanvasElement): Promise<Game> {
    const game = new Game(canvas);
    await game.initialize();
    return game;
  }

  private async initialize(): Promise<void> {
    this.station = await Station.create(this.graphics.scene, this.graphics.quality);
    this.player = new PlayerController(this.graphics.camera, this.graphics.renderer.domElement, this.station.colliders, {
      onDecision: (choice) => this.judge(choice), onInspect: () => this.inspect(), onFootstep: (speed) => this.audio.footstep(speed), onLockLost: () => this.pause(),
    });
    this.player.sensitivity = this.save.value.sensitivity;
    const seedArray = new Uint32Array(1); crypto.getRandomValues(seedArray);
    this.anomalies = new AnomalyManager({ station: this.station, audio: this.audio }, new SeededRandom(seedArray[0]));
    this.setupDebug();
    this.phase = 'title'; this.setTitleCamera(); this.ui.ready(); this.clock.start(); this.animate();
  }

  private readonly animate = (): void => {
    requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), .05); const elapsed = this.clock.elapsedTime;
    if (this.phase === 'playing') {
      this.player.update(delta);
      this.inspectTimer -= delta;
      if (this.inspectTimer <= 0) { this.inspectTimer = .18; this.currentInspectable = this.station.inspect(this.graphics.camera); this.ui.prompt(this.currentInspectable ? (matchMedia('(pointer: coarse)').matches ? '調べる' : 'E　調べる') : null); }
    } else if (this.phase === 'title') this.updateTitleCamera(delta);
    this.station.update(delta, elapsed, this.graphics.camera);
    this.audio.update(elapsed, this.graphics.camera.position, this.graphics.camera.getWorldDirection(new THREE.Vector3()));
    this.updateDebug(delta); this.graphics.render();
  };

  private showIntro(): void {
    this.phase = 'intro'; this.ui.showIntro(); void this.audio.start();
  }

  private startRun(): void {
    this.director.reset(); this.anomalies.end(); this.station.resetClearArrival(); this.station.resetDynamicState();
    this.ui.updateProgress(0); this.graphics.setProgressMood(0, this.director.target); this.beginLoop(true);
  }

  private beginLoop(firstLoop: boolean): void {
    this.anomalies.begin(this.director.progress, firstLoop); this.player.reset(); this.player.enabled = true; this.phase = 'playing';
    this.ui.showPlaying(); this.ui.toast(firstLoop ? 'いつものホームを覚えろ' : `${this.director.progress} / ${this.director.target}`, false, 1200); this.player.lock();
  }

  private judge(choice: Judgement): void {
    if (this.phase !== 'playing') return;
    this.phase = 'transition'; this.player.enabled = false; this.ui.prompt(null);
    const result = this.director.judge(choice, this.anomalies.active.hasAnomaly); this.audio.judgement(result.correct);
    if (result.progress > this.save.value.bestProgress) this.save.update({ bestProgress: result.progress });
    this.ui.updateProgress(result.progress); this.graphics.setProgressMood(result.progress, this.director.target);
    if (result.correct) this.ui.toast('正しい', false, 1350);
    else this.ui.toast(`違う。残り ${this.director.maxMistakes - result.mistakes}`, true, 1500);
    if (result.finished) { window.setTimeout(() => this.clear(), 1050); return; }
    if (result.gameOver) { window.setTimeout(() => this.gameOver(), 1300); return; }
    window.setTimeout(() => this.beginLoop(false), 1550);
  }

  private clear(): void {
    this.phase = 'clear'; this.anomalies.end(); this.station.beginClearArrival(); this.audio.trainRumble(6); this.ui.toast('遠くで、レールが鳴る', false, 4200);
    const save = this.save.value; this.save.update({ cleared: true, clears: save.clears + 1, bestProgress: this.director.target });
    window.setTimeout(() => { this.station.showFinalTime(); this.ui.showResult(true, this.director.progress); }, 5600);
  }

  private gameOver(): void { this.phase = 'gameover'; this.anomalies.end(); this.ui.showResult(false, this.director.progress); }

  private pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused'; this.player.enabled = false; this.ui.showPause();
  }

  private resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing'; this.player.enabled = true; this.ui.hidePause(); this.player.lock();
  }

  private quitToTitle(): void {
    this.phase = 'title'; this.player.enabled = false; if (document.pointerLockElement) void document.exitPointerLock();
    this.anomalies.end(); this.station.resetClearArrival(); this.station.resetDynamicState(); this.ui.showTitle(); this.setTitleCamera();
  }

  private inspect(): void {
    if (this.phase !== 'playing') return;
    const text = this.station.inspect(this.graphics.camera); this.ui.toast(text ?? '雨の匂いがする。', false, 2600);
  }

  private applySettings(data: Readonly<SaveData>): void { this.audio.setVolume(data.volume); if (this.player) this.player.sensitivity = data.sensitivity; }

  private setTitleCamera(): void { this.titleCameraTime = 0; this.graphics.camera.position.set(-15, 1.72, 5.3); this.graphics.camera.lookAt(new THREE.Vector3(-2, 1.4, 3.1)); }
  private updateTitleCamera(delta: number): void { this.titleCameraTime += delta; const camera = this.graphics.camera; camera.position.x = -15 + Math.sin(this.titleCameraTime * .1) * 3.5; camera.position.z = 5.3 + Math.sin(this.titleCameraTime * .07) * .2; camera.position.y = 1.72 + Math.sin(this.titleCameraTime * .16) * .035; camera.lookAt(new THREE.Vector3(camera.position.x + 13, 1.45, 3.1)); }

  private setupDebug(): void {
    if (!import.meta.env.DEV) return;
    this.debug = document.createElement('div'); this.debug.style.cssText = 'display:none;position:fixed;right:10px;top:10px;z-index:999;padding:10px;background:#000b;color:#9ef;font:11px monospace;white-space:pre;pointer-events:none'; document.body.append(this.debug);
    addEventListener('keydown', (event) => {
      if (event.code === 'F1') { event.preventDefault(); if (this.debug) this.debug.style.display = this.debug.style.display === 'none' ? 'block' : 'none'; }
      if (event.code === 'F2' && this.phase === 'playing') { const index = Math.floor(Math.random() * ANOMALIES.length); this.anomalies.forceNext(ANOMALIES[index].id); this.beginLoop(false); }
      if (event.code === 'F3' && this.phase === 'playing') { this.anomalies.forceNext('normal'); this.beginLoop(false); }
      if (event.code === 'F4') this.director.progress = Math.min(this.director.target - 1, this.director.progress + 1);
    });
  }
  private updateDebug(delta: number): void { if (!this.debug || this.debug.style.display === 'none') return; const p = this.graphics.camera.position; this.debug.textContent = `F1 DEBUG  F2 ANOMALY  F3 NORMAL  F4 PROGRESS\nFPS ${Math.round(1 / Math.max(delta, .001))}\nPOS ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}\nPROGRESS ${this.director.progress}/${this.director.target}\nANOMALY ${this.anomalies.active.anomaly?.id ?? 'NORMAL'}`; }
}
