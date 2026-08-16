import * as THREE from 'three';
import type { AudioSystem } from '../audio/AudioSystem';
import type { Station } from '../station/Station';

export type AnomalyTier = 'subtle' | 'medium' | 'strong' | 'experiential';

export interface AnomalyContext { station: Station; audio: AudioSystem; }
export interface AnomalyDefinition {
  id: string;
  label: string;
  tier: AnomalyTier;
  minProgress?: number;
  weight?: number;
  apply: (context: AnomalyContext) => () => void;
}

export const ANOMALIES: readonly AnomalyDefinition[] = [
  anomaly('clock-0012', '時計が0:12', 'subtle', ({ station }) => { station.state.clockMode = 'wrong'; return () => { station.state.clockMode = 'normal'; }; }),
  anomaly('bench-shift', 'ベンチがずれている', 'subtle', ({ station }) => { station.targets.bench.position.x += .72; station.targets.bench.rotation.y = .025; return () => { station.targets.bench.position.set(10, 0, 6.1); station.targets.bench.rotation.y = 0; }; }),
  anomaly('product-thin', '自販機の商品だけ細い', 'subtle', ({ station }) => { station.targets.productRows.scale.x = .58; return () => station.targets.productRows.scale.set(1, 1, 1); }),
  anomaly('column-13', '柱番号が13', 'subtle', ({ station }) => { station.signs.column.draw('13'); return () => station.signs.column.draw('3'); }),
  anomaly('station-rename', '駅名が知らない地名', 'subtle', ({ station }) => { station.signs.station.draw('零ヶ丘', 'れいがおか  REIGAOKA'); return () => station.signs.station.draw('雫ヶ丘', 'しずくがおか  SHIZUKUGAOKA'); }),
  anomaly('light-out', '蛍光灯が1本消灯', 'subtle', ({ station }) => { station.targets.light.visible = false; return () => { station.targets.light.visible = true; }; }),
  anomaly('bin-missing', 'ごみ箱が消える', 'subtle', ({ station }) => { station.targets.bin.visible = false; return () => { station.targets.bin.visible = true; }; }),
  anomaly('poster-narrow', '広告の幅が違う', 'subtle', ({ station }) => { station.targets.poster.scale.x = .62; return () => station.targets.poster.scale.set(1, 1, 1); }),
  anomaly('clock-reverse', '時計の秒が逆行', 'medium', ({ station }) => { station.state.clockMode = 'reverse'; return () => { station.state.clockMode = 'normal'; }; }, 1),
  anomaly('camera-follow', '防犯カメラが追う', 'medium', ({ station }) => { station.state.cameraTracks = true; return () => { station.state.cameraTracks = false; station.targets.camera.rotation.y = .5; }; }, 1),
  anomaly('extra-vending', '自販機が1台増える', 'medium', ({ station }) => { station.targets.extraVending.visible = true; return () => { station.targets.extraVending.visible = false; }; }, 1),
  anomaly('impossible-board', '存在しない列車表示', 'medium', ({ station }) => { station.signs.board.draw('0:13　零号線', '行先：ここ'); return () => station.signs.board.draw('終電　回送', 'Last train  Out of service'); }, 1),
  anomaly('platform-watcher', '向かいのホームの人影', 'medium', ({ station }) => { station.targets.ghost.visible = true; station.targets.ghost.position.set(20, 0, -10.6); return () => { station.targets.ghost.visible = false; }; }, 2),
  anomaly('approaching-shadow', '振り返るたび近づく影', 'experiential', ({ station }) => { station.state.ghostApproaches = true; return () => { station.state.ghostApproaches = false; station.targets.ghost.visible = false; station.targets.ghost.position.set(20, 0, -10.6); }; }, 2),
  anomaly('behind-footsteps', '背後から足音', 'experiential', ({ audio }) => { const timer = window.setTimeout(() => audio.ghostFootsteps(), 2800); return () => clearTimeout(timer); }, 2),
  anomaly('all-midnight', 'すべての時計が0:00', 'strong', ({ station }) => { station.state.clockMode = 'midnight'; return () => { station.state.clockMode = 'normal'; }; }, 3),
  anomaly('outside-day', '駅の外だけが夜明け', 'strong', ({ station }) => { station.setOutsideDay(true); return () => station.setOutsideDay(false); }, 3),
  anomaly('silent-train', '無音の回送列車', 'strong', ({ station }) => { station.state.trainMoving = true; return () => { station.state.trainMoving = false; station.targets.train.visible = false; station.targets.train.position.set(-90, 0, -4.2); }; }, 3),
  anomaly('fluorescent-panic', '蛍光灯が不規則に明滅', 'strong', ({ station }) => { station.state.lightsFrenzy = true; return () => { station.state.lightsFrenzy = false; const mat = (station.targets.light as THREE.Mesh).material; if (mat instanceof THREE.MeshStandardMaterial) mat.emissiveIntensity = 3.2; }; }, 4),
  anomaly('platform-stretch', 'ホームがわずかに伸びる', 'strong', ({ station }) => { station.root.scale.x = 1.09; return () => { station.root.scale.x = 1; }; }, 4),
] as const;

function anomaly(id: string, label: string, tier: AnomalyTier, apply: AnomalyDefinition['apply'], minProgress = 0, weight = 1): AnomalyDefinition {
  return { id, label, tier, apply, minProgress, weight };
}
