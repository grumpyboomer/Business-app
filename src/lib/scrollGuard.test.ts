import { describe, expect, it } from 'vitest'

/**
 * Guardrail (6 Dec bug): the shell once replaced window.scrollTo to send it to the page scroller.
 * motion calls window.scrollTo(0, 0) after measuring height: 'auto', so every fold that opened
 * jumped the space page to the top. Screens scroll their page with usePageScroller() instead.
 */
const sources = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('page scrolling', () => {
  it('never patches window.scrollTo', () => {
    const patched = Object.entries(sources)
      .filter(([path]) => !path.endsWith('scrollGuard.test.ts'))
      .filter(([, code]) => /window\.scroll(To|By)?\s*=[^=]/.test(code))
      .map(([path]) => path)
    expect(patched).toEqual([])
  })
})
