import { expect, it } from 'vitest'
import { getSky } from '../client/src/sky'

it.each([
  [0, 'night'],
  [4, 'night'],
  [5, 'morning'],
  [8, 'morning'],
  [9, 'day'],
  [15, 'day'],
  [16, 'evening'],
  [18, 'evening'],
  [19, 'night'],
  [23, 'night'],
])('%i 時台の空は %s', (hour, sky) => {
  expect(getSky(new Date(2026, 11, 24, hour, 59))).toBe(sky)
})
