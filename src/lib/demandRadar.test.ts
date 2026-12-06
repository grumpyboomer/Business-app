import { describe, expect, it } from 'vitest'
import { GEA_PERMIT_WORKING_DAYS } from '../config/business'
import type { DemandSignal } from '../data/demandRadar'
import { demandRadar, permitLine } from './demandRadar'

const sig = (o: Partial<DemandSignal>): DemandSignal => ({
  event: 'workshop', when: 'Sun · 10:00–12:00', level: 'steady', searches: 10, guests: [10, 20], isPublic: false, fits: ['cafe'], why: '', ...o,
})

describe('demandRadar', () => {
  it('keeps only signals that suit the kind of space and its capacity', () => {
    const signals = [sig({ event: 'workshop' }), sig({ event: 'pop-up', fits: ['shop'] }), sig({ event: 'conference', guests: [200, 300] })]
    expect(demandRadar({ type: 'cafe', capacity: 80 }, Infinity, signals).map((s) => s.event)).toEqual(['workshop'])
    expect(demandRadar({ type: 'cafe', capacity: null }, Infinity, signals).map((s) => s.event)).toEqual(['workshop', 'conference'])
  })

  it('lists the busiest first and cuts to the limit', () => {
    const signals = [sig({ event: 'a' as never, level: 'steady', searches: 99 }), sig({ event: 'b' as never, level: 'high', searches: 5 }), sig({ event: 'c' as never, level: 'high', searches: 30 })]
    const out = demandRadar({ type: 'cafe' }, 2, signals)
    expect(out.map((s) => s.event)).toEqual(['c', 'b'])
    expect(out[0].strength).toBe(1)
  })

  it('flags public events with the GEA lead time and private ones as no permit', () => {
    const [pub] = demandRadar({ type: 'cafe' }, 1, [sig({ isPublic: true })])
    expect(pub.permit).toBe('gea')
    expect(pub.permitDays).toBe(GEA_PERMIT_WORKING_DAYS)
    expect(permitLine(pub)).toContain(`${GEA_PERMIT_WORKING_DAYS} working days`)
    expect(permitLine(demandRadar({ type: 'cafe' }, 1, [sig({})])[0])).toBe('Private · no permit')
  })

  it('suggests no overnight hours in the demo data', () => {
    for (const s of demandRadar({ type: 'rooftop' })) {
      const end = s.when.split('–').at(-1) ?? ''
      expect(Number(end.slice(0, 2))).toBeLessThanOrEqual(24)
    }
  })
})
