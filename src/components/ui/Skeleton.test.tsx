import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Skeleton, { SkeletonGroup } from './Skeleton'

describe('Skeleton', () => {
  it('hides every block and says Loading once per region', () => {
    const html = renderToStaticMarkup(<SkeletonGroup><Skeleton shape="photo" /><Skeleton shape="line" width="60%" /></SkeletonGroup>)
    expect(html.match(/role="status"/g)).toHaveLength(1)
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2)
    expect(html).toContain('Loading')
    expect(html).toContain('width:60%')
  })
})
