import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'gabchat',
    compatibilityDate: '2026-12-01',
    // 版ごとの URL は使わない. AI の利用枠を本番と分け合うため
    previewUrls: false,
    entrypoint: 'server/src/index.ts',
    assets: {
      runWorkerFirst: ['/api/*'],
    },
    env: {
      AI: bindings.ai(),
      // AI の使いすぎを防ぐ. 接続元ごとに数える
      LIMITER: bindings.rateLimit({ namespace: '1001', simple: { limit: 20, period: 60 } }),
    },
  },
})
