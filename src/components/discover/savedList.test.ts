import { describe, expect, it } from 'vitest'
import { replyShort, withRemovedRow } from './savedList'

const a = { id: 'a' }
const b = { id: 'b' }
const c = { id: 'c' }

describe('withRemovedRow', () => {
  it('puts the Undo row where the space was', () => {
    const rows = withRemovedRow([a, c], { id: 'b', name: 'B', at: 1 })
    expect(rows.map((r) => (r.kind === 'space' ? r.space.id : `undo:${r.removed.id}`))).toEqual(['a', 'undo:b', 'c'])
  })
  it('clamps the position and shows no row without a removal', () => {
    expect(withRemovedRow([a], { id: 'b', name: 'B', at: 9 }).map((r) => r.kind)).toEqual(['space', 'removed'])
    expect(withRemovedRow([a, b], null)).toHaveLength(2)
  })
  it('never shows a space twice once it is saved again', () => {
    expect(withRemovedRow([b, a], { id: 'b', name: 'B', at: 0 }).filter((r) => r.kind === 'space')).toHaveLength(1)
  })
})

describe('replyShort', () => {
  it('shortens the owner reply sentence', () => {
    expect(replyShort('Usually replies within 2 hours')).toBe('< 2 h')
    expect(replyShort('Usually replies within an hour')).toBe('< 1 h')
    expect(replyShort('Usually replies within a few hours')).toBe('Hours')
  })
})
