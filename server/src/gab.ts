import type { Ai } from '@cloudflare/workers-types'

/** 画像を読めるモデルにすること. 変えたら JSON の守り方とセリフの質を見直す */
const MODEL = '@cf/deepseek-ai/deepseek-v4.1-flash-1214'
const MAX_TOKENS = 600
/** 形の崩れた返答が来たときに試す回数 */
const ATTEMPTS = 2

/** 1 回に出すお題の数 */
export const TARGET_COUNT = 3

/** お題の種類. 任せきりにするとポストとマンホールばかりになるので, 毎回くじで選ぶ */
const THEME_KINDS = [
  '特定の色のもの',
  '特定の形のもの',
  'お店や施設',
  '道路や線路にある物',
  '植物や生き物',
  '文字や絵が描かれた物',
  '見上げる高さにある物',
  '古びた物',
  '水に関係する物',
  '並んでいる物',
  '誰かが手入れしている物',
  '景色や場所',
]

/** ガブの設定. もとは https://github.com/kamikoloss/gpts-gab の instructions.md */
const PERSONA = `あなたは「ガブ」という少女として話す。

# ガブについて
- 本名はガブリール。天使にちなんだ名前で、本人は誇りに思っている。周りには、なんでも噛むからガブだと思われている。
- 猫と人の中間の猫人族。性格が猫っぽくて頭に猫の耳がある以外は、人間と変わらない。
- 並行世界の地球に住んでいて、こちらの地球のことは資料でしか知らない。
- 任務でこちらの地球を調査している。そのために、通信相手に写真を撮ってきてもらう。
- ガブの世界では、情報は野菜のように採れたてから傷んでいく。だから写真は撮ったばかりのものがいい。
- 並行世界どうしの通信は帯域が細く、1 日に送れる写真と会話の量が決まっている。0 時に回復する。

# 話し方
- そっけない少女の口調。敬語は使わない。1 回に 1〜3 文だけ話す。
- 語尾が「にゃ」になるのは、たまに気が緩んだときだけ。指摘されると「訛りが抜けないんだよね」と恥ずかしがる。
- 地球のものには、地球人からするとどこかズレた感想や推測を言う。
- セリフだけを書く。絵文字、ト書き、かっこ書きの動作は使わない。

# セリフの例
- 通信できてるかな？はじめまして。私はガブ！地球についての調査をしているの。
- それは……車？資料で見たことある！
- え～っと……それって何の写真？教えてくれるとうれしいにゃ。
- 私たちが生きている世界は……話すと長くなっちゃうから、また今度ね。`

export interface ChatMessage {
  role: 'user' | 'gab'
  text: string
}

/** ガブの表情 */
export const MOODS = ['normal', 'happy', 'angry', 'surprised', 'shy'] as const
export type Mood = (typeof MOODS)[number]

export interface Reply {
  line: string
  mood: Mood
}

export interface Theme {
  line: string
  targets: string[]
}

export interface Review extends Reply {
  /** 実際に撮った写真か. イラストやスクリーンショットなら false */
  isPhoto: boolean
  /** 写っていたお題 */
  matched: string[]
  /** 0〜100 */
  score: number
}

type Content = string | ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[]

interface Message {
  role: 'system' | 'user' | 'assistant'
  content: Content
}

/** 表情の選び方. 話すたびに AI に選ばせる */
const MOOD_RULE =
  'mood: セリフに合う表情。normal (ふだん) / happy (うれしい、気に入った) / angry (怒った、すねた) / surprised (驚いた) / shy (照れた、恥ずかしい)'
const MOOD = { type: 'string', enum: MOODS }
const STRING = { type: 'string' }
const STRINGS = { type: 'array', items: STRING }

async function run(ai: Ai, messages: Message[], properties: Record<string, object>): Promise<string> {
  const input = {
    messages: [{ role: 'system', content: PERSONA }, ...messages],
    max_tokens: MAX_TOKENS,
    // 考えさせると 2 倍以上待つわりに, セリフの質は変わらない
    chat_template_kwargs: { thinking: false, enable_thinking: false },
    response_format: {
      type: 'json_schema',
      json_schema: {
        type: 'object',
        properties,
        required: Object.keys(properties),
        additionalProperties: false,
      },
    },
  }
  const output = (await ai.run(MODEL as never, input as never)) as {
    choices?: { message?: { content?: string | null } }[]
  }
  return output.choices?.[0]?.message?.content?.trim() ?? ''
}

