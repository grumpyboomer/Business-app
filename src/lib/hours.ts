import type { Space, WeeklyWindow } from '../data/types'

/**
 * Rentable hours and off-peak hours (IDEAS feature 1 and 2, 5 Dec 2026). Each space rents out its
 * idle hours as weekly windows; Book offers start times only inside the window of the chosen day.
 * Pure and deterministic, so the demo is repeatable.
 */

/** TEST values: the platform's opening window, no overnight stays. A space's own hours sit inside it. */
export const OPEN_FROM = '08:00'
export const LATEST_END = '23:00'

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
export const fromMinutes = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
export const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6]

/** The hours a space without its own hours is bookable: every day, 08:00–23:00. */
export const DEFAULT_HOURS: WeeklyWindow[] = [{ days: ALL_WEEK, from: OPEN_FROM, to: LATEST_END }]

/** 0 = Sunday … 6 = Saturday, for a 'YYYY-MM-DD' date. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

export const bookableHoursOf = (space: Pick<Space, 'bookableHours'>) => (space.bookableHours?.length ? space.bookableHours : DEFAULT_HOURS)

/** The window that covers a weekday, or null. */
const windowFor = (windows: readonly WeeklyWindow[], date: string) => windows.find((w) => w.days.includes(weekday(date))) ?? null

/** The space's bookable window on a date, or null when it is closed that day. */
export const bookableWindowOn = (space: Pick<Space, 'bookableHours'>, date: string) => windowFor(bookableHoursOf(space), date)

/** Whole hours in a window. */
export const windowHours = (w: Pick<WeeklyWindow, 'from' | 'to'>) => (toMinutes(w.to) - toMinutes(w.from)) / 60

/** True when a booking of `hours` from `start` sits inside the space's hours on `date`. */
export function fitsBookableHours(space: Pick<Space, 'bookableHours'>, date: string, start: string, hours: number): boolean {
  const w = bookableWindowOn(space, date)
  if (!w) return false
  const s = toMinutes(start)
  return s >= toMinutes(w.from) && s + hours * 60 <= toMinutes(w.to)
}

/** Hours of a booking that fall inside the space's off-peak window (0 without one). Multiples of half an hour. */
export function offPeakHoursOf(space: Pick<Space, 'offPeak'>, date: string | null | undefined, start: string | null | undefined, hours: number): number {
  if (!space.offPeak || !date || !start) return 0
  const w = windowFor(space.offPeak.hours, date)
  if (!w) return 0
  const s = toMinutes(start)
  const overlap = Math.min(s + hours * 60, toMinutes(w.to)) - Math.max(s, toMinutes(w.from))
  return Math.max(0, overlap) / 60
}

/** "Sun–Thu", "Fri–Sat", "Sat", "Every day", "Sun, Tue–Wed". */
export function daysLabel(days: readonly number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b)
  if (sorted.length === 7) return 'Every day'
  const runs: [number, number][] = []
  for (const d of sorted) {
    const last = runs[runs.length - 1]
    if (last && d === last[1] + 1) last[1] = d
    else runs.push([d, d])
  }
  return runs.map(([a, b]) => (a === b ? DAY_SHORT[a] : `${DAY_SHORT[a]}–${DAY_SHORT[b]}`)).join(', ')
}

/** "Sun–Thu 17:00–22:00" */
export const windowLabel = (w: WeeklyWindow) => `${daysLabel(w.days)} ${w.from}–${w.to}`

/** "Sun–Thu 08:00–16:00 · Sat 08:00–12:00" */
export const hoursLabel = (windows: readonly WeeklyWindow[]) => windows.map(windowLabel).join(' · ')

/** The same windows inside a sentence: "every day 08:00–22:00". */
export const hoursInSentence = (windows: readonly WeeklyWindow[]) => hoursLabel(windows).replace(/^Every day/, 'every day')
