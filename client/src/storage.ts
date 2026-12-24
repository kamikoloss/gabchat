import type { ChatMessage, Mood } from './api'
import type { Quota } from './quota'

export interface LogMessage extends ChatMessage {
  /** ガブの表情 */
  mood?: Mood
  /** 送った写真の縮小版 (data URL). 容量が足りなくなると古いものから消える */
  photo?: string
  /** 写真への採点. ガブの感想に付く */
  result?: { score: number; matched: string[] }
}

export interface State {
  log: LogMessage[]
  /** いま頼まれているお題. ないときは空 */
  targets: string[]
  /** 最近出たお題. 同じお題が続かないようにサーバーに渡す */
  recent: string[]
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
  count: 0,
  total: 0,
  quota: { day: '', photo: 0, chat: 0 },
})

export function loadState(): State {
  try {
    return { ...createState(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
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
