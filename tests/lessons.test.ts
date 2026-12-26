import { expect, it } from 'vitest'
import { drawQuestion, LESSON_KINDS } from '../server/src/lessons'

const ids = LESSON_KINDS.map(({ id }) => id)

it('種類の名前は重複せず, 勘違いはクライアントから送り返せる長さにする', () => {
  expect(new Set(ids).size).toBe(ids.length)
  for (const { note } of LESSON_KINDS) expect(note.length).toBeLessThanOrEqual(60)
})

it('最近聞いた種類は避けて, 残っていなければ全部から選ぶ', () => {
  expect(drawQuestion(ids.slice(1))).toEqual({ question: LESSON_KINDS[0].question, kind: ids[0] })
  expect(ids).toContain(drawQuestion(ids).kind)
})
