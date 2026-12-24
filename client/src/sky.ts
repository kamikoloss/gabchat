export type Sky = 'morning' | 'day' | 'evening' | 'night'

/** 空が変わる時刻 (端末の時刻). 色は style.css の main[data-sky] で決める */
const STARTS: [hour: number, sky: Sky][] = [
  [19, 'night'],
  [16, 'evening'],
  [9, 'day'],
  [5, 'morning'],
]

export function getSky(now = new Date()): Sky {
  return STARTS.find(([hour]) => now.getHours() >= hour)?.[1] ?? 'night'
}
