import * as THREE from 'three';

export class AudioSystem {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: GainNode | null = null;
  private humNodes: OscillatorNode[] = [];
  private volume = 0.7;
  private nextDistantSound = 0;
  private stepIndex = 0;

  async start(): Promise<void> {
    if (!this.context) this.createGraph();
    if (this.context?.state === 'suspended') await this.context.resume();
  }

  setVolume(value: number): void {
    this.volume = THREE.MathUtils.clamp(value, 0, 1);
    this.master?.gain.setTargetAtTime(this.volume, this.context?.currentTime ?? 0, 0.04);
  }

  update(time: number, listenerPosition: THREE.Vector3, listenerForward: THREE.Vector3): void {
    if (!this.context) return;
    const listener = this.context.listener;
    if ('positionX' in listener) {
      listener.positionX.setTargetAtTime(listenerPosition.x, this.context.currentTime, 0.03);
      listener.positionY.setTargetAtTime(listenerPosition.y, this.context.currentTime, 0.03);
      listener.positionZ.setTargetAtTime(listenerPosition.z, this.context.currentTime, 0.03);
      listener.forwardX.setTargetAtTime(listenerForward.x, this.context.currentTime, 0.03);
      listener.forwardY.setTargetAtTime(listenerForward.y, this.context.currentTime, 0.03);
      listener.forwardZ.setTargetAtTime(listenerForward.z, this.context.currentTime, 0.03);
    }
    if (time > this.nextDistantSound) {
      this.nextDistantSound = time + 12 + Math.random() * 18;
      this.distantMetal(Math.random() > 0.35 ? 28 : -25);
    }
  }

  footstep(speed = 1): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const duration = 0.11;
    const source = this.context.createBufferSource();
    source.buffer = noiseBuffer(this.context, duration);
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 150 + (this.stepIndex++ % 2) * 35; filter.Q.value = 0.8;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09 * this.volume * speed, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now); source.stop(now + duration);
  }

  judgement(correct: boolean): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    [0, correct ? 7 : -2].forEach((semi, index) => {
      const osc = this.context!.createOscillator();
      const gain = this.context!.createGain();
      osc.type = correct ? 'sine' : 'triangle';
      osc.frequency.value = 110 * 2 ** (semi / 12);
      gain.gain.setValueAtTime(0.0001, now + index * 0.08);
      gain.gain.exponentialRampToValueAtTime(correct ? 0.035 : 0.055, now + index * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7 + index * 0.08);
      osc.connect(gain).connect(this.master!); osc.start(now + index * 0.08); osc.stop(now + 0.8);
    });
  }

  ghostFootsteps(): void {
    if (!this.context) return;
    for (let i = 0; i < 5; i++) window.setTimeout(() => this.spatialThump(-12 + i * 2, 6, 0.055), i * 420);
  }

  trainRumble(duration = 5): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const src = this.context.createBufferSource(); src.buffer = noiseBuffer(this.context, duration);
    const filter = this.context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 95;
    const gain = this.context.createGain(); gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(0.14, now + 1.2); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter).connect(gain).connect(this.master); src.start(); src.stop(now + duration);
  }

  private createGraph(): void {
    this.context = new AudioContext();
    this.master = this.context.createGain(); this.master.gain.value = this.volume; this.master.connect(this.context.destination);
    this.ambient = this.context.createGain(); this.ambient.gain.value = 0.5; this.ambient.connect(this.master);
    const rain = this.context.createBufferSource(); rain.buffer = noiseBuffer(this.context, 3); rain.loop = true;
    const rainHigh = this.context.createBiquadFilter(); rainHigh.type = 'highpass'; rainHigh.frequency.value = 1800;
    const rainLow = this.context.createBiquadFilter(); rainLow.type = 'lowpass'; rainLow.frequency.value = 6200;
    const rainGain = this.context.createGain(); rainGain.gain.value = 0.075;
    rain.connect(rainHigh).connect(rainLow).connect(rainGain).connect(this.ambient); rain.start();
    [50, 100, 193].forEach((frequency, i) => {
      const osc = this.context!.createOscillator(); osc.type = i === 2 ? 'sine' : 'triangle'; osc.frequency.value = frequency;
      const gain = this.context!.createGain(); gain.gain.value = i === 0 ? 0.016 : 0.005;
      osc.connect(gain).connect(this.ambient!); osc.start(); this.humNodes.push(osc);
    });
  }

  private distantMetal(x: number): void { this.spatialThump(x, -3, 0.035); }

  private spatialThump(x: number, z: number, level: number): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(210, now); osc.frequency.exponentialRampToValueAtTime(55, now + 0.5);
    const panner = this.context.createPanner(); panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 3; panner.maxDistance = 100; panner.positionX.value = x; panner.positionY.value = 0; panner.positionZ.value = z;
    const gain = this.context.createGain(); gain.gain.setValueAtTime(level, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    osc.connect(gain).connect(panner).connect(this.master); osc.start(); osc.stop(now + 1.3);
  }
}

function noiseBuffer(context: AudioContext, seconds: number): AudioBuffer {
  const length = Math.ceil(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) { const white = Math.random() * 2 - 1; last = last * 0.985 + white * 0.015; data[i] = white * 0.55 + last * 0.45; }
  return buffer;
}
