import { expect, it } from 'vitest'
import {
  getLeft,
  getLeftPercent,
  getMinutesToReset,
  getToday,
  isRecovered,
  QUOTA,
  spend,
  type Quota,
} from '../client/src/quota'

const now = new Date(2026, 11, 31, 23, 29, 30)
const empty: Quota = { day: '', photo: 0, chat: 0 }

const spendAll = (quota: Quota, kind: 'photo' | 'chat') =>
  Array.from({ length: QUOTA[kind].limit }).reduce<Quota>((q) => spend(q, kind, now), quota)

it('全部使うとちょうど 0% になる', () => {
  expect(getLeftPercent(empty, now)).toBe(100)
  expect(getLeftPercent(spendAll(spendAll(empty, 'photo'), 'chat'), now)).toBe(0)
})

it('会話を使い切っても写真の分は残る', () => {
  const quota = spendAll(empty, 'chat')
  expect(getLeft(quota, 'chat', now)).toBe(0)
  expect(getLeft(quota, 'photo', now)).toBe(3)
})

it('0:00 に回復する', () => {
  const quota = spendAll(empty, 'photo')
  expect(getMinutesToReset(now)).toBe(31)
  const tomorrow = new Date(2027, 0, 1)
  expect(getLeftPercent(quota, tomorrow)).toBe(100)
  expect(spend(quota, 'photo', tomorrow)).toEqual({ day: '2027-1-1', photo: 1, chat: 0 })
  expect(getMinutesToReset(tomorrow)).toBe(24 * 60)
})

it('回復したことは, 数え直すまでの間だけわかる', () => {
  const tomorrow = new Date(2027, 0, 1)
  const quota = spendAll(empty, 'chat')
  expect(isRecovered(empty, now)).toBe(false)
  expect(isRecovered(quota, now)).toBe(false)
  expect(isRecovered(quota, tomorrow)).toBe(true)
  expect(isRecovered(getToday(quota, tomorrow), tomorrow)).toBe(false)
})
