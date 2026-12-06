import { afterEach, describe, expect, it, vi } from 'vitest'
import * as h from './haptics'

afterEach(() => vi.unstubAllGlobals())

describe('haptic moments', () => {
  it('has the six named moments, each safe with no element', () => {
    const names = ['hapticTab', 'hapticDetent', 'hapticSwipeCommit', 'hapticPriceTick', 'hapticPaySuccess', 'hapticPassAdded'] as const
    for (const n of names) {
      expect(typeof h[n]).toBe('function')
      expect(() => h[n](null)).not.toThrow()
    }
    expect(Object.keys(h.haptic)).toHaveLength(6)
  })

  it('vibrates on a real tap on a touch phone without the iOS switch', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { userAgent: 'Android', platform: 'Linux', maxTouchPoints: 5, vibrate })
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    const listeners: Record<string, () => void> = {}
    const el = { dataset: {} as Record<string, string>, addEventListener: (t: string, f: () => void) => (listeners[t] = f) }
    h.hapticPaySuccess(el as unknown as HTMLElement)
    h.hapticPaySuccess(el as unknown as HTMLElement)
    listeners.click()
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(vibrate).toHaveBeenCalledWith(h.HAPTIC_PATTERN.paySuccess)
  })
})
