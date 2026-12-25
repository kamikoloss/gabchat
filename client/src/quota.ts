/**
 * 1 日の通信枠
 *
 * 写真と会話で 1 つの枠を分け合うが, 会話だけで使い切って写真を送れなくならないように, 取り分は分けておく.
 * いまは手元の保存だけで数えるので, 保存を消せば枠も戻る
 */
export type QuotaKind = 'photo' | 'chat'

/** 1 日の回数と, 1 回で減る量 (%). 全部使うとちょうど 100% になるようにする */
export const QUOTA = {
  photo: { limit: 3, cost: 20 },
  chat: { limit: 20, cost: 2 },
} as const

export interface Quota {
  /** 数えている日 (端末の日付). 変わったら 0 から数え直す */
  day: string
  /** 使った回数 */
  photo: number
  chat: number
}

const getDay = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`

/** 今日の枠. 日付が変わっていたら, 使った回数を 0 に戻す */
export const getToday = (quota: Quota, now = new Date()): Quota =>
  quota.day === getDay(now) ? quota : { day: getDay(now), photo: 0, chat: 0 }

/** 前に使った枠が, 日付が変わって回復したか. まだ一度も使っていなければ false */
export const isRecovered = (quota: Quota, now = new Date()): boolean =>
  quota.day !== '' && quota.day !== getDay(now)

/** 残りの回数 */
export function getLeft(quota: Quota, kind: QuotaKind, now = new Date()): number {
  return Math.max(0, QUOTA[kind].limit - getToday(quota, now)[kind])
}

/** 1 回使ったあとの枠を返す */
export function spend(quota: Quota, kind: QuotaKind, now = new Date()): Quota {
  const today = getToday(quota, now)
  return { ...today, [kind]: today[kind] + 1 }
}

/** 残量 (%) */
export function getLeftPercent(quota: Quota, now = new Date()): number {
  return getLeft(quota, 'photo', now) * QUOTA.photo.cost + getLeft(quota, 'chat', now) * QUOTA.chat.cost
}

/** 次に回復するまでの分. 端末の時刻で次の 0:00 に回復する */
export function getMinutesToReset(now = new Date()): number {
  const reset = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.ceil((reset.getTime() - now.getTime()) / 60_000)
}
