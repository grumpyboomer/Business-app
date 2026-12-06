import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import SegmentedControl from './SegmentedControl'

describe('SegmentedControl', () => {
  it('renders counts as " · n", 44 px segments, and a visible dark track', () => {
    const html = renderToStaticMarkup(
      <SegmentedControl label="Requests" value="a" onChange={() => {}} options={[{ value: 'a', label: 'Pending', count: 3 }, { value: 'b', label: 'Past', count: 0 }]} />,
    )
    expect(html).toContain('Pending · 3')
    expect(html).not.toContain('Past · ')
    expect(html).toContain('min-h-11')
    expect(html).toContain('dark:bg-paper/12')
    expect(html).not.toContain('dark:bg-white/10')
  })
})