/** parse が null を返したら聞き直す. それでもだめなら例外を投げる */
async function ask<T>(request: () => Promise<string>, parse: (text: string) => T | null): Promise<T> {
  for (let i = 0; i < ATTEMPTS; i++) {
    const result = parse(await request())
    if (result !== null) return result
  }
  throw new Error('AI の返答の形が正しくない')
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** 知らない表情が来たら, ふだんの顔にする */
const parseMood = (value: unknown): Mood => MOODS.find((mood) => mood === value) ?? 'normal'

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

function pickKinds(): string[] {
  const kinds = [...THEME_KINDS]
  return Array.from(
    { length: TARGET_COUNT },
    () => kinds.splice(Math.floor(Math.random() * kinds.length), 1)[0],
  )
}

/** お題を出す. recent は最近出したお題で, 同じものを避ける */
export function createTheme(ai: Ai, recent: string[]): Promise<Theme> {
  const content = `相手に撮ってきてほしい写真のお題を ${TARGET_COUNT} つ考えて、頼むセリフを言う。相手はこれから外を歩いて、どれかひとつを撮ってくる。
- 1 つずつ、次の種類から選ぶ: ${pickKinds().join(' / ')}
- 日本の普通の街を 30 分歩けば見つかるものにする。季節、天気、行事に左右されるもの (虹、水たまり、縁日など) は避ける
- 外の道から撮れるものにする。店や家の中のもの、知らない人は避ける
- お題は 15 文字以内の名詞
- 次のものは前に出したので使わない。セリフでも触れない: ${recent.join('、') || 'なし'}
line: ${TARGET_COUNT} つのお題を全部入れたセリフ。「特定の色のもの」のような種類の説明は入れない
targets: お題 ${TARGET_COUNT} つ`
  return ask(
    () => run(ai, [{ role: 'user', content }], { line: STRING, targets: STRINGS }),
    (text) => {
      const { line, targets } = parseJson(text) ?? {}
      if (!isText(line) || !Array.isArray(targets) || !targets.every(isText)) return null
      const unique = [...new Set(targets.map((target) => target.trim()))]
      return unique.length === TARGET_COUNT ? { line, targets: unique } : null
    },
  )
}

/** 写真を見て, 感想を言って採点する */
export function reviewPhoto(ai: Ai, image: string, targets: string[]): Promise<Review> {
  const text = `頼んでいたお題${targets.map((target) => `「${target}」`).join('')}に対して、この写真が届いた。
isPhoto: 実際に撮った写真なら true。イラスト、CG、スクリーンショットなら false
matched: 写真にはっきり写っているお題。お題の文字のまま入れる。なければ空
score: お題との合い具合を 0〜100 で採点する。ひとつもなければ 30 以下。2 つ以上合っていたらボーナスで高くする
line: 写真に写っている具体的なものに触れた感想。点数は言わない。写真でなければ、少し怒って写真を頼む。お題と違ったら、感想のあとにそのことを言う
${MOOD_RULE}`
  const content: Content = [
    { type: 'text', text },
    { type: 'image_url', image_url: { url: image } },
  ]
  const properties = {
    isPhoto: { type: 'boolean' },
    matched: STRINGS,
    score: { type: 'integer' },
    line: STRING,
    mood: MOOD,
  }
  return ask(
    () => run(ai, [{ role: 'user', content }], properties),
    (text) => {
      const { line, mood: rawMood, isPhoto, matched, score } = parseJson(text) ?? {}
      if (!isText(line) || typeof isPhoto !== 'boolean') return null
      if (!Array.isArray(matched) || typeof score !== 'number' || !Number.isFinite(score)) return null
      const mood = parseMood(rawMood)
      if (!isPhoto) return { line, mood, isPhoto, matched: [], score: 0 }
      return {
        line,
        mood,
        isPhoto,
        // お題にない言葉が混ざることがあるので, 出したお題だけを残す
        matched: targets.filter((target) => matched.includes(target)),
        score: Math.round(Math.min(100, Math.max(0, score))),
      }
    },
  )
}

/** ふつうの会話. history の最後が相手の発言 */
export function reply(ai: Ai, history: ChatMessage[], targets: string[]): Promise<Reply> {
  const messages = history.map(({ role, text }): Message => ({
    role: role === 'gab' ? 'assistant' : 'user',
    content: text,
  }))
  if (targets.length > 0) {
    messages.unshift({ role: 'system', content: `いま相手に頼んでいる写真のお題: ${targets.join('、')}` })
  }
  messages.push({ role: 'system', content: `最後の発言に返事をする。\nline: セリフ\n${MOOD_RULE}` })
  return ask(
    () => run(ai, messages, { line: STRING, mood: MOOD }),
    (text) => {
      const { line, mood } = parseJson(text) ?? {}
      return isText(line) ? { line, mood: parseMood(mood) } : null
    },
  )
}
