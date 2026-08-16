import * as THREE from 'three';

interface PlayerCallbacks {
  onDecision: (choice: 'anomaly' | 'normal') => void;
  onInspect: () => void;
  onFootstep: (speed: number) => void;
  onLockLost: () => void;
}

export class PlayerController {
  enabled = false;
  sensitivity = 0.5;
  readonly position = new THREE.Vector3(-34, 1.66, 4.25);
  private readonly keys = new Set<string>();
  private readonly velocity = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly moveWish = new THREE.Vector2();
  private yaw = -Math.PI / 2;
  private pitch = 0;
  private walkTime = 0;
  private footstepAt = 0;
  private decisionLocked = false;
  private touchMoveId: number | null = null;
  private touchLookId: number | null = null;
  private lastLook = new THREE.Vector2();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly colliders: THREE.Box3[],
    private readonly callbacks: PlayerCallbacks,
  ) {
    camera.position.copy(this.position);
    camera.rotation.set(this.pitch, this.yaw, 0);
    addEventListener('keydown', this.onKeyDown);
    addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    canvas.addEventListener('click', this.onCanvasClick);
    this.bindTouchControls();
  }

  get locked(): boolean { return document.pointerLockElement === this.canvas; }
  get lookDirection(): THREE.Vector3 { return this.camera.getWorldDirection(new THREE.Vector3()); }

  lock(): void { if (!matchMedia('(pointer: coarse)').matches) void this.canvas.requestPointerLock().catch(() => { /* embedded previews can reject pointer lock */ }); }

  reset(): void {
    this.position.set(-34, 1.66, 4.25);
    this.velocity.set(0, 0, 0);
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.camera.position.copy(this.position);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.decisionLocked = false;
  }

  update(delta: number): void {
    if (!this.enabled) return;
    const keyboardX = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const keyboardY = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const inputX = THREE.MathUtils.clamp(keyboardX + this.moveWish.x, -1, 1);
    const inputY = THREE.MathUtils.clamp(keyboardY + this.moveWish.y, -1, 1);
    const moving = Math.hypot(inputX, inputY) > 0.05;
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxSpeed = running ? 3.9 : 2.65;
    const acceleration = moving ? 10 : 13;

    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const desired = new THREE.Vector3().addScaledVector(this.forward, inputY).addScaledVector(this.right, inputX);
    if (desired.lengthSq() > 1) desired.normalize();
    desired.multiplyScalar(maxSpeed);
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, desired.x, acceleration, delta);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, desired.z, acceleration, delta);

    const previous = this.position.clone();
    this.position.x += this.velocity.x * delta;
    this.position.z += this.velocity.z * delta;
    this.position.z = THREE.MathUtils.clamp(this.position.z, 0.35, 9.15);
    if (this.collidesAt(this.position)) {
      const tryX = previous.clone(); tryX.x = this.position.x;
      const tryZ = previous.clone(); tryZ.z = this.position.z;
      if (!this.collidesAt(tryX)) this.position.copy(tryX);
      else if (!this.collidesAt(tryZ)) this.position.copy(tryZ);
      else this.position.copy(previous);
    }

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.25) {
      this.walkTime += delta * (running ? 8.7 : 6.5);
      this.footstepAt += delta * speed;
      if (this.footstepAt > (running ? 1.45 : 1.65)) { this.footstepAt = 0; this.callbacks.onFootstep(running ? 1.25 : 1); }
    }
    const bob = speed > 0.25 ? Math.sin(this.walkTime * 2) * Math.min(speed / maxSpeed, 1) * 0.012 : 0;
    this.camera.position.set(this.position.x, this.position.y + bob, this.position.z);
    this.camera.rotation.set(this.pitch + Math.abs(Math.cos(this.walkTime)) * Math.min(speed, 1) * 0.0015, this.yaw, 0);

    if (!this.decisionLocked && this.position.x > 44.2) { this.decisionLocked = true; this.callbacks.onDecision('normal'); }
    if (!this.decisionLocked && this.position.x < -44.2) { this.decisionLocked = true; this.callbacks.onDecision('anomaly'); }
  }

  dispose(): void {
    removeEventListener('keydown', this.onKeyDown); removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove); document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('click', this.onCanvasClick);
  }

  private collidesAt(point: THREE.Vector3): boolean {
    const feet = new THREE.Vector3(point.x, 0.8, point.z);
    return this.colliders.some((box) => box.clone().expandByScalar(0.32).containsPoint(feet));
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code);
    if (event.code === 'KeyE' && !event.repeat && this.enabled) this.callbacks.onInspect();
  };
  private readonly onKeyUp = (event: KeyboardEvent): void => { this.keys.delete(event.code); };
  private readonly onCanvasClick = (): void => { if (this.enabled && !this.locked) this.lock(); };
  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled || !this.locked) return;
    this.applyLook(event.movementX, event.movementY, 0.00115);
  };
  private readonly onPointerLockChange = (): void => { if (!this.locked && this.enabled) this.callbacks.onLockLost(); };

  private applyLook(dx: number, dy: number, scale: number): void {
    const factor = THREE.MathUtils.lerp(0.55, 1.8, this.sensitivity);
    this.yaw -= dx * scale * factor;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale * factor, -1.28, 1.28);
  }

  private bindTouchControls(): void {
    const movePad = document.querySelector<HTMLElement>('#move-pad');
    const knob = document.querySelector<HTMLElement>('#move-knob');
    const lookPad = document.querySelector<HTMLElement>('#look-pad');
    const inspect = document.querySelector<HTMLButtonElement>('#inspect-button');
    if (!movePad || !knob || !lookPad || !inspect) return;
    const updateMove = (event: PointerEvent) => {
      const rect = movePad.getBoundingClientRect();
      const x = THREE.MathUtils.clamp((event.clientX - (rect.left + rect.width / 2)) / 44, -1, 1);
      const y = THREE.MathUtils.clamp((event.clientY - (rect.top + rect.height / 2)) / 44, -1, 1);
      this.moveWish.set(x, -y); knob.style.transform = `translate(${x * 32}px,${y * 32}px)`;
    };
    movePad.addEventListener('pointerdown', (event) => { this.touchMoveId = event.pointerId; movePad.setPointerCapture(event.pointerId); updateMove(event); });
    movePad.addEventListener('pointermove', (event) => { if (this.touchMoveId === event.pointerId) updateMove(event); });
    const releaseMove = (event: PointerEvent) => { if (this.touchMoveId === event.pointerId) { this.touchMoveId = null; this.moveWish.set(0, 0); knob.style.transform = ''; } };
    movePad.addEventListener('pointerup', releaseMove); movePad.addEventListener('pointercancel', releaseMove);
    lookPad.addEventListener('pointerdown', (event) => { this.touchLookId = event.pointerId; this.lastLook.set(event.clientX, event.clientY); lookPad.setPointerCapture(event.pointerId); });
    lookPad.addEventListener('pointermove', (event) => { if (this.touchLookId === event.pointerId) { this.applyLook(event.clientX - this.lastLook.x, event.clientY - this.lastLook.y, 0.004); this.lastLook.set(event.clientX, event.clientY); } });
    const releaseLook = (event: PointerEvent) => { if (this.touchLookId === event.pointerId) this.touchLookId = null; };
    lookPad.addEventListener('pointerup', releaseLook); lookPad.addEventListener('pointercancel', releaseLook);
    inspect.addEventListener('pointerdown', (event) => { event.preventDefault(); this.callbacks.onInspect(); });
  }
}
