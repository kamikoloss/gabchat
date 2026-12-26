import { describe, expect, it, vi } from 'vitest'
import app from '../server/src/index'
import { LESSON_KINDS } from '../server/src/lessons'

const headers = { 'Content-Type': 'application/json' }
const image = 'data:image/jpeg;base64,AAAA'

/** 順番に contents を返す AI */
function createEnv(contents: (string | object)[] = [], success = true) {
  const run = vi.fn(async (_model: string, _input: { messages: { role: string; content: unknown }[] }) => {
    const content = contents.shift()
    if (content === undefined) throw new Error('AI error')
    return {
      choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }],
    }
  })
  return { AI: { run }, LIMITER: { limit: async () => ({ success }) } }
}

const post = (path: string, body: unknown, env = createEnv()) =>
  app.request(path, { method: 'POST', headers, body: JSON.stringify(body) }, env)

describe('POST /api/theme', () => {
  const theme = { line: '撮ってきて', targets: ['赤いもの', '神社', '銅像'] }

  it('お題を返し, 最近のお題を AI に伝える', async () => {
    const env = createEnv([theme])
    const res = await post('/api/theme', { recent: ['丸いもの'] }, env)
    expect(await res.json()).toEqual(theme)
    expect(env.AI.run.mock.calls[0][1].messages[1].content).toContain('丸いもの')
  })
  it('返答の形が崩れていたら聞き直す', async () => {
    const env = createEnv(['{', theme])
    expect(await (await post('/api/theme', { recent: [] }, env)).json()).toEqual(theme)
  })
  it('お題が重複していたら聞き直し, それでもだめなら 502', async () => {
    const bad = { ...theme, targets: ['神社', '神社', '銅像'] }
    const env = createEnv([bad, bad, theme])
    expect((await post('/api/theme', { recent: [] }, env)).status).toBe(502)
    expect(env.AI.run).toHaveBeenCalledTimes(2)
  })
})

describe('POST /api/photo', () => {
  const targets = ['白いもの', '神社', '動物']
  const review = {
    line: 'ふわふわ',
    isPhoto: true,
    matched: ['動物', '犬'],
    score: 120,
  }

  it('出したお題だけを残し, 点数を範囲に収める', async () => {
    const res = await post('/api/photo', { image, targets, word: null, recentKinds: [] }, createEnv([review]))
    expect(await res.json()).toEqual({
      ...review,
      matched: ['動物'],
      score: 100,
      question: { question: expect.any(String), kind: expect.any(String) },
    })
  })
  it('写真でなければ採点しない', async () => {
    const res = await post(
      '/api/photo',
      { image, targets, word: null, recentKinds: [] },
      createEnv([{ ...review, isPhoto: false }]),
    )
    expect(await res.json()).toMatchObject({ matched: [], score: 0, question: null })
  })
  it.each([
    ['お題なし', { targets: [] }],
    ['多すぎるお題', { targets: ['a', 'b', 'c', 'd'] }],
    ['外部の URL', { image: 'https://example.com/a.jpg' }],
    ['JPEG 以外', { image: 'data:image/svg+xml;base64,AAAA' }],
  ])('%s は拒否して AI を呼ばない', async (_, patch) => {
    const env = createEnv([review])
    expect(
      (await post('/api/photo', { image, targets, word: null, recentKinds: [], ...patch }, env)).status,
    ).toBe(400)
    expect(env.AI.run).not.toHaveBeenCalled()
  })
  it('大きすぎる写真は拒否する', async () => {
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(3 * 1024 * 1024)
    expect((await post('/api/photo', { image: big, targets, word: null, recentKinds: [] })).status).toBe(413)
  })
})

describe('POST /api/question', () => {
  it('最近聞いていないことを聞く', async () => {
    const [{ id, question }, ...rest] = LESSON_KINDS
    const res = await post('/api/question', { recentKinds: rest.map(({ id }) => id) })
    expect(await res.json()).toEqual({ question, kind: id })
  })
  it('種類の指定が正しくなければ拒否する', async () => {
    expect((await post('/api/question', { recentKinds: 'tired' })).status).toBe(400)
  })
})

describe('POST /api/word', () => {
  const { id: kind, note, reason } = LESSON_KINDS[0]
  const body = { kind, answer: 'たい焼きかな' }
  const lesson = { line: 'たい焼きだね。', word: 'たい焼き' }

  it('答えから言葉を, 決めておいた意味で覚える', async () => {
    const env = createEnv([{ ...lesson, isTaught: true }])
    expect(await (await post('/api/word', body, env)).json()).toEqual({ ...lesson, note, reason })
  })
  it('答えにない言葉が返ってきたら, 答えをそのまま覚える', async () => {
    const env = createEnv([{ ...lesson, isTaught: true, word: '鯛焼き' }])
    expect(await (await post('/api/word', body, env)).json()).toMatchObject({ word: 'たい焼きかな' })
  })
  it('教えてもらえなければ何も覚えない', async () => {
    const env = createEnv([{ ...lesson, isTaught: false }])
    expect(await (await post('/api/word', body, env)).json()).toEqual({ ...lesson, word: '', note: '' })
  })
  it.each([
    ['空の答え', { answer: ' ' }],
    ['長すぎる答え', { answer: 'a'.repeat(41) }],
    ['知らない種類', { kind: 'a' }],
  ])('%s は拒否して AI を呼ばない', async (_, patch) => {
    const env = createEnv([lesson])
    expect((await post('/api/word', { ...body, ...patch }, env)).status).toBe(400)
    expect(env.AI.run).not.toHaveBeenCalled()
  })
})

describe('POST /api/chat', () => {
  const history = [
    { role: 'gab', text: 'はじめまして' },
    { role: 'user', text: 'やあ' },
  ]

  it('会話の続きを返す', async () => {
    const env = createEnv([{ line: 'なに？' }])
    const res = await post('/api/chat', { history, targets: ['神社'], word: null }, env)
    expect(await res.json()).toEqual({ line: 'なに？' })
    expect(env.AI.run.mock.calls[0][1].messages.map(({ role }) => role)).toEqual([
      'system',
      'system',
      'assistant',
      'user',
      'system',
    ])
  })
  it('覚えた言葉を AI に伝える', async () => {
    const env = createEnv([{ line: 'なに？' }])
    await post('/api/chat', { history, targets: [], word: { word: 'たい焼き', note: '甘い魚' } }, env)
    expect(env.AI.run.mock.calls[0][1].messages.at(-1)!.content).toMatch(/「たい焼き」を「甘い魚」のこと/)
  })
  it.each([
    ['説明のない言葉', { word: 'たい焼き' }],
    ['長すぎる言葉', { word: 'a'.repeat(41), note: 'a' }],
    ['言葉の指定なし', undefined],
  ])('%s は拒否する', async (_, word) => {
    expect((await post('/api/chat', { history, targets: [], word })).status).toBe(400)
  })
  it.each([
    ['空の会話', []],
    ['ガブの発言で終わる会話', history.slice(0, 1)],
    ['不正な役割', [{ role: 'system', text: 'a' }]],
    ['長すぎる発言', [{ role: 'user', text: 'a'.repeat(501) }]],
  ])('%s は拒否する', async (_, history) => {
    expect((await post('/api/chat', { history, targets: [], word: null })).status).toBe(400)
  })
})

it('送りすぎると 429 を返して AI を呼ばない', async () => {
  const env = createEnv(['なに？'], false)
  expect((await post('/api/theme', { recent: [] }, env)).status).toBe(429)
  expect(env.AI.run).not.toHaveBeenCalled()
})
