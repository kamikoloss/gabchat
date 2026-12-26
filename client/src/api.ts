import { hc } from 'hono/client'
import type { AppType } from '../../server/src/index'
import type { ChatMessage, Lesson, Reply, Review, Theme, Word } from '../../server/src/gab'
import type { Question } from '../../server/src/lessons'

export type { ChatMessage, Lesson, Question, Reply, Review, Theme, Word }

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

export async function sendPhoto(
  image: string,
  targets: string[],
  word: Word | null,
  recentKinds: string[],
): Promise<Review & { question: Question | null }> {
  const res = await client.api.photo.$post({ json: { image, targets, word, recentKinds } }, options())
  check(res)
  return (await res.json()) as Review & { question: Question | null }
}

export async function fetchQuestion(recentKinds: string[]): Promise<Question> {
  const res = await client.api.question.$post({ json: { recentKinds } }, options())
  check(res)
  return (await res.json()) as Question
}

export async function sendAnswer(kind: string, answer: string): Promise<Lesson> {
  const res = await client.api.word.$post({ json: { kind, answer } }, options())
  check(res)
  return (await res.json()) as Lesson
}

export async function sendChat(history: ChatMessage[], targets: string[], word: Word | null): Promise<Reply> {
  const res = await client.api.chat.$post({ json: { history, targets, word } }, options())
  check(res)
  return (await res.json()) as Reply
}
