# Assets

| File / system | Purpose | Source | License / note |
|---|---|---|---|
| `public/assets/coastal-poster.webp` | 駅貼り旅行広告 | OpenAI ImageGenで本プロジェクト専用に生成したオリジナル画像 | 外部素材・商標・透かしなし。生成プロンプトは下記。 |
| Procedural canvas textures | コンクリート、駅名標、電光掲示板、ポスター、遠景窓 | `src/station/textures.ts` | プロジェクト内生成。外部素材なし。 |
| Procedural Web Audio | 雨、電気ハム、足音、金属音、列車低音 | `src/audio/AudioSystem.ts` | プロジェクト内生成。外部音源なし。 |

## Image generation prompt

Built-in ImageGenを使用。用途は「深夜の日本の駅に掲示する、夜明け前の静かな海辺と橋を渡るローカル列車の縦長旅行広告」。写実的、寒色、上部に余白、人物・文字・ロゴ・商標・透かしなしを指定しました。生成PNGをゲーム用途に768×1152 / WebP quality 80へ最適化しています。

## Runtime dependencies

- Three.js — MIT License
- Vite — MIT License
- TypeScript — Apache-2.0 License
- Vitest — MIT License
