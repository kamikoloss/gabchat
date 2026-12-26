import type { Word } from './api'

/** ガブに使ってもらう言葉をひとつ選ぶ. text に出てきた言葉を優先して, なければくじで決める */
export function pickWord(words: Word[], text = ''): Word | null {
  const mentioned = words.filter(({ word }) => text.includes(word))
  const candidates = mentioned.length > 0 ? mentioned : words
  return candidates[Math.floor(Math.random() * candidates.length)] ?? null
}
