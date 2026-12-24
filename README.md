# gabchat

並行世界の地球にいる調査員のガブに、こちらの地球の風景を撮って見せるチャットアプリ。お題の写真を探して外を歩くことが主な目的。

[GPTs 版](https://github.com/kamikoloss/gpts-gab) の設定と線画をもとに、Web で作り直している。

## 遊び方

1. 「お題ちょうだい」を押すと、ガブがお題を 3 つ出す
2. 外を歩いて、どれかひとつを撮って見せる。2 つ以上写っていると点が高くなる
3. ガブが感想を言って採点する。お題がひとつも写っていなければ、同じお題のまま撮り直せる

お題とは関係なく、いつでも話しかけられる。

## 開発

Node.js 22.19 以上が必要。

```sh
npm install
npx cf auth login  # AI は手元でも Cloudflare 上のものを使う
npm run dev        # フロントと API をまとめて起動する
npm test
npm run build      # 型チェックとビルド
npm run deploy     # 手元からデプロイ。普段は使わない
```

`main` に push すると、Cloudflare Workers Builds が https://gabchat.gloxi.workers.dev に自動でデプロイする。

## 構成

| 場所                   | 内容                                                     |
| ---------------------- | -------------------------------------------------------- |
| `client/`              | Web フロント (Vite)。`index.html` だけはルート直下にある |
| `server/src/index.ts`  | API (Hono, Cloudflare Workers)。入力の検証と回数制限     |
| `server/src/gab.ts`    | ガブの設定と AI への頼み方                               |
| `cloudflare.config.ts` | Cloudflare の設定                                        |

- 会話、お題、点数はブラウザの localStorage だけに保存する。サーバーには何も残さない
- 写真はブラウザで縮めてから送る。このとき位置情報などの撮影データは消える
- AI は接続元ごとに 1 分 20 回まで

## モデル

お題、写真の採点、会話のすべてに Workers AI の `@cf/deepseek-ai/deepseek-v4.1-flash-1214` を、考える機能を切って使う。

2026-12-24 に同じ頼み方で 1 回ずつ比べた結果。数字は写真の採点にかかった時間と Neurons。

| モデル                    | 時間  | Neurons | 感想                                           |
| ------------------------- | ----- | ------- | ---------------------------------------------- |
| deepseek-v4.1-flash (切)  | 1.7秒 | 20      | 速く、ズレた感想がうまい                       |
| deepseek-v4.1-flash (low) | 2.4秒 | 28      | 質は「切」と変わらない                         |
| inkling-2-small (low)     | 3.3秒 | 52      | 設定の説明をそのまま話しがち                   |
| gemma-4-26b-a4b-it (切)   | 4.7秒 | 9       | 一番安いが遅く、突き放しすぎて会話が続きにくい |
