import type { TourHotspot } from '../data/tours'

/**
 * Keeps the hotspots of one 360° scene from overlapping on screen (4 Dec: Baraa saw the spot
 * links pile on top of each other). Each hotspot gets a box in screen pixels; when two boxes would
 * overlap by more than 40% at the opening zoom on a phone, they are pushed apart along yaw or pitch, whichever is the
 * smaller move, so each stays close to what it points at. Zooming in spreads them apart; zooming right out can bring them closer.
 */

/** Pixels per degree at the opening zoom on a 390 pt wide phone (hfov 72°). */
export const PX_PER_DEG = 4.7
/** Two hotspots may overlap by up to 40% of their size (4 Dec, Baraa: spread apart was too far). */
export const MAX_OVERLAP = 0.4
const KEEP = 1 - MAX_OVERLAP

/** The on-screen size of a hotspot's button, in pixels (see tour.css). */
export function hotspotBox(h: TourHotspot): { w: number; h: number } {
  if (h.kind === 'scene') return { w: 56, h: 56 } // the 52 px numbered ring
  const labelW = Math.round(h.label.length * 7.4 + 22) // 13 px semibold text + padding
  const dotW = h.kind === 'ai' ? 64 : 48 // dot plus its 6 px halo
  return { w: Math.max(dotW, labelW), h: 48 + 6 + 24 } // dot, gap, label
}

const clampPitch = (p: number) => Math.max(-80, Math.min(80, p))
const wrap = (yaw: number) => ((((yaw + 180) % 360) + 360) % 360) - 180

/** Returns the same hotspots with yaws nudged so no two boxes overlap. Pure; order is kept. */
export function spreadHotspots(hotspots: TourHotspot[]): TourHotspot[] {
  const out = hotspots.map((h) => ({ ...h }))
  const boxes = out.map(hotspotBox)
  for (let round = 0; round < 200; round++) {
    let moved = false
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]
        const b = out[j]
        const cos = Math.cos((((a.pitch + b.pitch) / 2) * Math.PI) / 180)
        const dYaw = wrap(b.yaw - a.yaw)
        const dx = dYaw * PX_PER_DEG * Math.max(0.3, cos)
        const dy = (b.pitch - a.pitch) * PX_PER_DEG
        const needX = ((boxes[i].w + boxes[j].w) / 2) * KEEP
        const needY = ((boxes[i].h + boxes[j].h) / 2) * KEEP
        if (Math.abs(dx) >= needX || Math.abs(dy) >= needY) continue
        // Push apart by the missing distance, half each, along whichever axis needs the smaller move
        // (plus a hair so it settles).
        const k = PX_PER_DEG * Math.max(0.3, cos)
        const missYaw = (needX - Math.abs(dx)) / k + 0.01
        const missPitch = (needY - Math.abs(dy)) / PX_PER_DEG + 0.01
        if (missYaw <= missPitch) {
          const dir = dYaw === 0 ? 1 : Math.sign(dYaw)
          a.yaw = wrap(a.yaw - (dir * missYaw) / 2)
          b.yaw = wrap(b.yaw + (dir * missYaw) / 2)
        } else {
          const dir = b.pitch === a.pitch ? 1 : Math.sign(b.pitch - a.pitch)
          a.pitch = clampPitch(a.pitch - (dir * missPitch) / 2)
          b.pitch = clampPitch(b.pitch + (dir * missPitch) / 2)
        }
        moved = true
      }
    }
    if (!moved) break
  }
  return out
}

/** True when two of these hotspots would overlap by more than 40% at the opening zoom. */
export function hotspotsOverlap(hotspots: TourHotspot[]): boolean {
  const boxes = hotspots.map(hotspotBox)
  for (let i = 0; i < hotspots.length; i++)
    for (let j = i + 1; j < hotspots.length; j++) {
      const a = hotspots[i]
      const b = hotspots[j]
      const cos = Math.max(0.3, Math.cos((((a.pitch + b.pitch) / 2) * Math.PI) / 180))
      const dx = Math.abs(wrap(b.yaw - a.yaw)) * PX_PER_DEG * cos
      const dy = Math.abs(b.pitch - a.pitch) * PX_PER_DEG
      if (dx < ((boxes[i].w + boxes[j].w) / 2) * KEEP - 0.5 && dy < ((boxes[i].h + boxes[j].h) / 2) * KEEP - 0.5) return true
    }
  return false
}
