# 終電 0:13

深夜0:13の無人駅を歩き、「いつものホーム」と異変の差を見極める一人称3D心理サスペンスです。異変がなければ出口へ進み、異変を感じたら来た道を引き返します。7回正しく判断すると終電が到着し、3回誤るとゲームオーバーです。

## Play

公開版: **https://yuki-afroboy.github.io/last-train-v2/**

PCブラウザはChrome / Edge / Firefox / Safariの現行版を推奨します。ヘッドフォン推奨です。

## 操作

### PC

- `WASD`: 移動
- マウス: 視点
- `Shift`: 速歩き
- `E`: 調べる
- `Esc`: ポーズ

### Smartphone / Tablet

- 画面左のパッド: 移動
- 画面右側ドラッグ: 視点
- 「調べる」ボタン: 調査
- 横向き推奨

## ゲームシステム

- 初回ループは普通のホーム。以後は「正常」または20種の異変から選択されます。
- 直近5件の異変を候補から外し、同じ異変の短期連続を防ぎます。
- 進行に応じて強い異変を解禁し、フォグ・露出・Bloomも緊張側へ変化します。
- Best Progress、クリア回数、音量、マウス感度、画質設定を`localStorage`へ保存します。
- Development限定で `F1` デバッグ表示、`F2` 異変強制、`F3` 正常強制、`F4` 進行度加算が利用できます。本番ビルドでは除去されます。

## 技術構成

- Three.js 0.179 — WebGL 3D、PBR、影、Fog、ACES Tone Mapping、Bloom
- TypeScript 5.9 — strict mode
- Vite 7 — 開発サーバー / 静的production build
- Web Audio API — 外部音源なしのプロシージャル環境音・足音・空間音
- CanvasTexture — 駅名標、時計、電光掲示板、ポスターのデータ駆動表示
- Vitest — 進行管理、再現乱数、異変強制制御の単体テスト
- GitHub Actions / GitHub Pages — pushごとのテスト、ビルド、HTTPS公開

Three.js + Viteを採用した理由は、Web公開を前提にPBR・ポストプロセス・Pointer Lock・Web Audioを小さな静的成果物へまとめられ、GitHub Pages上でサーバー処理なしに動かせるためです。

## 開発

Node.js 20以上とpnpm 11を使用します。

```bash
pnpm install
pnpm dev
```

表示された`http://localhost:5173/`を開きます。

## Test / Production build

```bash
pnpm test
pnpm build
pnpm preview
```

成果物は`dist/`へ出力されます。`base: './'`のため、ドメイン直下でもサブパスでもアセット参照が崩れません。

## Deploy

`main`へpushすると`.github/workflows/deploy.yml`が以下を実行します。

1. frozen lockfileで依存関係を復元
2. Vitestを実行
3. production build
4. GitHub Pagesを有効化
5. `dist/`をPagesへデプロイ

手動実行はGitHubの **Actions → Build, test and deploy → Run workflow** から可能です。

## Repository

```text
src/
  anomalies/   データ駆動異変定義・選択/履歴管理
  audio/       Web Audio環境音・足音・演出音
  core/        Game、描画、進行、保存、共通型
  player/      PC/Mobile入力、移動、衝突、Pointer Lock
  station/     駅ホーム、雨、PBR材質、CanvasTexture
  ui/          タイトル、HUD、設定、結果画面
public/assets/ 公開用最適化画像
.github/       GitHub Pages CI/CD
```

外部/生成アセットの記録は[ASSETS.md](./ASSETS.md)を参照してください。
