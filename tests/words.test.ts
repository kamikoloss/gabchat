import { expect, it } from 'vitest'
import { PICK_COUNT, pickWords } from '../client/src/words'

const words = Array.from({ length: 20 }, (_, i) => ({ word: `言葉${i}番`, note: '' }))

it('重複なく決まった数だけ選ぶ', () => {
  expect(new Set(pickWords(words)).size).toBe(PICK_COUNT)
  expect(pickWords(words.slice(0, 1))).toEqual(words.slice(0, 1))
  expect(pickWords([])).toEqual([])
})

it('話に出てきた言葉は必ず選ぶ', () => {
  expect(pickWords(words, '言葉7番って何？')[0]).toEqual(words[7])
})
