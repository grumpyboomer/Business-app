import { describe, expect, it } from 'vitest'
import { initialsOf } from './Avatar'

/** One initials rule for every avatar (inbox, thread, pass, Ask sheet): the article Al / Al- is skipped. */
describe('initialsOf', () => {
  it('skips Al and Al-', () => {
    expect(initialsOf('Qahwat Al Saha Cart')).toBe('QS')
    expect(initialsOf('Majed Al-Qahtani')).toBe('MQ')
    expect(initialsOf('Sara Al-Otaibi')).toBe('SO')
  })
  it('takes the first two words otherwise', () => {
    expect(initialsOf('Dana Print House')).toBe('DP')
    expect(initialsOf('Omar')).toBe('O')
  })
  it('never returns an empty string', () => {
    expect(initialsOf('Al')).toBe('A')
    expect(initialsOf('  ')).toBe('?')
  })
})
