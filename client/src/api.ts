import { hc } from 'hono/client'
import type { AppType } from '../../server/src/index'
import type { ChatMessage, Mood, Reply, Review, Theme } from '../../server/src/gab'

export type { ChatMessage, Mood, Reply, Review, Theme }

const TIMEOUT = 60_000

/** 短い間に送りすぎて断られた */
export class TooManyRequestsError extends Error {}

// 型はサーバーの実装から共有する. import type なのでサーバーのコードは含まれない
const client = hc<AppType>('/')

const options = () => ({ init: { signal: AbortSignal.timeout(TIMEOUT) } })

function check(res: { ok: boolean; status: number }): void {
  if (res.status === 429) throw new TooManyRequestsError()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
}

export async function fetchTheme(recent: string[]): Promise<Theme> {
  const res = await client.api.theme.$post({ json: { recent } }, options())
  check(res)
  return (await res.json()) as Theme
}

export async function sendPhoto(image: string, targets: string[]): Promise<Review> {
  const res = await client.api.photo.$post({ json: { image, targets } }, options())
  check(res)
  return (await res.json()) as Review
}

export async function sendChat(history: ChatMessage[], targets: string[]): Promise<Reply> {
  const res = await client.api.chat.$post({ json: { history, targets } }, options())
  check(res)
  return (await res.json()) as Reply
}
