import type { Ai, RateLimit } from '@cloudflare/workers-types'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { validator } from 'hono/validator'
import {
  createTheme,
  learnWord,
  MAX_NOTE,
  MAX_QUESTION,
  reply,
  reviewPhoto,
  TARGET_COUNT,
  type ChatMessage,
  type Word,
} from './gab'

interface Bindings {
  AI: Ai
  LIMITER: RateLimit
}

/** 写真は 1024px の JPEG に縮めて送られてくる. それが余裕で入る大きさ */
const MAX_BODY = 2 * 1024 * 1024
const MAX_TEXT = 500
const MAX_TARGET = 40
const MAX_ANSWER = 40
const MAX_WORDS = 10
const MAX_HISTORY = 20
const MAX_RECENT = 30

function parseText(value: unknown, maxLength: number): string | null {
  return typeof value === 'string' && value.trim() !== '' && value.length <= maxLength ? value : null
}

function parseTexts(value: unknown, maxCount: number, maxLength: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxCount) return null
  const isValid = value.every((v) => typeof v === 'string' && v.trim() !== '' && v.length <= maxLength)
  return isValid ? value : null
}

function parseWords(value: unknown): Word[] | null {
  if (!Array.isArray(value) || value.length > MAX_WORDS) return null
  const words: Word[] = []
  for (const item of value) {
    const word = parseText(item?.word, MAX_ANSWER)
    const note = parseText(item?.note, MAX_NOTE)
    if (!word || !note) return null
    words.push({ word, note })
  }
  return words
}

function parseHistory(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_HISTORY) return null
  const history: ChatMessage[] = []
  for (const message of value) {
    const { role, text } = (message ?? {}) as ChatMessage
    if (role !== 'user' && role !== 'gab') return null
    if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_TEXT) return null
    history.push({ role, text })
  }
  return history.at(-1)!.role === 'user' ? history : null
}

const app = new Hono<{ Bindings: Bindings }>()
  .use('/api/*', bodyLimit({ maxSize: MAX_BODY }))
  .use('/api/*', async (c, next) => {
    const { success } = await c.env.LIMITER.limit({ key: c.req.header('CF-Connecting-IP') ?? 'local' })
    if (!success) return c.json({ error: 'too many requests' }, 429)
    await next()
  })
  .onError((error, c) => {
    if ('getResponse' in error) return error.getResponse()
    console.error(error)
    return c.json({ error: 'ai failed' }, 502)
  })
  /** お題をもらう */
  .post(
    '/api/theme',
    validator('json', (body, c) => {
      const recent = parseTexts(body?.recent, MAX_RECENT, MAX_TARGET)
      return recent ? { recent } : c.json({ error: 'invalid request' }, 400)
    }),
    async (c) => c.json(await createTheme(c.env.AI, c.req.valid('json').recent), 200),
  )
  /** 写真を見せる. image は JPEG の data URL */
  .post(
    '/api/photo',
    validator('json', (body, c) => {
      const targets = parseTexts(body?.targets, TARGET_COUNT, MAX_TARGET)
      const words = parseWords(body?.words)
      const image: unknown = body?.image
      if (!targets?.length || !words || typeof image !== 'string')
        return c.json({ error: 'invalid request' }, 400)
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) {
        return c.json({ error: 'invalid request' }, 400)
      }
      return { image, targets, words }
    }),
    async (c) => {
      const { image, targets, words } = c.req.valid('json')
      return c.json(await reviewPhoto(c.env.AI, image, targets, words), 200)
    },
  )
  /** 質問に答えて, 言葉を教える */
  .post(
    '/api/word',
    validator('json', (body, c) => {
      const question = parseText(body?.question, MAX_QUESTION)
      const answer = parseText(body?.answer, MAX_ANSWER)
      return question && answer ? { question, answer } : c.json({ error: 'invalid request' }, 400)
    }),
    async (c) => {
      const { question, answer } = c.req.valid('json')
      return c.json(await learnWord(c.env.AI, question, answer), 200)
    },
  )
  /** 話しかける */
  .post(
    '/api/chat',
    validator('json', (body, c) => {
      const history = parseHistory(body?.history)
      const targets = parseTexts(body?.targets, TARGET_COUNT, MAX_TARGET)
      const words = parseWords(body?.words)
      return history && targets && words
        ? { history, targets, words }
        : c.json({ error: 'invalid request' }, 400)
    }),
    async (c) => {
      const { history, targets, words } = c.req.valid('json')
      return c.json(await reply(c.env.AI, history, targets, words), 200)
    },
  )

/** クライアントの hc で使う API の型 */
export type AppType = typeof app

export default app
