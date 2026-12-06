import { describe, expect, it } from 'vitest'
import { LIST_STEPS, listingProgress, parseListDraft } from './ownerStore'

/** WP-1: the listing draft survives Back and tab switches, and never comes back with consent. */
describe('parseListDraft', () => {
  const good = { step: 2, name: 'Thuqbah Storage Hall', type: 'warehouse', city: 'Dammam', district: 'Al Rakah', size: 420, capacity: 150, availableFor: ['pop-up', 'hackathon'], samplePhotos: true }

  it('restores a saved draft at its question with its answers', () => {
    expect(parseListDraft(JSON.stringify(good))).toEqual(good)
  })

  it('never restores consent, even if a stored draft carries it', () => {
    const d = parseListDraft(JSON.stringify({ ...good, consent: true }))
    expect(d).not.toHaveProperty('consent')
  })

  it('drops a draft that does not parse or has an older shape', () => {
    expect(parseListDraft(null)).toBeNull()
    expect(parseListDraft('{not json')).toBeNull()
    expect(parseListDraft(JSON.stringify(['warehouse']))).toBeNull()
    expect(parseListDraft(JSON.stringify({ name: 'No step' }))).toBeNull()
  })

  it('repairs unknown values instead of trusting them', () => {
    const d = parseListDraft(JSON.stringify({ ...good, step: 99, type: 'castle', city: 'Paris', size: -5, availableFor: ['pop-up', 'rave', 'pop-up'] }))!
    expect(d.step).toBe(LIST_STEPS - 1)
    expect(d.type).toBeNull()
    expect(d.city).toBeNull()
    expect(d.size).toBe(300)
    expect(d.availableFor).toEqual(['pop-up'])
  })
})

describe('listingProgress', () => {
  const draft = parseListDraft(JSON.stringify({ step: 2, name: '', type: 'shop', city: null, district: '', size: 300, capacity: 80, availableFor: [] }))
  it('walks list → price → hours → verify from what is saved', () => {
    expect(listingProgress({ draft, listing: null, live: false, hoursSaved: false })).toEqual({ step: 1, to: '/owner/list', question: 3 })
    expect(listingProgress({ draft: null, listing: null, live: false, hoursSaved: false })).toBeNull()
    expect(listingProgress({ draft: null, listing: { pricePerHour: null }, live: false, hoursSaved: false })?.step).toBe(2)
    expect(listingProgress({ draft: null, listing: { pricePerHour: 400 }, live: false, hoursSaved: false })?.step).toBe(3)
    expect(listingProgress({ draft: null, listing: { pricePerHour: 400 }, live: false, hoursSaved: true })).toEqual({ step: 4, to: '/owner/verify' })
    expect(listingProgress({ draft: null, listing: { pricePerHour: 400 }, live: true, hoursSaved: true })).toBeNull()
  })
})
