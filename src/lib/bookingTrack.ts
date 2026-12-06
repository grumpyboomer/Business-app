import { PERSONAL_MAX_GUESTS, type RenterTrack } from '../config/business'
import { earliestPublicEventDate } from './permits'

/**
 * Pure business logic for the Personal vs. Professional booking split:
 * auto-switching rules, lead times, mocked Nafath & Wathq CR lookup,
 * and Professional permit/document checklists.
 */

export interface TrackInput {
  chosenTrack: RenterTrack
  isPublic: boolean
  isTicketed: boolean
  guests: number | null
}

export interface TrackResolution {
  effectiveTrack: RenterTrack
  autoSwitched: boolean
  reasons: string[]
  explanation: string | null
}

/**
 * Resolves the effective booking track.
 * Any event that is open to the public, ticketed, or over 150 guests must use the Professional track.
 */
export function resolveTrack({ chosenTrack, isPublic, isTicketed, guests }: TrackInput): TrackResolution {
  const reasons: string[] = []
  if (isPublic) reasons.push('the event is open to the public')
  if (isTicketed) reasons.push('tickets are issued or sold')
  if (guests !== null && guests > PERSONAL_MAX_GUESTS) {
    reasons.push(`guest count (${guests}) is over ${PERSONAL_MAX_GUESTS}`)
  }

  const mustBePro = reasons.length > 0
  const effectiveTrack: RenterTrack = mustBePro ? 'professional' : chosenTrack
  const autoSwitched = chosenTrack === 'personal' && mustBePro

  if (!autoSwitched) {
    return { effectiveTrack, autoSwitched: false, reasons, explanation: null }
  }

  const joined =
    reasons.length === 1
      ? reasons[0]
      : `${reasons.slice(0, -1).join(', ')} and ${reasons[reasons.length - 1]}`

  return {
    effectiveTrack: 'professional',
    autoSwitched: true,
    reasons,
    explanation: `Switched to the Professional track because ${joined}. Personal bookings are for private, non-ticketed gatherings of up to ${PERSONAL_MAX_GUESTS} guests.`,
  }
}

const toDate = (d: string) => new Date(`${d}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Earliest date for a private booking: at least 24 hours (1 calendar day) ahead. */
export function earliestPersonalDate(today: string): string {
  const d = toDate(today)
  d.setUTCDate(d.getUTCDate() + 1)
  return iso(d)
}

/** True when `date` is sooner than 24 hours ahead. */
export const tooSoonForPersonal = (date: string, today: string) => date < earliestPersonalDate(today)

/** Earliest allowed date: GEA permit lead time when public or ticketed, otherwise 24 hours ahead. */
export const earliestBookingDate = (today: string, requiresGeaPermit: boolean) =>
  requiresGeaPermit ? earliestPublicEventDate(today) : earliestPersonalDate(today)

// ---------------------------------------------------------------------------
// Mocked Nafath & Wathq CR lookup (demo only; fictional identities & companies)
// ---------------------------------------------------------------------------

export const EXAMPLE_NAFATH_PERSONAL = {
  name: 'Sara Al-Qahtani',
  idMasked: '1•••••••42',
  mobileMasked: '05• ••• ••12',
  code: '47',
} as const

export const EXAMPLE_NAFATH_SIGNATORY = {
  name: 'Ahmed Al-Harbi',
  idMasked: '1•••••••85',
  role: 'Authorised manager on CR',
  code: '62',
} as const

export interface CompanyInfo {
  crNumber: string
  name: string
  vatNumber: string
  status: string
  expiry: string
  address: string
  signatory: string
}

export const EXAMPLE_COMPANIES: Record<string, CompanyInfo> = {
  '2050123456': {
    crNumber: '2050123456',
    name: 'Bright Lane Marketing Co.',
    vatNumber: '310123456700003',
    status: 'Active',
    expiry: 'Aug 2027',
    address: 'King Fahd Rd, Al Khobar 34424',
    signatory: EXAMPLE_NAFATH_SIGNATORY.name,
  },
  '2051987654': {
    crNumber: '2051987654',
    name: 'East Coast Tech Events LLC',
    vatNumber: '310987654300003',
    status: 'Active',
    expiry: 'Nov 2027',
    address: 'Al Shati District, Dammam 32414',
    signatory: EXAMPLE_NAFATH_SIGNATORY.name,
  },
}

export const DEFAULT_EXAMPLE_CR = '2050123456'

export type CrLookupResult =
  | { ok: true; company: CompanyInfo }
  | { ok: false; message: string }

/** Mocked Wathq CR lookup. Accepts any 10-digit CR and returns a fictional company for the demo. */
export function lookupExampleCR(raw: string): CrLookupResult {
  const digits = raw.replace(/[\s-]/g, '').trim()
  if (!/^\d{10}$/.test(digits)) {
    return {
      ok: false,
      message: 'Enter the 10-digit Commercial Registration number.',
    }
  }
  const known = EXAMPLE_COMPANIES[digits]
  if (known) return { ok: true, company: known }

  return {
    ok: true,
    company: {
      crNumber: digits,
      name: 'Sharqiya Gatherings Co.',
      vatNumber: `310${digits.slice(-7)}00003`,
      status: 'Active',
      expiry: 'Oct 2027',
      address: 'Al Khobar, Eastern Province',
      signatory: EXAMPLE_NAFATH_SIGNATORY.name,
    },
  }
}

// ---------------------------------------------------------------------------
// Professional permit route & document checklist
// ---------------------------------------------------------------------------

export type PermitRoute = 'registered-organiser' | 'have-permit' | 'masa7a-support'

export interface ProDocDefinition {
  id: 'insurance' | 'operating-plan' | 'vendor-list'
  title: string
  hint: string
  exampleFile: string
}

export const PRO_DOCUMENTS: readonly ProDocDefinition[] = [
  {
    id: 'insurance',
    title: 'Liability insurance certificate',
    hint: 'Covers the event dates and venue capacity.',
    exampleFile: 'bright-lane-insurance.pdf',
  },
  {
    id: 'operating-plan',
    title: 'Event operating plan',
    hint: 'Floor layout, crowd flow, and load-in timing.',
    exampleFile: 'operating-plan.pdf',
  },
  {
    id: 'vendor-list',
    title: 'Vendor list with CRs',
    hint: 'Active CR numbers for catering, AV, or staging suppliers.',
    exampleFile: 'vendor-list.pdf',
  },
] as const

export type ProDocumentId = ProDocDefinition['id']

export type DocumentStatus =
  | { mode: 'pending' }
  | { mode: 'attached'; fileName: string; isExample: boolean }
  | { mode: 'deadline' }

export type ProDocumentsState = Record<ProDocumentId, DocumentStatus>

export const INITIAL_PRO_DOCUMENTS: ProDocumentsState = {
  insurance: { mode: 'pending' },
  'operating-plan': { mode: 'pending' },
  'vendor-list': { mode: 'pending' },
}

export function allProDocumentsResolved(docs: ProDocumentsState): boolean {
  return PRO_DOCUMENTS.every((d) => docs[d.id]?.mode !== 'pending')
}
