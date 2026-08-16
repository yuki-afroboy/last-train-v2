import * as THREE from 'three';

export interface SignStyle {
  width?: number;
  height?: number;
  background?: string;
  color?: string;
  accent?: string;
  font?: string;
  subtext?: string;
  align?: CanvasTextAlign;
}

export class DynamicSign {
  readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  constructor(public text: string, private readonly style: SignStyle = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = style.width ?? 768; this.canvas.height = style.height ?? 256;
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is unavailable');
    this.context = context;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.draw(text, style.subtext);
  }
  draw(text: string, subtext = this.style.subtext): void {
    this.text = text;
    const { context: ctx, canvas } = this;
    ctx.fillStyle = this.style.background ?? '#f1f3ed'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (this.style.accent) { ctx.fillStyle = this.style.accent; ctx.fillRect(0, canvas.height * 0.74, canvas.width, canvas.height * 0.26); }
    ctx.fillStyle = this.style.color ?? '#101a1d';
    ctx.textAlign = this.style.align ?? 'center'; ctx.textBaseline = 'middle';
    const x = ctx.textAlign === 'left' ? 40 : ctx.textAlign === 'right' ? canvas.width - 40 : canvas.width / 2;
    ctx.font = this.style.font ?? '700 78px sans-serif'; ctx.fillText(text, x, subtext ? canvas.height * 0.42 : canvas.height / 2);
    if (subtext) { ctx.font = '500 30px sans-serif'; ctx.fillText(subtext, x, canvas.height * 0.67); }
    this.texture.needsUpdate = true;
  }
}

export function concreteTexture(): THREE.CanvasTexture {
  const size = 512; const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!; const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = 89 + Math.random() * 28 + Math.sin((i / 4) % size * 0.15) * 3;
    image.data[i] = grain * 0.82; image.data[i + 1] = grain * 0.88; image.data[i + 2] = grain * 0.89; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  for (let i = 0; i < 100; i++) { ctx.fillStyle = `rgba(10,15,17,${Math.random() * 0.045})`; ctx.beginPath(); ctx.arc(Math.random() * size, Math.random() * size, Math.random() * 4, 0, Math.PI * 2); ctx.fill(); }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(18, 3); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

export function posterTexture(title: string, subtitle: string, colors: [string, string]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 768; const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 512, 768); gradient.addColorStop(0, colors[0]); gradient.addColorStop(1, colors[1]); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 768);
  ctx.globalAlpha = .18; for (let i = 0; i < 18; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#061015'; ctx.fillRect(-100 + i * 46, 0, 18, 768); } ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(245,248,242,.94)'; ctx.textAlign = 'left'; ctx.font = '700 54px sans-serif'; ctx.fillText(title, 42, 560); ctx.font = '400 24px sans-serif'; ctx.fillText(subtitle, 44, 608);
  ctx.fillStyle = 'rgba(245,248,242,.65)'; ctx.font = '400 16px sans-serif'; ctx.fillText('SHIZUKU RAILWAY  /  2026', 44, 696);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

export function windowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128; const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#080d10'; ctx.fillRect(0, 0, 256, 128);
  for (let y = 9; y < 128; y += 22) for (let x = 8; x < 256; x += 18) { const on = Math.random() > .68; ctx.fillStyle = on ? (Math.random() > .4 ? '#c98c50' : '#7da0a0') : '#0c1519'; ctx.fillRect(x, y, 8, 10); }
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
