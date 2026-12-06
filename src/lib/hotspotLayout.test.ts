import { describe, expect, it } from 'vitest'
import { TOURS } from '../data/tours'
import { hotspotsOverlap, spreadHotspots } from './hotspotLayout'

describe('360° hotspot layout', () => {
  it('leaves no two hotspots overlapping in any scene of any tour', () => {
    for (const tour of TOURS)
      for (const scene of tour.scenes) expect(hotspotsOverlap(spreadHotspots(scene.hotspots)), `${tour.spaceIds[0]} / ${scene.id}`).toBe(false)
  })

  it('separates two links placed on the same spot', () => {
    const h = { kind: 'scene' as const, label: 'x', pitch: -20, yaw: 10 }
    const out = spreadHotspots([{ ...h, id: 'a' }, { ...h, id: 'b' }])
    expect(hotspotsOverlap(out)).toBe(false)
    expect(Math.hypot(out[1].yaw - out[0].yaw, out[1].pitch - out[0].pitch)).toBeGreaterThan(5)
  })

  it('does not move hotspots that are already apart', () => {
    const hs = [
      { id: 'a', kind: 'scene' as const, label: 'a', pitch: -20, yaw: 0 },
      { id: 'b', kind: 'scene' as const, label: 'b', pitch: -20, yaw: 90 },
    ]
    expect(spreadHotspots(hs).map((h) => h.yaw)).toEqual([0, 90])
  })
})

describe('map pins', () => {
  it('keeps every pin apart on every map', async () => {
    const { pinPositions } = await import('../components/tour/MiniMap')
    for (const tour of TOURS) {
      if (!tour.plan) continue
      const p = pinPositions(tour.plan.rooms.map((r) => tour.scenes.find((s) => s.id === r.sceneId)!.plan!))
      for (let i = 0; i < p.length; i++)
        for (let j = i + 1; j < p.length; j++) expect(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y), tour.spaceIds[0]).toBeGreaterThanOrEqual(33.9)
    }
  })
})
