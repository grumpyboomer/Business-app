import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Switch from './Switch'

describe('Switch', () => {
  it('draws the iOS switch on a role=switch checkbox where the native switch is missing', () => {
    const html = renderToStaticMarkup(<Switch checked onChange={() => {}}>Dark appearance</Switch>)
    expect(html).toContain('role="switch"')
    expect(html).toContain('appearance-none')
    expect(html).toContain('peer-checked:translate-x-5')
    expect(html).toContain('min-h-11')
    expect(html).not.toContain('switch=""')
  })
})
