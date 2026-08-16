import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { GraphicsQuality, RuntimeQuality } from './types';

export class GraphicsManager {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.06, 260);
  readonly renderer: THREE.WebGLRenderer;
  readonly quality: RuntimeQuality;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;

  constructor(canvas: HTMLCanvasElement, preferred: GraphicsQuality) {
    this.quality = resolveQuality(preferred);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 1.75 : this.quality === 'medium' ? 1.35 : 1));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene.background = new THREE.Color(0x050a0e);
    this.scene.fog = new THREE.FogExp2(0x071014, this.quality === 'low' ? 0.012 : 0.016);
    this.camera.position.set(-34, 1.66, 4.2);
    this.camera.rotation.order = 'YXZ';

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), this.quality === 'high' ? 0.32 : 0.2, 0.6, 0.82);
    this.bloom.enabled = this.quality !== 'low';
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    addEventListener('resize', this.resize, { passive: true });
  }

  render(): void { this.composer.render(); }
  dispose(): void { removeEventListener('resize', this.resize); this.composer.dispose(); this.renderer.dispose(); }

  setProgressMood(progress: number, target: number): void {
    const tension = THREE.MathUtils.clamp(progress / target, 0, 1);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.04, 0.86, tension);
    if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = THREE.MathUtils.lerp(0.014, 0.021, tension);
    this.bloom.strength = THREE.MathUtils.lerp(this.quality === 'high' ? 0.3 : 0.2, 0.42, tension);
  }

  private readonly resize = (): void => {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setSize(innerWidth, innerHeight);
  };
}

function resolveQuality(preferred: GraphicsQuality): RuntimeQuality {
  if (preferred !== 'auto') return preferred;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (coarse || memory <= 4 || cores <= 4) return 'low';
  if (memory >= 8 && cores >= 8) return 'high';
  return 'medium';
}
