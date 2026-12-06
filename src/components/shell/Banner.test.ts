import { afterEach, describe, expect, it, vi } from 'vitest'
import { bannerDuration, pausableTimer } from './Banner'

afterEach(() => vi.useRealTimers())

describe('Banner timer', () => {
  it('stays 4 s, or 8 s with an action, unless a duration is given', () => {
    expect(bannerDuration({})).toBe(4000)
    expect(bannerDuration({ action: { label: 'Undo', onPress: () => {} } })).toBe(8000)
    expect(bannerDuration({ duration: 2000, action: { label: 'Undo', onPress: () => {} } })).toBe(2000)
  })

  it('pauses while held and resumes with the time it had left', () => {
    vi.useFakeTimers()
    const done = vi.fn()
    const t = pausableTimer(done, 8000, () => Date.now())
    vi.advanceTimersByTime(5000)
    t.hold('touch')
    vi.advanceTimersByTime(60_000)
    expect(done).not.toHaveBeenCalled()
    t.hold('focus')
    t.release('touch')
    vi.advanceTimersByTime(60_000)
    expect(done).not.toHaveBeenCalled()
    t.release('focus')
    vi.advanceTimersByTime(2900)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('ignores a release without a hold', () => {
    vi.useFakeTimers()
    const done = vi.fn()
    const t = pausableTimer(done, 4000, () => Date.now())
    t.release('hover')
    vi.advanceTimersByTime(4000)
    expect(done).toHaveBeenCalledTimes(1)
  })
})
