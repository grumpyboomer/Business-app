import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Icon, { ICON_NAMES } from './Icon'

/** UI-6 acceptance (c), (d): one stroke weight, never focusable or announced. */
describe('Icon', () => {
  it('draws every name hidden from assistive tech, on the 24 grid with a 2 px stroke', () => {
    for (const name of ICON_NAMES) {
      for (const fill of [false, true]) {
        const html = renderToStaticMarkup(<Icon name={name} fill={fill} />)
        expect(html).toContain('aria-hidden="true"')
        expect(html).toContain('focusable="false"')
        expect(html).toContain('viewBox="0 0 24 24"')
        expect(html).toContain('stroke-width="2"')
        expect(html).not.toMatch(/stroke-width="(?!2")/)
      }
    }
  })

  it('has the names the spec lists', () => {
    for (const n of ['chevron-left', 'close', 'heart', 'gear', 'star', 'sparkle', 'people', 'send', 'phone', 'lock', 'globe', 'compose'] as const) expect(ICON_NAMES).toContain(n)
  })
})
