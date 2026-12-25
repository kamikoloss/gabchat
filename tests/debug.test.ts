import { expect, it } from 'vitest'
import { describeSave } from '../client/src/debug'

it('項目ごとに分けて整形する', () => {
  const items = describeSave('save', JSON.stringify({ count: 2, targets: ['坂道', '橋'] }))
  expect(items.map(({ name }) => name)).toEqual(['save', 'count', 'targets'])
  expect(items[1].text).toBe('2')
  expect(items[2].text).toBe('[\n  "坂道",\n  "橋"\n]')
  expect(items[2].detail).toMatch(/^2件 /)
})

it('写真は種類と大きさだけにする', () => {
  const photo = `data:image/jpeg;base64,${'A'.repeat(2048)}`
  const [, log] = describeSave('save', JSON.stringify({ log: [{ role: 'user', photo }] }))
  expect(log.text).toContain('"photo": "(image/jpeg 2.0KB)"')
  expect(log.text).not.toContain('AAAA')
})

it('壊れた保存や, オブジェクトでない保存はそのまま見せる', () => {
  for (const raw of ['{"log":', '', 'null', '[1]', 'text']) {
    expect(describeSave('save', raw)).toMatchObject([{ name: 'save', text: raw }])
  }
})
