import { expect, it } from 'vitest'
import { pickWord } from '../client/src/words'

const words = Array.from({ length: 20 }, (_, i) => ({ word: `言葉${i}番`, note: '' }))

it('覚えた言葉からひとつ選ぶ', () => {
  expect(words).toContain(pickWord(words))
  expect(pickWord([])).toBeNull()
})

it('話に出てきた言葉を優先する', () => {
  expect(pickWord(words, '言葉7番って何？')).toBe(words[7])
})
