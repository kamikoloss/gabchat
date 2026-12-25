import type { Word } from './api'

/** 1 回に渡す言葉の数. 多いと同じ言葉ばかり使うので, くじで絞る */
export const PICK_COUNT = 3

/** ガブに使ってもらう言葉を選ぶ. text に出てきた言葉を優先する */
export function pickWords(words: Word[], text = ''): Word[] {
  return words
    .map((word) => ({ word, order: text.includes(word.word) ? -1 : Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, PICK_COUNT)
    .map(({ word }) => word)
}
