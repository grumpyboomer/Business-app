import type { WhyGroup, WhyRow } from '../ai/WhySheet'
import { fitCount, meetsNeeds, NEED_FILTERS, type Match, type NeedFilter } from '../../lib/match'
import { whySentence } from '../../lib/briefChips'

/**
 * What the "Why this space" sheet shows for one match (benchmark P0-6). Only the checks the brief
 * asked about are rows, so the sheet's "Met n of m" equals the card's "Fits n of m". The renter's
 * must-haves are a separate WhySheet group (UI-14), which is not counted; extras go in the note.
 */
export interface WhyFit {
  rows: WhyRow[]
  summary: string
  /** "Also: …" lines that are not one of the four checks; empty when none. */
  also: string[]
  /** The renter's must-haves and whether this space has each. */
  mustHaves: { label: string; met: boolean }[]
  /** WhySheet `groups`: the must-haves under their own heading; empty when the renter set none. */
  groups: WhyGroup[]
}

export function whyFit(match: Pick<Match, 'space' | 'criteria' | 'extras'>, needs: readonly NeedFilter[]): WhyFit {
  const asked = match.criteria.filter((c) => c.met !== null)
  const rows: WhyRow[] = asked.length
    ? asked.map((c) => ({ label: c.label, met: !!c.met, detail: c.detail }))
    : // No details at all: show what the space offers, labelled as not asked.
      match.criteria.map((c) => ({ label: c.label, met: true, detail: 'Not in your brief yet' }))
  const fit = fitCount(match)
  const summary = fit.asked ? `Fits ${fit.met} of ${fit.asked}. ${whySentence(match.criteria)}` : whySentence(match.criteria)
  const mustHaves = needs.map((nd) => ({ label: NEED_FILTERS.find(([k]) => k === nd)?.[1] ?? nd, met: meetsNeeds(match.space, [nd]) }))
  const groups: WhyGroup[] = mustHaves.length ? [{ title: 'Your must-haves', rows: mustHaves }] : []
  return { rows, summary, also: [...match.extras], mustHaves, groups }
}

/** "Your must-haves: Prayer space ✓ · Parking ✕" (the ✓/✕ glyphs stay: they carry meaning). */
export function mustHaveLine(mustHaves: WhyFit['mustHaves']): string {
  if (!mustHaves.length) return ''
  return `Your must-haves: ${mustHaves.map((m) => `${m.label} ${m.met ? '✓' : '✕'}`).join(' · ')}`
}
