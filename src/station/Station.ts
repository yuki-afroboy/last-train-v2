import * as THREE from 'three';
import type { RuntimeQuality } from '../core/types';
import { DynamicSign, concreteTexture, posterTexture, windowTexture } from './textures';

export type ClockMode = 'normal' | 'wrong' | 'reverse' | 'midnight' | 'frozen';

export interface StationAnomalyState {
  clockMode: ClockMode;
  cameraTracks: boolean;
  ghostApproaches: boolean;
  lightsFrenzy: boolean;
  outsideDay: boolean;
  trainMoving: boolean;
}

export class Station {
  readonly root = new THREE.Group();
  readonly colliders: THREE.Box3[] = [];
  readonly interactables: THREE.Object3D[] = [];
  readonly state: StationAnomalyState = { clockMode: 'normal', cameraTracks: false, ghostApproaches: false, lightsFrenzy: false, outsideDay: false, trainMoving: false };
  readonly targets: Record<string, THREE.Object3D> = {};
  readonly signs: Record<string, DynamicSign> = {};
  private readonly rain: THREE.Points;
  private readonly rainPositions: Float32Array;
  private readonly clockSigns: DynamicSign[] = [];
  private readonly lightFixtures: THREE.Mesh[] = [];
  private readonly cameras: THREE.Object3D[] = [];
  private readonly normalBackground = new THREE.Color(0x050a0e);
  private readonly normalFog = new THREE.Color(0x071014);
  private clockTick = -1;
  private trainTime = 0;
  private clearTime = -1;

  private constructor(private readonly scene: THREE.Scene, private readonly quality: RuntimeQuality, rain: THREE.Points, rainPositions: Float32Array) {
    this.rain = rain; this.rainPositions = rainPositions;
    scene.add(this.root);
  }

