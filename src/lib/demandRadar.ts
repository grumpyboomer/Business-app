import { GEA_PERMIT_WORKING_DAYS, type SpaceType } from '../config/business'
import { DEMAND_SIGNALS, type DemandLevel, type DemandSignal } from '../data/demandRadar'

/**
 * Demand Radar (Pello comparison port 2, 6 Dec 2026): which kinds of event renters near a space
 * look for, and when, so the owner can open those hours. Rule-based on demo figures
 * (data/demandRadar.ts), no model. A public or ticketed event needs a GEA permit: the radar says
 * so and how long it usually takes, and never gives permit advice (the Masa7a team confirms permits).
 */

export const LEVEL_LABEL: Record<DemandLevel, string> = { high: 'High demand', rising: 'Rising', steady: 'Steady' }
const LEVEL_RANK: Record<DemandLevel, number> = { high: 0, rising: 1, steady: 2 }

export interface DemandView extends DemandSignal {
  /** 'none' for private events; 'gea' when a GEA event permit is needed. */
  permit: 'none' | 'gea'
  /** Working days the permit usually takes (0 when none is needed). */
  permitDays: number
  /** 0–1, for the bar: searches against the busiest signal shown. */
  strength: number
}

/**
 * The signals that suit a space: its kind matches, and the usual group fits its capacity.
 * Busiest first (level, then searches). `limit` keeps the top few.
 */
export function demandRadar(space: { type: SpaceType; capacity?: number | null }, limit = Infinity, signals: readonly DemandSignal[] = DEMAND_SIGNALS): DemandView[] {
  const fit = signals
    .filter((s) => s.fits.includes(space.type))
    .filter((s) => !space.capacity || s.guests[0] <= space.capacity)
    .sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || b.searches - a.searches)
    .slice(0, limit)
  const top = Math.max(1, ...fit.map((s) => s.searches))
  return fit.map((s) => ({
    ...s,
    permit: s.isPublic ? 'gea' : 'none',
    permitDays: s.isPublic ? GEA_PERMIT_WORKING_DAYS : 0,
    strength: s.searches / top,
  }))
}

/** The permit line under a signal. Guidance only, never a promise. */
export function permitLine(v: Pick<DemandView, 'permit' | 'permitDays'>): string {
  return v.permit === 'gea' ? `Public · GEA permit, about ${v.permitDays} working days` : 'Private · no permit'
}
