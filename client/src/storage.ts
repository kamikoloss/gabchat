import type { ChatMessage, Word } from './api'
import type { Quota } from './quota'

export interface LogMessage extends ChatMessage {
  /** 送った写真の縮小版 (data URL). 容量が足りなくなると古いものから消える */
  photo?: string
  /** 写真への採点. ガブの感想に付く */
  result?: { score: number; matched: string[] }
  /** 覚えた言葉. 教わったガブの返事に付く */
  learned?: string
}

export interface State {
  log: LogMessage[]
  /** いま頼まれているお題. ないときは空 */
  targets: string[]
  /** 最近出たお題. 同じお題が続かないようにサーバーに渡す */
  recent: string[]
  /** ガブに聞かれて, まだ答えていない質問. ないときは空 */
  question: string
  /** その質問で聞いていることの種類. 答えと一緒にサーバーに渡す */
  kind: string
  /** 最近聞かれたことの種類. 同じ質問が続かないようにサーバーに渡す */
  recentKinds: string[]
  /** ガブが覚えた言葉. 新しいものほど後ろ */
  words: Word[]
  /** 認められた写真の枚数と点数の合計 */
  count: number
  total: number
  /** 今日使った通信枠 */
  quota: Quota
}

const KEY = 'gabchat:v1'
const MAX_LOG = 200

export const createState = (): State => ({
  log: [],
  targets: [],
  recent: [],
  question: '',
  kind: '',
  recentKinds: [],
  words: [],
  count: 0,
  total: 0,
  quota: { day: '', photo: 0, chat: 0 },
})

export function loadState(): State {
  try {
    const state: State = { ...createState(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // 種類を保存する前の版で聞かれた質問には, もう答えられない
    return state.kind ? state : { ...state, question: '' }
  } catch {
    return createState()
  }
}

/** 保存する. 容量が足りなければ, 入るまで古い写真から消す */
export function saveState(state: State): void {
  state.log = state.log.slice(-MAX_LOG)
  for (;;) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
      return
    } catch {
      const oldest = state.log.find(({ photo }) => photo)
      if (!oldest) return
      delete oldest.photo
    }
  }
}