  static async create(scene: THREE.Scene, quality: RuntimeQuality): Promise<Station> {
    const rainCount = quality === 'low' ? 320 : quality === 'medium' ? 720 : 1200;
    const positions = new Float32Array(rainCount * 3);
    for (let i = 0; i < positions.length; i += 3) { positions[i] = -65 + Math.random() * 130; positions[i + 1] = Math.random() * 15; positions[i + 2] = -26 + Math.random() * 34; }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: 0xa4bac2, size: quality === 'low' ? .035 : .045, transparent: true, opacity: .42, depthWrite: false, blending: THREE.AdditiveBlending });
    const rain = new THREE.Points(geometry, material);
    const station = new Station(scene, quality, rain, positions);
    await station.build();
    return station;
  }

  private async build(): Promise<void> {
    const concrete = concreteTexture(); concrete.anisotropy = this.quality === 'high' ? 8 : 2;
    const floorMat = new THREE.MeshPhysicalMaterial({ color: 0xb5bebc, map: concrete, roughness: .31, metalness: .06, clearcoat: .46, clearcoatRoughness: .24 });
    const floor = mesh(new THREE.BoxGeometry(96, .42, 10), floorMat, [0, -.25, 4.75]); floor.receiveShadow = true; this.root.add(floor);
    const edge = mesh(new THREE.BoxGeometry(96, .16, .62), new THREE.MeshStandardMaterial({ color: 0xb2afa4, roughness: .68 }), [0, .04, -.52]); edge.receiveShadow = true; this.root.add(edge);
    this.addTactileTiles(); this.addTracks(); this.addCanopy(); this.addStreetBackdrop();
    await this.addFurnishings();
    this.addDecisions(); this.addLights(); this.addRain(); this.addGhostsAndTrain();
  }

  private addTactileTiles(): void {
    const tileGeo = new THREE.BoxGeometry(.72, .045, .54); const tileMat = new THREE.MeshStandardMaterial({ color: 0xc6a72b, roughness: .58, metalness: .02 });
    const tiles = new THREE.InstancedMesh(tileGeo, tileMat, 120); tiles.castShadow = false; tiles.receiveShadow = true;
    const matrix = new THREE.Matrix4(); for (let i = 0; i < 120; i++) { matrix.makeTranslation(-47.6 + i * .8, .02, .34); tiles.setMatrixAt(i, matrix); }
    this.root.add(tiles);
    const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .04, .025, 8), new THREE.MeshStandardMaterial({ color: 0x9d8220, roughness: .52 }), 360);
    let index = 0; for (let i = 0; i < 120; i++) for (let z = 0; z < 3; z++) { matrix.makeTranslation(-47.6 + i * .8, .062, .18 + z * .17); dots.setMatrixAt(index++, matrix); }
    this.root.add(dots);
  }

  private addTracks(): void {
    const bed = mesh(new THREE.BoxGeometry(120, .35, 7.5), new THREE.MeshStandardMaterial({ color: 0x161b1d, roughness: .96 }), [0, -.55, -5]); this.root.add(bed);
    const sleeperGeo = new THREE.BoxGeometry(.28, .14, 3.8); const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x262322, roughness: .9 }); const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, 110); const matrix = new THREE.Matrix4();
    for (let i = 0; i < 110; i++) { matrix.makeTranslation(-55 + i, -.3, -4.2); sleepers.setMatrixAt(i, matrix); } this.root.add(sleepers);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x788083, metalness: .88, roughness: .22 });
    [-3.15, -5.25].forEach((z) => { const rail = mesh(new THREE.BoxGeometry(120, .11, .105), railMat, [0, -.16, z]); rail.castShadow = true; this.root.add(rail); });
    const farPlatform = mesh(new THREE.BoxGeometry(120, .65, 5.5), new THREE.MeshStandardMaterial({ color: 0x3a4445, roughness: .72 }), [0, -.2, -11.6]); this.root.add(farPlatform);
  }

  private addCanopy(): void {
    const metal = new THREE.MeshStandardMaterial({ color: 0x243138, roughness: .43, metalness: .72 }); const columnMat = new THREE.MeshStandardMaterial({ color: 0x45535a, roughness: .4, metalness: .52 });
    const roof = mesh(new THREE.BoxGeometry(88, .24, 8.4), metal, [0, 4.18, 4.1]); roof.castShadow = true; roof.receiveShadow = true; this.root.add(roof);
    const beamGeo = new THREE.BoxGeometry(.18, .25, 8.5); const beamMesh = new THREE.InstancedMesh(beamGeo, metal, 12); const columnGeo = new THREE.CylinderGeometry(.16, .2, 4.1, 12); const columns = new THREE.InstancedMesh(columnGeo, columnMat, 24); const matrix = new THREE.Matrix4(); let c = 0;
    for (let x = -42; x <= 42; x += 7.65) { matrix.makeTranslation(x, 4, 4.1); beamMesh.setMatrixAt(c, matrix); for (const z of [1.35, 7.25]) { matrix.makeTranslation(x, 2, z); columns.setMatrixAt(c * 2 + (z > 2 ? 1 : 0), matrix); this.colliders.push(new THREE.Box3(new THREE.Vector3(x - .22, 0, z - .22), new THREE.Vector3(x + .22, 3.8, z + .22))); } c++; }
    this.root.add(beamMesh, columns);
  }

  private addStreetBackdrop(): void {
    const win = windowTexture(); const buildingMat = new THREE.MeshStandardMaterial({ color: 0x0b1216, map: win, emissiveMap: win, emissive: 0xa87843, emissiveIntensity: .52, roughness: .9 });
    for (let i = 0; i < 13; i++) { const h = 3 + Math.random() * 9; const b = mesh(new THREE.BoxGeometry(5 + Math.random() * 6, h, 3), buildingMat.clone(), [-58 + i * 10.4, h / 2 - .4, -24 - Math.random() * 8]); this.root.add(b); }
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x111719, roughness: .55, metalness: .65 });
    for (let x = -50; x <= 50; x += 12.5) { const pole = mesh(new THREE.CylinderGeometry(.05, .08, 8, 8), poleMat, [x, 3.5, -15]); this.root.add(pole); }
    const signalPole = mesh(new THREE.CylinderGeometry(.055, .08, 3.4, 8), poleMat, [36, 1.2, -7.5]); const signal = mesh(new THREE.SphereGeometry(.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0x350505, emissive: 0xff160a, emissiveIntensity: 5 }), [36, 2.9, -7.5]); this.root.add(signalPole, signal);
  }

  private async addFurnishings(): Promise<void> {
    this.addBenches(); this.addVendingMachines(); this.addBins(); this.addCameras(); this.addClocksAndSigns(); await this.addPosters();
  }

  private addBenches(): void {
    const group = new THREE.Group(); group.position.set(10, 0, 6.1); const seatMat = new THREE.MeshStandardMaterial({ color: 0x35535a, metalness: .38, roughness: .42 }); const legMat = new THREE.MeshStandardMaterial({ color: 0x1a2225, metalness: .8, roughness: .24 });
    group.add(mesh(new THREE.BoxGeometry(5.2, .12, .62), seatMat, [0, .55, 0]), mesh(new THREE.BoxGeometry(5.2, .72, .09), seatMat, [0, .95, .28]));
    [-1.9, 0, 1.9].forEach((x) => group.add(mesh(new THREE.BoxGeometry(.1, .58, .5), legMat, [x, .28, 0]))); group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    group.userData.inspect = '冷たい樹脂のベンチ。座面に新しい雨粒がある。'; this.targets.bench = group; this.interactables.push(group); this.root.add(group); this.colliders.push(new THREE.Box3(new THREE.Vector3(7.2, 0, 5.45), new THREE.Vector3(12.8, 1.4, 6.75)));
  }

  private addVendingMachines(): void {
    const main = this.createVendingMachine(); main.position.set(-7, 0, 8.25); main.userData.inspect = '販売時刻 0:13。どの商品も少し冷たすぎる。'; this.targets.vending = main; this.interactables.push(main); this.root.add(main);
    const extra = this.createVendingMachine(); extra.position.set(-4.9, 0, 8.25); extra.visible = false; this.targets.extraVending = extra; this.root.add(extra);
    this.colliders.push(new THREE.Box3(new THREE.Vector3(-8.15, 0, 7.7), new THREE.Vector3(-5.85, 2.5, 9.1)));
  }

  private createVendingMachine(): THREE.Group {
    const group = new THREE.Group(); const body = mesh(new THREE.BoxGeometry(1.35, 2.25, .72), new THREE.MeshStandardMaterial({ color: 0xe8ece7, metalness: .25, roughness: .3 }), [0, 1.12, 0]); body.castShadow = true; group.add(body);
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xbddbe0, emissive: 0x9adce8, emissiveIntensity: 2.6, roughness: .22 }); const display = mesh(new THREE.BoxGeometry(1.12, .86, .025), glowMat, [0, 1.52, -.375]); group.add(display); this.targets.vendingProducts ??= display;
    const slot = mesh(new THREE.BoxGeometry(.62, .18, .03), new THREE.MeshStandardMaterial({ color: 0x071014, emissive: 0x14313a, emissiveIntensity: .5 }), [0, .42, -.39]); group.add(slot);
    const rows = new THREE.Group(); for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { const canMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((x + y * .12) / 7, .42, .55), metalness: .4, roughness: .28 }); rows.add(mesh(new THREE.CylinderGeometry(.055, .055, .15, 8), canMat, [-.46 + x * .185, 1.79 - y * .27, -.405], [Math.PI / 2, 0, 0])); } group.add(rows); this.targets.productRows ??= rows;
    return group;
  }

  private addBins(): void {
    const group = new THREE.Group(); group.position.set(22, 0, 8.35); const mat = new THREE.MeshStandardMaterial({ color: 0x26353a, metalness: .65, roughness: .32 });
    [-.42, .42].forEach((x, i) => { const bin = mesh(new THREE.BoxGeometry(.72, 1.05, .6), mat, [x, .52, 0]); group.add(bin); const sign = new DynamicSign(i ? 'PET' : 'かん', { width: 256, height: 128, background: i ? '#3b6c85' : '#69762d', color: '#fff', font: '700 48px sans-serif' }); group.add(mesh(new THREE.PlaneGeometry(.42, .2), new THREE.MeshBasicMaterial({ map: sign.texture }), [x, .8, -.306])); });
    group.userData.inspect = '分別ごみ箱。中は空だ。'; this.targets.bin = group; this.interactables.push(group); this.root.add(group); this.colliders.push(new THREE.Box3(new THREE.Vector3(21.05, 0, 7.9), new THREE.Vector3(22.95, 1.25, 8.8)));
  }

  private addCameras(): void {
    for (const [x, yaw] of [[-25, .5], [25, -.5]] as const) { const pivot = new THREE.Group(); pivot.position.set(x, 3.55, 7.25); pivot.rotation.y = yaw; const body = mesh(new THREE.BoxGeometry(.55, .25, .22), new THREE.MeshStandardMaterial({ color: 0xd3d9d7, metalness: .4, roughness: .32 }), [0, 0, -.2]); pivot.add(body); const lens = mesh(new THREE.CylinderGeometry(.07, .1, .12, 12), new THREE.MeshStandardMaterial({ color: 0x050607, metalness: .8, roughness: .12 }), [0, 0, -.37], [Math.PI / 2, 0, 0]); pivot.add(lens); this.cameras.push(pivot); this.root.add(pivot); }
    this.targets.camera = this.cameras[0]; this.cameras[0].userData.inspect = '防犯カメラ。赤い作動灯が点いていない。'; this.interactables.push(this.cameras[0]);
  }

  private addClocksAndSigns(): void {
    for (const x of [-18, 30]) { const sign = new DynamicSign('0:13', { width: 512, height: 256, background: '#071014', color: '#ddf3f0', font: '400 126px monospace' }); this.clockSigns.push(sign); const clock = mesh(new THREE.BoxGeometry(1.7, .78, .14), new THREE.MeshStandardMaterial({ color: 0x101719, metalness: .55, roughness: .3 }), [x, 3.25, 1.25]); const face = mesh(new THREE.PlaneGeometry(1.52, .59), new THREE.MeshBasicMaterial({ map: sign.texture, toneMapped: false }), [x, 3.25, 1.174], [0, Math.PI, 0]); this.root.add(clock, face); face.userData.inspect = 'デジタル時計は 0:13 から動かない。'; this.interactables.push(face); }
    const station = new DynamicSign('雫ヶ丘', { background: '#eef1ec', color: '#0c181a', accent: '#4b7977', subtext: 'しずくがおか  SHIZUKUGAOKA', font: '700 70px sans-serif' }); this.signs.station = station;
    for (const x of [-31, 2, 34]) { const face = mesh(new THREE.PlaneGeometry(4.3, 1.35), new THREE.MeshBasicMaterial({ map: station.texture }), [x, 2.55, 7.18], [0, Math.PI, 0]); this.root.add(face); if (!this.targets.stationSign) this.targets.stationSign = face; }
    const board = new DynamicSign('終電　回送', { width: 900, height: 220, background: '#060b0c', color: '#e9a84d', font: '500 58px monospace', subtext: 'Last train  Out of service' }); this.signs.board = board; const boardMesh = mesh(new THREE.PlaneGeometry(5.4, 1.32), new THREE.MeshBasicMaterial({ map: board.texture, toneMapped: false }), [17, 3.1, 1.18], [0, Math.PI, 0]); boardMesh.userData.inspect = '「回送」。到着時刻だけが空欄だ。'; this.targets.board = boardMesh; this.interactables.push(boardMesh); this.root.add(boardMesh);
    const column = new DynamicSign('3', { width: 256, height: 256, background: '#e7e9df', color: '#182326', font: '700 150px sans-serif' }); this.signs.column = column; const colMesh = mesh(new THREE.PlaneGeometry(.55, .55), new THREE.MeshBasicMaterial({ map: column.texture }), [-3.8, 2, 7.03], [0, Math.PI, 0]); this.targets.columnSign = colMesh; this.root.add(colMesh);
  }

  private async addPosters(): Promise<void> {
    let coastal: THREE.Texture;
    try { coastal = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}assets/coastal-poster.webp`); coastal.colorSpace = THREE.SRGBColorSpace; coastal.anisotropy = this.quality === 'high' ? 8 : 2; } catch { coastal = posterTexture('海へ', '始発で会いに行く', ['#305a68', '#a6b3a1']); }
    const textures = [coastal, posterTexture('眠れない夜に', '静かな一杯を', ['#693d35', '#161e22']), posterTexture('0:13', '駅でお待ちください', ['#1d2930', '#090c0e'])];
    [-15, 3, 27].forEach((x, i) => { const frame = mesh(new THREE.BoxGeometry(1.72, 2.45, .08), new THREE.MeshStandardMaterial({ color: 0x222b2d, metalness: .65, roughness: .26 }), [x, 1.8, 9.18]); const poster = mesh(new THREE.PlaneGeometry(1.55, 2.23), new THREE.MeshStandardMaterial({ map: textures[i], emissiveMap: textures[i], emissive: 0xffffff, emissiveIntensity: .08, roughness: .48 }), [x, 1.8, 9.132]); poster.userData.inspect = i === 2 ? '「0:13　駅でお待ちください」。発行日は読めない。' : 'どこにでもありそうな駅貼り広告。'; this.interactables.push(poster); this.root.add(frame, poster); if (i === 2) this.targets.poster = poster; });
  }

  private addDecisions(): void {
    const exit = new DynamicSign('出口 →', { width: 768, height: 220, background: '#183e39', color: '#eef5ef', font: '700 76px sans-serif', subtext: 'EXIT / 改札口' });
    const returnSign = new DynamicSign('← ホーム', { width: 768, height: 220, background: '#24343a', color: '#eef5ef', font: '700 72px sans-serif', subtext: 'PLATFORM' });
    const right = mesh(new THREE.PlaneGeometry(4.4, 1.25), new THREE.MeshBasicMaterial({ map: exit.texture }), [44.7, 2.65, 4.7], [0, -Math.PI / 2, 0]); const left = mesh(new THREE.PlaneGeometry(4.4, 1.25), new THREE.MeshBasicMaterial({ map: returnSign.texture }), [-44.7, 2.65, 4.7], [0, Math.PI / 2, 0]); this.root.add(right, left);
    for (const x of [-47.2, 47.2]) { const wall = mesh(new THREE.BoxGeometry(2.5, 4.4, 10), new THREE.MeshStandardMaterial({ color: 0x263237, roughness: .62 }), [x, 2, 4.6]); this.root.add(wall); }
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight(0x8ca6ac, 0x171819, .9), new THREE.AmbientLight(0x607579, .3)); const moon = new THREE.DirectionalLight(0x8aa5b4, .72); moon.position.set(-18, 28, -18); moon.castShadow = this.quality !== 'low'; moon.shadow.mapSize.set(this.quality === 'high' ? 2048 : 1024, this.quality === 'high' ? 2048 : 1024); moon.shadow.camera.left = -50; moon.shadow.camera.right = 50; moon.shadow.camera.top = 25; moon.shadow.camera.bottom = -25; this.scene.add(moon);
    for (let i = 0; i < 12; i++) { const x = -40 + i * 7.3; const warm = i % 4 === 0; const mat = new THREE.MeshStandardMaterial({ color: warm ? 0xffe7c2 : 0xdaf4ef, emissive: warm ? 0xffc77a : 0xbdeee8, emissiveIntensity: 3.2, roughness: .3 }); const fixture = mesh(new THREE.BoxGeometry(3.4, .08, .22), mat, [x, 3.94, 4.1]); this.lightFixtures.push(fixture); this.root.add(fixture); if (i % 3 === 1 && this.quality !== 'low') { const light = new THREE.PointLight(warm ? 0xffd39c : 0xc9fff5, warm ? 38 : 32, 13, 2); light.position.set(x, 3.7, 4.1); light.castShadow = this.quality === 'high' && i % 6 === 1; this.scene.add(light); } }
    this.targets.light = this.lightFixtures[5]; const vendingLight = new THREE.PointLight(0xb5edf4, 18, 9, 2); vendingLight.position.set(-7, 1.4, 7); this.scene.add(vendingLight);
  }

  private addRain(): void { this.root.add(this.rain); const puddleMat = new THREE.MeshPhysicalMaterial({ color: 0x23373d, transparent: true, opacity: .46, roughness: .08, metalness: .18, clearcoat: 1 }); for (let i = 0; i < 18; i++) { const p = mesh(new THREE.CircleGeometry(.35 + Math.random() * 1.2, 18), puddleMat, [-43 + Math.random() * 86, .012, 1 + Math.random() * 8], [-Math.PI / 2, 0, Math.random() * Math.PI]); p.scale.x = .4 + Math.random(); this.root.add(p); } }

  private addGhostsAndTrain(): void {
    const ghostMat = new THREE.MeshBasicMaterial({ color: 0x050708, transparent: true, opacity: .82 }); const ghost = new THREE.Group(); ghost.add(mesh(new THREE.CapsuleGeometry(.36, 1.05, 5, 10), ghostMat, [0, 1.05, 0]), mesh(new THREE.SphereGeometry(.31, 12, 8), ghostMat, [0, 2.02, 0])); ghost.position.set(20, 0, -10.6); ghost.visible = false; this.targets.ghost = ghost; this.root.add(ghost);
    const train = new THREE.Group(); const bodyMat = new THREE.MeshStandardMaterial({ color: 0x889a9b, metalness: .68, roughness: .28 }); const body = mesh(new THREE.BoxGeometry(24, 3.2, 3.2), bodyMat, [0, 1.4, 0]); train.add(body); const windowMat = new THREE.MeshStandardMaterial({ color: 0x162427, emissive: 0xb3d2c2, emissiveIntensity: 1.7, roughness: .15 }); for (let x = -10; x <= 10; x += 2.2) train.add(mesh(new THREE.PlaneGeometry(1.4, .72), windowMat, [x, 1.75, 1.606], [0, Math.PI, 0])); train.position.set(-90, 0, -4.2); train.visible = false; this.targets.train = train; this.root.add(train);
  }

  update(delta: number, elapsed: number, camera: THREE.Camera): void {
    const pos = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < this.rainPositions.length; i += 3) { this.rainPositions[i] += delta * 1.4; this.rainPositions[i + 1] -= delta * (10 + (i % 9)); if (this.rainPositions[i + 1] < -.2) { this.rainPositions[i + 1] = 11 + Math.random() * 5; this.rainPositions[i] = -65 + Math.random() * 130; } } pos.needsUpdate = true;
    const tick = Math.floor(elapsed * 2); if (tick !== this.clockTick) { this.clockTick = tick; this.updateClocks(tick); }
    const intensity = this.state.lightsFrenzy ? (Math.random() > .42 ? .04 : 5) : (Math.sin(elapsed * 8.3) > .995 ? 1.1 : 3.2); const mat = this.lightFixtures[5]?.material; if (mat instanceof THREE.MeshStandardMaterial) mat.emissiveIntensity = intensity;
    if (this.state.cameraTracks) this.cameras.forEach((c) => c.lookAt(camera.position));
    const ghost = this.targets.ghost; if (this.state.ghostApproaches && ghost) { ghost.visible = true; ghost.position.x = THREE.MathUtils.damp(ghost.position.x, camera.position.x + 7, 1.1, delta); ghost.position.z = -10.6; }
    const train = this.targets.train; if (this.state.trainMoving && train) { this.trainTime += delta; train.visible = true; train.position.x = -85 + (this.trainTime * 22) % 170; }
    if (this.clearTime >= 0 && train) { this.clearTime += delta; train.visible = true; train.position.x = THREE.MathUtils.lerp(-68, 0, Math.min(1, this.clearTime / 5)); }
  }

  inspect(camera: THREE.Camera): string | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0, 0), camera); const hits = ray.intersectObjects(this.interactables, true); const hit = hits.find((h) => h.distance < 4.2); if (!hit) return null; let object: THREE.Object3D | null = hit.object; while (object && !object.userData.inspect) object = object.parent; return object?.userData.inspect as string | null;
  }

  beginClearArrival(): void { this.clearTime = 0; }
  showFinalTime(): void { this.clockSigns.forEach((sign) => sign.draw('0:14')); }
  resetClearArrival(): void { this.clearTime = -1; const train = this.targets.train; if (train) { train.visible = false; train.position.x = -90; } }

  setOutsideDay(active: boolean): void { this.state.outsideDay = active; this.scene.background = active ? new THREE.Color(0xa9c9cd) : this.normalBackground; if (this.scene.fog) this.scene.fog.color.copy(active ? new THREE.Color(0xb5d1d2) : this.normalFog); }

  resetDynamicState(): void {
    this.state.clockMode = 'normal'; this.state.cameraTracks = false; this.state.ghostApproaches = false; this.state.lightsFrenzy = false; this.state.trainMoving = false; this.trainTime = 0; this.setOutsideDay(false);
    const ghost = this.targets.ghost; if (ghost) { ghost.visible = false; ghost.position.set(20, 0, -10.6); }
    const train = this.targets.train; if (train && this.clearTime < 0) { train.visible = false; train.position.set(-90, 0, -4.2); }
    this.signs.station.draw('雫ヶ丘', 'しずくがおか  SHIZUKUGAOKA'); this.signs.board.draw('終電　回送', 'Last train  Out of service'); this.signs.column.draw('3');
    this.targets.bench?.position.set(10, 0, 6.1); if (this.targets.bin) this.targets.bin.visible = true; if (this.targets.extraVending) this.targets.extraVending.visible = false; if (this.targets.light) this.targets.light.visible = true; if (this.targets.camera) this.targets.camera.rotation.y = .5;
    this.cameras.forEach((camera, index) => camera.rotation.set(0, index === 0 ? .5 : -.5, 0));
    if (this.targets.productRows) this.targets.productRows.scale.set(1, 1, 1);
    if (this.targets.poster) this.targets.poster.scale.set(1, 1, 1);
    this.root.scale.x = 1;
  }

  private updateClocks(tick: number): void {
    let text = '0:13'; const seconds = tick % 60;
    if (this.state.clockMode === 'wrong') text = '0:12';
    if (this.state.clockMode === 'midnight') text = '0:00';
    if (this.state.clockMode === 'reverse') text = `0:13 ${String(59 - seconds).padStart(2, '0')}`;
    if (this.state.clockMode === 'frozen') text = '0:13:13';
    this.clockSigns.forEach((sign) => sign.draw(text));
  }
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material); result.position.set(...position); result.rotation.set(...rotation); return result;
}
