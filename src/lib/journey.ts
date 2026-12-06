import {
  CITIES,
  EVENT_TYPES,
  PERSONAL_MAX_GUESTS,
  SPACE_TYPES,
  type BookingUnit,
  type City,
  type EventType,
  type RenterTrack,
  type SpaceType,
} from '../config/business'
import { NO_FILTERS, type ExploreFilters } from './exploreFilters'
import { offPeakHoursOf } from './hours'
import { EXPLORE_CATEGORY_IDS } from '../config/exploreCategories'
import { CHOICE_GROUPS, OCCASIONS, QUESTIONS, isOccasion, type ChoiceGroupId, type OccasionId, type QuestionId } from '../config/occasions'
import { CATALOGUE } from '../data/catalogue'
import { HOST_REQUESTS } from '../data/ownerDemo'
import { effectiveRules, SPACE_RULES } from '../data/spaceRules'
import { getSpace } from '../data/spaces'
import { demoVendorOrders, localToday } from '../data/vendorDemo'
import type { CatalogueEdit, SpaceRuleEdit } from '../data/vendorTypes'
import { resolveTrack, type CompanyInfo } from './bookingTrack'
import { PAYMENT_METHOD_IDS, type PaymentMethodId } from './checkout'
import { applyCatalogueEdits, startingOccasion, defaultAnswers, type Answers } from './options'
import { legacyItems, priceBooking, validateBooking, type Choices, type ItemLine, type PriceBreakdown } from './pricing'
import { INITIAL_TAB_STACKS, ROLES, TAB_IDS, type Role, type TabId, type TabStacks } from './tabs'
import {
  VENDOR_ORDER_STATUSES,
  applyVendorAction,
  canAct,
  ordersForBooking,
  undoVendorAction,
  type ActionContext,
  type VendorAction,
  type VendorOrder,
} from './vendorOrders'

/**
 * Shared state for the renter journey (Describe → Matches → Space → Book → Confirmation)
 * and the owner journey (List → Price → Availability → Earnings).
 *
 * Only inputs are stored. Anything that can be worked out from them (matches from the
 * brief, the price from the booking) is derived when a screen renders, so editing the
 * brief or the sample data can never leave stale results behind.
 */

/** What the renter told us on /find. Every structured field is optional; free text may carry the rest. */
export interface EventBrief {
  eventType: EventType | null
  guests: number | null
  city: City | null
  /** 'YYYY-MM-DD' */
  date: string | null
  budgetSAR: number | null
  hours: number | null
  freeText: string
}

/** The booking being put together on /book/:id. Its space is the one the renter chose. */
export interface BookingDraft {
  spaceId: string
  unit: BookingUnit
  /** Whole hours when unit = 'hour', whole days when unit = 'day'. */
  quantity: number
  /** 'YYYY-MM-DD' */
  date: string | null
  /** 'HH:MM', 24-hour, e.g. '16:00'. Null until the renter picks a start time (Plan sheet). */
  startTime: string | null
  /** The occasion chosen in the Plan sheet (starts from the brief). Shapes questions, picks and items. */
  occasion: OccasionId | null
  /** Answers to the occasion's own questions. */
  answers: Answers
  /** Picks in the occasion's "pick N" groups. */
  choices: Choices
  /** Catalogue items with quantities (replaced `addOnIds`; old journeys are migrated on load). */
  items: ItemLine[]
  /** When guests arrive and leave, if not at the start and end of the booking ('HH:MM'). */
  guestsArrive: string | null
  guestsLeave: string | null
  /** Track chosen by the renter (auto-switch to Professional applies if public, ticketed, or > 150 guests). */
  track: RenterTrack
  isPublic: boolean | null
  isTicketed: boolean | null
  guests: number | null
  pdplConsent: boolean
  nafathVerified: boolean
  company: CompanyInfo | null
  paymentMethod: PaymentMethodId
  signatoryName: string
  signatoryTitle: string
  waiverSignedAt: string | null
}

/** A booking the renter confirmed. Fake: nothing is sent anywhere. */
export interface ConfirmedBooking extends BookingDraft {
  /** Fake reference shown on /confirmation, e.g. 'MS7-4821'. */
  reference: string
  /** ISO timestamp. */
  confirmedAt: string
  /** True for the seeded example booking that keeps the Bookings tab from being empty. */
  example: boolean
}

/** The space an owner lists on /owner/list, then prices and opens dates for. Fake: nothing is sent. */
export interface OwnerListing {
  name: string
  type: SpaceType
  city: City
  district: string
  sizeSqm: number
  capacity: number | null
  availableFor: EventType[]
  /** Photos stay on the device as previews; only the count is kept. */
  photoCount: number
  /** The rates the owner accepted on /owner/price; null until then. */
  pricePerHour: number | null
  pricePerDay: number | null
  /** 'YYYY-MM-DD' dates the owner closed on /owner/availability. */
  blockedDates: string[]
}

/** The demo host's answer to a booking request (owner UX pass). */
export type HostAnswer = 'approved' | 'declined'

/**
 * What the demo host changed on his live space and his answers to requests (owner UX pass).
 * Keyed to data/ownerDemo.ts; prices null mean "the space's own rates".
 */
export interface HostState {
  /** Request id → answer, for requests that were waiting (HOST_REQUESTS with status 'pending'). */
  answers: Record<string, HostAnswer>
  /** Why a request was declined, by request id. */
  declineReasons: Record<string, string>
  pricePerHour: number | null
  pricePerDay: number | null
  /** 'YYYY-MM-DD' dates the host closed on his live space. */
  blockedDates: string[]
  /** True while the host has paused new bookings. */
  paused: boolean
}

/** The vendor side (4 Dec 2026): every vendor order, and what the vendor and owner changed. */
export interface VendorState {
  orders: VendorOrder[]
  /** The demo vendor's catalogue edits, by item id. */
  catalogue: Record<string, CatalogueEdit>
  /** Owners' "Vendors and access" edits, by space id. */
  ruleEdits: Record<string, SpaceRuleEdit>
  /** The demo vendor paused new orders (busy mode): renters can't add its items. */
  paused: boolean
}

/** Demo-only switches, set on the /demo screen. */
export interface DemoSettings {
  /** True while the autopilot plays the journey (lib/demo/bus.ts). Never persisted as true. */
  autopilot: boolean
  /** The in-app "Reduce motion" switch. The OS setting (prefers-reduced-motion) also applies. */
  reduceMotion: boolean
}

/** The demo account the visitor chose on /welcome (4 Dec): real log in and sign up are not live. */
export interface Account {
  role: Role
  name: string
}

/** The Explore map's camera, kept so Back from a space returns to the same view (spec AC12). */
export interface MapCamera {
  lng: number
  lat: number
  zoom: number
}

export type SheetDetent = 'peek' | 'half' | 'full'

/** Explore: list or map, the map's place and selection, and the filters both share. */
export interface ExploreState {
  view: 'list' | 'map'
  camera: MapCamera | null
  selectedId: string | null
  detent: SheetDetent
  /** "Search as I move the map" (default on). Off shows a "Search this area" pill. */
  searchAsMove: boolean
  filters: ExploreFilters
  /** Spaces whose map card was shown this session (the "viewed" pin). */
  viewedIds: string[]
  /** The "Prices are per hour" legend was dismissed. */
  legendSeen: boolean
}

export const INITIAL_EXPLORE: ExploreState = {
  view: 'list',
  camera: null,
  selectedId: null,
  detent: 'peek',
  searchAsMove: true,
  filters: NO_FILTERS,
  viewedIds: [],
  legendSeen: false,
}

export interface JourneyState {
  /** Null until the visitor picks a demo account on /welcome. */
  account: Account | null
  brief: EventBrief | null
  draft: BookingDraft | null
  /** The latest booking the renter confirmed (also the first item of `bookings`). */
  confirmed: ConfirmedBooking | null
  listing: OwnerListing | null
  /** Space ids the renter hearted on Matches, in the order they were added. */
  shortlist: string[]
  /** Last path visited in each bottom tab. */
  tabStacks: TabStacks
  /** All bookings, newest first. Starts with one example booking (EXAMPLE_BOOKING). */
  bookings: ConfirmedBooking[]
  /** True once the owner pressed Go live on /owner/verify. */
  ownerLive: boolean
  demo: DemoSettings
  /** The demo host's live space and request answers (owner UX pass). */
  host: HostState
  /** Vendor orders, catalogue edits and access rules (vendor accounts). */
  vendor: VendorState
  /** Explore list / map state (map view benchmark, 5 Dec). */
  explore: ExploreState
}

export type JourneyAction =
  /** Signs in to a demo account; null signs out (back to /welcome). */
  | { type: 'setAccount'; account: Account | null }
  | { type: 'setBrief'; brief: EventBrief }
  | { type: 'selectSpace'; spaceId: string }
  | { type: 'updateDraft'; patch: Partial<Omit<BookingDraft, 'spaceId'>> }
  /** `reference` and `confirmedAt` come from the caller so the reducer stays pure. */
  | { type: 'confirm'; reference: string; confirmedAt: string }
  /** Starts (or replaces) the owner's listing; price and blocked dates start empty. */
  | { type: 'setListing'; listing: Omit<OwnerListing, 'pricePerHour' | 'pricePerDay' | 'blockedDates'> }
  | { type: 'setOwnerPrice'; pricePerHour: number; pricePerDay: number }
  | { type: 'toggleBlocked'; date: string }
  | { type: 'toggleShortlist'; spaceId: string }
  | { type: 'setTabPath'; tab: TabId; path: string }
  | { type: 'setOwnerLive'; live: boolean }
  | { type: 'setDemo'; patch: Partial<DemoSettings> }
  // Owner UX pass: the demo host's requests and live space.
  /** null clears the answer (Undo). */
  | { type: 'answerRequest'; id: string; answer: HostAnswer | null; reason?: string }
  | { type: 'setHostPrice'; pricePerHour: number; pricePerDay: number }
  | { type: 'toggleHostBlocked'; date: string }
  | { type: 'setHostPaused'; paused: boolean }
  // Vendor accounts: one action on one order through the status machine (lib/vendorOrders.ts).
  | { type: 'vendorAction'; orderId: string; action: VendorAction; ctx: Omit<ActionContext, 'autoApprove'> }
  /** Puts an order back as it was before its last action (banner Undo). */
  | { type: 'vendorUndo'; orderId: string }
  | { type: 'editCatalogueItem'; itemId: string; patch: CatalogueEdit }
  /** The demo vendor's "Taking orders" switch (Catalogue and Account share it). */
  | { type: 'setVendorPaused'; paused: boolean }
  | { type: 'editSpaceRules'; spaceId: string; patch: SpaceRuleEdit }
  /** Explore list / map: any part of the state (selection, camera, filters, sheet). */
  | { type: 'setExplore'; patch: Partial<ExploreState> }
  /** A map card was shown: the pin becomes "viewed". */
  | { type: 'markViewed'; spaceId: string }
  /** Clears the journey for the next visitor. Keeps the Reduce motion switch. */
  | { type: 'reset' }

/**
 * The seeded example booking (fictional, labelled Example in the UI), so the Bookings tab
 * is never empty during the demo.
 */
export const EXAMPLE_BOOKING: ConfirmedBooking = {
  spaceId: 'corniche-rooftop',
  unit: 'hour',
  quantity: 5,
  date: '2026-12-17',
  startTime: '17:00',
  occasion: 'year-end-celebration',
  answers: { 'company-name-on-signs': 'Bright Lane Studio', 'separate-areas': true },
  choices: { 'event-identity': ['welcome-signage', 'printed-materials'] },
  items: [{ itemId: 'saudi-coffee', qty: 40 }],
  guestsArrive: null,
  guestsLeave: null,
  track: 'personal',
  isPublic: false,
  isTicketed: false,
  guests: 40,
  pdplConsent: true,
  nafathVerified: true,
  company: null,
  paymentMethod: 'mada',
  signatoryName: '',
  signatoryTitle: '',
  waiverSignedAt: '2026-12-01T17:30:00.000Z',
  reference: 'MS7-2048',
  confirmedAt: '2026-12-01T17:30:00.000Z',
  example: true,
}

export const INITIAL_DEMO: DemoSettings = { autopilot: false, reduceMotion: false }

/** The three demo accounts (made-up people and a made-up business). */
export const DEMO_ACCOUNTS: Record<Role, Account> = {
  renter: { role: 'renter', name: 'Sara Al-Otaibi' },
  owner: { role: 'owner', name: 'Majed Al-Qahtani' },
  vendor: { role: 'vendor', name: 'Dana Print House' },
}

/**
 * The seeded booking's two vendor orders (Dana Print House and Qahwat Al Saha Cart), already
 * accepted and approved by the owner, so every account has something to show on first open.
 */
function seedOrders(): VendorOrder[] {
  const rules = SPACE_RULES[EXAMPLE_BOOKING.spaceId]
  const at = '2026-12-01T18:00:00.000Z'
  return ordersForBooking(EXAMPLE_BOOKING, rules, EXAMPLE_BOOKING.confirmedAt).map((o) => {
    let x = applyVendorAction(o, 'accept', { by: 'vendor', at })
    x = applyVendorAction(x, 'approve-access', { by: 'owner', at: '2026-12-02T09:00:00.000Z' })
    const { undo: _u, ...clean } = x
    void _u
    return clean
  })
}

/** Older orders of the demo vendor, so its Orders › Past and Earnings are not empty. */
const PAST_VENDOR_ORDERS: VendorOrder[] = [
  {
    id: 'VO-1733-1', bookingRef: 'MS7-1733', spaceId: 'khobar-office-floor', vendorId: 'dana-print', occasion: 'workshop', date: '2026-11-19', guests: 24,
    lines: [
      { itemId: 'agenda-cards', label: 'Printed agenda cards · 24 people', qty: 24, vendorCost: 96 },
      { itemId: 'roll-up-banner', label: 'Roll-up banner × 1', qty: 1, vendorCost: 260 },
    ],
    brief: [{ label: 'Name on the signs', value: 'Data skills workshop' }],
    status: 'paid-out',
    timeline: { vendorArrive: '08:30', setupDoneBy: '08:40', guestsArrive: '09:00', eventEnds: '15:00', packDownBy: '15:10' },
    ownerAccess: 'approved',
    history: [
      { at: '2026-11-10T09:00:00.000Z', status: 'requested', by: 'renter' },
      { at: '2026-11-10T10:00:00.000Z', status: 'access-approved', by: 'vendor' },
      { at: '2026-11-19T15:10:00.000Z', status: 'completed', by: 'vendor' },
      { at: '2026-11-22T09:00:00.000Z', status: 'paid-out', by: 'masa7a' },
    ],
  },
  {
    id: 'VO-2911-1', bookingRef: 'MS7-2911', spaceId: 'corniche-rooftop', vendorId: 'dana-print', occasion: 'conference', date: '2026-11-26', guests: 70,
    lines: [
      { itemId: 'name-badges', label: 'Printed name badges · 70 people', qty: 70, vendorCost: 420 },
      { itemId: 'welcome-signage', label: 'Welcome signage × 2', qty: 2, vendorCost: 360 },
    ],
    brief: [{ label: 'Name on the signs', value: 'Training day' }],
    status: 'paid-out',
    timeline: { vendorArrive: '15:15', setupDoneBy: '15:30', guestsArrive: '16:00', eventEnds: '21:00', packDownBy: '21:10' },
    ownerAccess: 'approved',
    history: [
      { at: '2026-11-18T09:00:00.000Z', status: 'requested', by: 'renter' },
      { at: '2026-11-18T11:00:00.000Z', status: 'accepted', by: 'vendor' },
      { at: '2026-11-18T12:00:00.000Z', status: 'access-approved', by: 'owner' },
      { at: '2026-11-26T21:10:00.000Z', status: 'completed', by: 'vendor' },
      { at: '2026-11-29T09:00:00.000Z', status: 'paid-out', by: 'masa7a' },
    ],
  },
]

/**
 * The vendor side as a new demo starts: the live orders dated relative to `today`
 * (data/vendorDemo.ts), the seeded booking's two orders and the November history.
 * `reset` calls this again, so the event-day job is dated on the day of the reset, not of the page load.
 */
export function initialVendor(today: string = localToday(), now: Date = new Date()): VendorState {
  return { orders: [...demoVendorOrders(today, now), ...seedOrders(), ...PAST_VENDOR_ORDERS], catalogue: {}, ruleEdits: {}, paused: false }
}

export const INITIAL_VENDOR: VendorState = initialVendor()

export const INITIAL_HOST: HostState = { answers: {}, declineReasons: {}, pricePerHour: null, pricePerDay: null, blockedDates: [], paused: false }

/** Requests the demo host can still answer. */
const PENDING_REQUEST_IDS: readonly string[] = HOST_REQUESTS.filter((r) => r.status === 'pending').map((r) => r.id)

export const INITIAL_JOURNEY: JourneyState = {
  account: null,
  brief: null,
  draft: null,
  confirmed: null,
  listing: null,
  shortlist: [],
  tabStacks: INITIAL_TAB_STACKS,
  bookings: [EXAMPLE_BOOKING],
  ownerLive: false,
  demo: INITIAL_DEMO,
  host: INITIAL_HOST,
  vendor: INITIAL_VENDOR,
  explore: INITIAL_EXPLORE,
}

export const EMPTY_BRIEF: EventBrief = {
  eventType: null,
  guests: null,
  city: null,
  date: null,
  budgetSAR: null,
  hours: null,
  freeText: '',
}

export function journeyReducer(state: JourneyState, action: JourneyAction): JourneyState {
  switch (action.type) {
    case 'setAccount':
      // Switching account starts each menu from its first screen again.
      return { ...state, account: action.account, tabStacks: INITIAL_TAB_STACKS }

    case 'setBrief':
      return { ...state, brief: action.brief }

    case 'selectSpace': {
      const space = getSpace(action.spaceId)
      if (!space) return state
      // Coming back to the same space keeps the renter's choices.
      if (state.draft?.spaceId === space.id) return state
      const occasion = startingOccasion(space, effectiveRules(space.id, state.vendor.ruleEdits[space.id]), state.brief?.eventType ?? null)
      const briefHours = state.brief?.hours
      const quantity =
        briefHours != null && Number.isInteger(briefHours) && briefHours >= space.minHours
          ? briefHours
          : Math.max(space.minHours, occasion ? OCCASIONS[occasion].defaultHours : 0)
      const briefGuests = state.brief?.guests ?? null
      const track: RenterTrack = briefGuests !== null && briefGuests > PERSONAL_MAX_GUESTS ? 'professional' : 'personal'
      return {
        ...state,
        draft: {
          spaceId: space.id,
          unit: 'hour',
          quantity,
          date: state.brief?.date ?? null,
          startTime: null,
          occasion,
          answers: occasion ? defaultAnswers(occasion, space) : {},
          choices: {},
          items: [],
          guestsArrive: null,
          guestsLeave: null,
          track,
          isPublic: null,
          isTicketed: null,
          guests: briefGuests,
          pdplConsent: false,
          nafathVerified: false,
          company: null,
          paymentMethod: 'mada',
          signatoryName: '',
          signatoryTitle: '',
          waiverSignedAt: null,
        },
      }
    }

    case 'updateDraft':
      if (!state.draft) return state
      return { ...state, draft: { ...state.draft, ...action.patch } }

    case 'confirm': {
      const { draft } = state
      if (!draft) return state
      const space = getSpace(draft.spaceId)
      if (!space || validateBooking(space, draft.unit, draft.quantity)) return state
      const guests = draft.guests ?? state.brief?.guests ?? null
      const resolved = resolveTrack({
        chosenTrack: draft.track,
        isPublic: Boolean(draft.isPublic),
        isTicketed: Boolean(draft.isTicketed),
        guests,
      })
      const confirmed: ConfirmedBooking = {
        ...draft,
        track: resolved.effectiveTrack,
        guests,
        answers: { ...draft.answers },
        choices: { ...draft.choices },
        items: draft.items.map((l) => ({ ...l })),
        waiverSignedAt: draft.waiverSignedAt ?? action.confirmedAt,
        reference: action.reference,
        confirmedAt: action.confirmedAt,
        example: false,
      }
      const rules = effectiveRules(space.id, state.vendor.ruleEdits[space.id])
      const orders = ordersForBooking(confirmed, rules, action.confirmedAt, applyCatalogueEdits(state.vendor.catalogue))
      return {
        ...state,
        draft: null,
        confirmed,
        bookings: [confirmed, ...state.bookings.filter((b) => b.reference !== action.reference)],
        vendor: { ...state.vendor, orders: [...orders, ...state.vendor.orders.filter((o) => o.bookingRef !== action.reference)] },
      }
    }

    case 'setListing':
      return { ...state, listing: { ...action.listing, availableFor: [...action.listing.availableFor], pricePerHour: null, pricePerDay: null, blockedDates: [] } }

    case 'setOwnerPrice':
      if (!state.listing || !(action.pricePerHour > 0) || !(action.pricePerDay > 0)) return state
      return { ...state, listing: { ...state.listing, pricePerHour: action.pricePerHour, pricePerDay: action.pricePerDay } }

    case 'toggleBlocked': {
      if (!state.listing || !isDate(action.date)) return state
      const blocked = state.listing.blockedDates
      const blockedDates = blocked.includes(action.date) ? blocked.filter((d) => d !== action.date) : [...blocked, action.date].sort()
      return { ...state, listing: { ...state.listing, blockedDates } }
    }

    case 'toggleShortlist': {
      if (!getSpace(action.spaceId)) return state
      const has = state.shortlist.includes(action.spaceId)
      return { ...state, shortlist: has ? state.shortlist.filter((id) => id !== action.spaceId) : [...state.shortlist, action.spaceId] }
    }

    case 'setTabPath':
      if (!action.path.startsWith('/') || state.tabStacks[action.tab] === action.path) return state
      return { ...state, tabStacks: { ...state.tabStacks, [action.tab]: action.path } }

    case 'setOwnerLive':
      return state.ownerLive === action.live ? state : { ...state, ownerLive: action.live }

    case 'setDemo':
      return { ...state, demo: { ...state.demo, ...action.patch } }

    case 'answerRequest': {
      if (!PENDING_REQUEST_IDS.includes(action.id)) return state
      const answers = { ...state.host.answers }
      const declineReasons = { ...state.host.declineReasons }
      delete declineReasons[action.id]
      if (action.answer === null) delete answers[action.id]
      else answers[action.id] = action.answer
      if (action.answer === 'declined' && action.reason) declineReasons[action.id] = action.reason
      return { ...state, host: { ...state.host, answers, declineReasons } }
    }

    case 'setHostPrice':
      if (!(action.pricePerHour > 0) || !(action.pricePerDay > 0)) return state
      return { ...state, host: { ...state.host, pricePerHour: action.pricePerHour, pricePerDay: action.pricePerDay } }

    case 'toggleHostBlocked': {
      if (!isDate(action.date)) return state
      const blocked = state.host.blockedDates
      const blockedDates = blocked.includes(action.date) ? blocked.filter((d) => d !== action.date) : [...blocked, action.date].sort()
      return { ...state, host: { ...state.host, blockedDates } }
    }

    case 'setHostPaused':
      return state.host.paused === action.paused ? state : { ...state, host: { ...state.host, paused: action.paused } }

    case 'vendorAction': {
      const order = state.vendor.orders.find((o) => o.id === action.orderId)
      if (!order || !canAct(order, action.action, action.ctx.by)) return state
      const autoApprove = effectiveRules(order.spaceId, state.vendor.ruleEdits[order.spaceId]).vendorApproval === 'auto-for-verified'
      const next = applyVendorAction(order, action.action, { ...action.ctx, autoApprove })
      if (next === order) return state
      return { ...state, vendor: { ...state.vendor, orders: state.vendor.orders.map((o) => (o.id === order.id ? next : o)) } }
    }

    case 'vendorUndo': {
      const order = state.vendor.orders.find((o) => o.id === action.orderId)
      if (!order?.undo) return state
      return { ...state, vendor: { ...state.vendor, orders: state.vendor.orders.map((o) => (o.id === order.id ? undoVendorAction(o) : o)) } }
    }

    case 'editCatalogueItem': {
      if (!CATALOGUE.some((i) => i.id === action.itemId)) return state
      const edit = { ...state.vendor.catalogue[action.itemId], ...action.patch }
      return { ...state, vendor: { ...state.vendor, catalogue: { ...state.vendor.catalogue, [action.itemId]: edit } } }
    }

    case 'setVendorPaused':
      return state.vendor.paused === action.paused ? state : { ...state, vendor: { ...state.vendor, paused: action.paused } }

    case 'editSpaceRules': {
      if (!getSpace(action.spaceId)) return state
      const edit = { ...state.vendor.ruleEdits[action.spaceId], ...action.patch }
      return { ...state, vendor: { ...state.vendor, ruleEdits: { ...state.vendor.ruleEdits, [action.spaceId]: edit } } }
    }

    case 'setExplore':
      return { ...state, explore: { ...state.explore, ...action.patch } }

    case 'markViewed':
      if (state.explore.viewedIds.includes(action.spaceId) || !getSpace(action.spaceId)) return state
      return { ...state, explore: { ...state.explore, viewedIds: [...state.explore.viewedIds, action.spaceId] } }

    case 'reset':
      return { ...INITIAL_JOURNEY, demo: { ...INITIAL_DEMO, reduceMotion: state.demo.reduceMotion }, vendor: initialVendor() }
  }
}

/** Fake booking reference, e.g. 'MS7-4821'. Pass a seeded `random` in tests. */
export function makeReference(random: () => number = Math.random): string {
  return `MS7-${1000 + Math.floor(random() * 9000)}`
}

/** Price of a confirmed booking, worked out from its inputs (never stored). */
export function confirmedBreakdown(booking: ConfirmedBooking): PriceBreakdown {
  const space = getSpace(booking.spaceId)
  if (!space) throw new Error(`Unknown space ${booking.spaceId}`)
  return priceBooking({
    space,
    unit: booking.unit,
    quantity: booking.quantity,
    items: booking.items,
    choices: booking.choices,
    guests: booking.guests,
    track: booking.track,
    catalogue: bookingCatalogue(booking.spaceId),
    // The same off-peak hours Book and checkout price (useBookingDraft), so the Pass total matches.
    offPeakHours: booking.unit === 'hour' ? offPeakHoursOf(space, booking.date, booking.startTime, booking.quantity) : 0,
  })
}

/** The catalogue a booking at this space is priced from: Masa7a's catalogue plus the host's own extras. */
export function bookingCatalogue(spaceId: string, edits: Record<string, CatalogueEdit> = {}) {
  return [...applyCatalogueEdits(edits), ...(SPACE_RULES[spaceId]?.hostItems ?? [])]
}

// ---------------------------------------------------------------------------
// Persistence: sessionStorage, so a refresh mid-demo keeps progress and a new
// tab starts clean. Bump the key when the shape changes; old data is ignored.
// ---------------------------------------------------------------------------

export const STORAGE_KEY = 'sr-journey-v2'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Reads saved progress. Missing, corrupt or blocked storage all give a fresh journey. */
export function loadJourney(storage: StorageLike | undefined): JourneyState {
  if (!storage) return INITIAL_JOURNEY
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? sanitizeJourney(JSON.parse(raw)) : INITIAL_JOURNEY
  } catch {
    return INITIAL_JOURNEY
  }
}

/** Saves progress; an empty journey removes the key. Never throws (private mode, quota). */
export function saveJourney(storage: StorageLike | undefined, state: JourneyState): void {
  if (!storage) return
  try {
    const saved: JourneyState = { ...state, demo: { ...state.demo, autopilot: false } }
    if (JSON.stringify(saved) === JSON.stringify(INITIAL_JOURNEY)) storage.removeItem(STORAGE_KEY)
    else storage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // Storage unavailable: the demo still works, it just won't survive a refresh.
  }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const positive = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null
/** Item lines: known items, positive whole quantities, each item once. Old journeys stored `addOnIds`. */
function sanitizeItems(v: Obj, spaceId: string, unit: 'hour' | 'day', quantity: number): ItemLine[] {
  const catalogue = bookingCatalogue(spaceId)
  if (!Array.isArray(v.items)) {
    const ids = Array.isArray(v.addOnIds) ? v.addOnIds.filter((id): id is string => typeof id === 'string') : []
    return legacyItems([...new Set(ids)], unit, quantity, catalogue)
  }
  const seen = new Set<string>()
  const out: ItemLine[] = []
  for (const l of v.items) {
    if (!isObj(l) || typeof l.itemId !== 'string' || seen.has(l.itemId) || !catalogue.some((i) => i.id === l.itemId)) continue
    const qty = positive(l.qty)
    if (!qty || !Number.isInteger(qty)) continue
    seen.add(l.itemId)
    out.push({ itemId: l.itemId, qty })
  }
  return out
}

function sanitizeAnswers(v: unknown): Answers {
  if (!isObj(v)) return {}
  const out: Answers = {}
  for (const [k, x] of Object.entries(v)) {
    if (!(k in QUESTIONS)) continue
    if (typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))) out[k as QuestionId] = x
  }
  return out
}

function sanitizeChoices(v: unknown): Choices {
  if (!isObj(v)) return {}
  const out: Choices = {}
  for (const [k, x] of Object.entries(v)) {
    const g = CHOICE_GROUPS[k as ChoiceGroupId]
    if (!g || !Array.isArray(x)) continue
    const picks = [...new Set(x.filter((p): p is string => typeof p === 'string' && g.options.some((o) => o.id === p)))].slice(0, g.pickMax)
    if (picks.length) out[k as ChoiceGroupId] = picks
  }
  return out
}

/** The occasion-aware fields of a draft or a booking (missing in journeys saved before 4 Dec). */
function sanitizePlanFields(v: Obj, spaceId: string, unit: 'hour' | 'day', quantity: number) {
  return {
    occasion: isOccasion(v.occasion) ? v.occasion : null,
    answers: sanitizeAnswers(v.answers),
    choices: sanitizeChoices(v.choices),
    items: sanitizeItems(v, spaceId, unit, quantity),
    guestsArrive: isTime(v.guestsArrive) ? v.guestsArrive : null,
    guestsLeave: isTime(v.guestsLeave) ? v.guestsLeave : null,
  }
}

function sanitizeBrief(v: unknown): EventBrief | null {
  if (!isObj(v)) return null
  return {
    eventType: oneOf(EVENT_TYPES, v.eventType),
    guests: positive(v.guests),
    city: oneOf(CITIES, v.city),
    date: isDate(v.date) ? v.date : null,
    budgetSAR: positive(v.budgetSAR),
    hours: positive(v.hours),
    freeText: typeof v.freeText === 'string' ? v.freeText : '',
  }
}

const boolOrNull = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)

function sanitizeCompany(v: unknown): CompanyInfo | null {
  if (!isObj(v)) return null
  if (typeof v.crNumber !== 'string' || typeof v.name !== 'string' || typeof v.vatNumber !== 'string') return null
  return {
    crNumber: v.crNumber,
    name: v.name,
    vatNumber: v.vatNumber,
    status: typeof v.status === 'string' ? v.status : 'Active',
    expiry: typeof v.expiry === 'string' ? v.expiry : '',
    address: typeof v.address === 'string' ? v.address : '',
    signatory: typeof v.signatory === 'string' ? v.signatory : '',
  }
}

/** Drops the draft if its space no longer exists; repairs anything else. */
function sanitizeDraft(v: unknown): BookingDraft | null {
  if (!isObj(v) || typeof v.spaceId !== 'string') return null
  const space = getSpace(v.spaceId)
  if (!space) return null
  const unit = oneOf(['hour', 'day'] as const, v.unit) ?? 'hour'
  const q = positive(v.quantity)
  const quantity = q !== null && !validateBooking(space, unit, q) ? q : unit === 'hour' ? space.minHours : 1
  return {
    spaceId: space.id,
    unit,
    quantity,
    date: isDate(v.date) ? v.date : null,
    startTime: isTime(v.startTime) ? v.startTime : null,
    ...sanitizePlanFields(v, space.id, unit, quantity),
    track: oneOf(['personal', 'professional'] as const, v.track) ?? 'personal',
    isPublic: boolOrNull(v.isPublic),
    isTicketed: boolOrNull(v.isTicketed),
    guests: positive(v.guests),
    pdplConsent: Boolean(v.pdplConsent),
    nafathVerified: Boolean(v.nafathVerified),
    company: sanitizeCompany(v.company),
    paymentMethod: oneOf(PAYMENT_METHOD_IDS, v.paymentMethod) ?? 'mada',
    signatoryName: typeof v.signatoryName === 'string' ? v.signatoryName : '',
    signatoryTitle: typeof v.signatoryTitle === 'string' ? v.signatoryTitle : '',
    waiverSignedAt: typeof v.waiverSignedAt === 'string' ? v.waiverSignedAt : null,
  }
}

/** A confirmed booking is all-or-nothing: if any part is off, it's dropped. */
function sanitizeConfirmed(v: unknown): ConfirmedBooking | null {
  if (!isObj(v) || typeof v.reference !== 'string' || typeof v.confirmedAt !== 'string') return null
  if (typeof v.spaceId !== 'string') return null
  const space = getSpace(v.spaceId)
  const unit = oneOf(['hour', 'day'] as const, v.unit)
  if (!space || !unit || typeof v.quantity !== 'number' || validateBooking(space, unit, v.quantity)) return null
  return {
    spaceId: space.id,
    unit,
    quantity: v.quantity,
    date: isDate(v.date) ? v.date : null,
    startTime: isTime(v.startTime) ? v.startTime : null,
    ...sanitizePlanFields(v, space.id, unit, v.quantity),
    track: oneOf(['personal', 'professional'] as const, v.track) ?? 'personal',
    isPublic: boolOrNull(v.isPublic),
    isTicketed: boolOrNull(v.isTicketed),
    guests: positive(v.guests),
    pdplConsent: Boolean(v.pdplConsent),
    nafathVerified: Boolean(v.nafathVerified),
    company: sanitizeCompany(v.company),
    paymentMethod: oneOf(PAYMENT_METHOD_IDS, v.paymentMethod) ?? 'mada',
    signatoryName: typeof v.signatoryName === 'string' ? v.signatoryName : '',
    signatoryTitle: typeof v.signatoryTitle === 'string' ? v.signatoryTitle : '',
    waiverSignedAt: typeof v.waiverSignedAt === 'string' ? v.waiverSignedAt : null,
    reference: v.reference,
    confirmedAt: v.confirmedAt,
    example: v.example === true,
  }
}

/** A listing needs a type, a city and a size; anything else is repaired. */
function sanitizeListing(v: unknown): OwnerListing | null {
  if (!isObj(v)) return null
  const type = oneOf(SPACE_TYPES, v.type)
  const city = oneOf(CITIES, v.city)
  const sizeSqm = positive(v.sizeSqm)
  if (!type || !city || !sizeSqm) return null
  const hour = positive(v.pricePerHour)
  const day = positive(v.pricePerDay)
  return {
    name: typeof v.name === 'string' ? v.name : '',
    type,
    city,
    district: typeof v.district === 'string' ? v.district : '',
    sizeSqm,
    capacity: positive(v.capacity),
    availableFor: Array.isArray(v.availableFor) ? [...new Set(v.availableFor.map((e) => oneOf(EVENT_TYPES, e)).filter((e) => e !== null))] : [],
    photoCount: positive(v.photoCount) ?? 0,
    pricePerHour: hour && day ? hour : null,
    pricePerDay: hour && day ? day : null,
    blockedDates: Array.isArray(v.blockedDates) ? [...new Set(v.blockedDates.filter(isDate))].sort() : [],
  }
}

/** Keeps only answers to requests that exist and were waiting; prices only as a pair. */
function sanitizeHost(v: unknown): HostState {
  if (!isObj(v)) return INITIAL_HOST
  const answers: Record<string, HostAnswer> = {}
  const declineReasons: Record<string, string> = {}
  const a = isObj(v.answers) ? v.answers : {}
  const r = isObj(v.declineReasons) ? v.declineReasons : {}
  for (const id of PENDING_REQUEST_IDS) {
    const answer = oneOf(['approved', 'declined'] as const, a[id])
    if (!answer) continue
    answers[id] = answer
    if (answer === 'declined' && typeof r[id] === 'string' && r[id]) declineReasons[id] = r[id] as string
  }
  const hour = positive(v.pricePerHour)
  const day = positive(v.pricePerDay)
  return {
    answers,
    declineReasons,
    pricePerHour: hour && day ? hour : null,
    pricePerDay: hour && day ? day : null,
    blockedDates: Array.isArray(v.blockedDates) ? [...new Set(v.blockedDates.filter(isDate))].sort() : [],
    paused: v.paused === true,
  }
}

const STATUSES = VENDOR_ORDER_STATUSES as readonly string[]

/** An order is all-or-nothing, like a booking: if its shape is off, it is dropped. */
function sanitizeOrder(v: unknown): VendorOrder | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.bookingRef !== 'string' || typeof v.vendorId !== 'string') return null
  if (typeof v.spaceId !== 'string' || !getSpace(v.spaceId) || !isDate(v.date) || !STATUSES.includes(v.status as string)) return null
  if (!Array.isArray(v.lines) || !isObj(v.timeline) || !Array.isArray(v.history)) return null
  return v as unknown as VendorOrder
}

function sanitizeVendor(v: unknown): VendorState {
  if (!isObj(v)) return INITIAL_VENDOR
  const seen = new Set<string>()
  const orders = Array.isArray(v.orders)
    ? v.orders.map(sanitizeOrder).filter((o): o is VendorOrder => o !== null && !seen.has(o.id) && Boolean(seen.add(o.id)))
    : INITIAL_VENDOR.orders
  const catalogue: Record<string, CatalogueEdit> = {}
  if (isObj(v.catalogue)) {
    for (const [id, e] of Object.entries(v.catalogue)) {
      if (!CATALOGUE.some((i) => i.id === id) || !isObj(e)) continue
      const edit: CatalogueEdit = {}
      if (typeof e.active === 'boolean') edit.active = e.active
      if (positive(e.vendorCost)) edit.vendorCost = e.vendorCost as number
      if (typeof e.leadTimeDays === 'number' && e.leadTimeDays >= 0) edit.leadTimeDays = e.leadTimeDays
      if (typeof e.setupMinutes === 'number' && e.setupMinutes >= 0) edit.setupMinutes = e.setupMinutes
      catalogue[id] = edit
    }
  }
  const ruleEdits: Record<string, SpaceRuleEdit> = {}
  if (isObj(v.ruleEdits)) {
    for (const [id, e] of Object.entries(v.ruleEdits)) {
      if (!getSpace(id) || !isObj(e)) continue
      const edit: SpaceRuleEdit = {}
      const policy = oneOf(['masa7a-vendors', 'approved-list-only', 'no-outside-vendors'] as const, e.vendorPolicy)
      const approval = oneOf(['auto-for-verified', 'owner-approves-each'] as const, e.vendorApproval)
      if (policy) edit.vendorPolicy = policy
      if (approval) edit.vendorApproval = approval
      if (typeof e.earliestArrivalMin === 'number' && e.earliestArrivalMin >= 0) edit.earliestArrivalMin = e.earliestArrivalMin
      if (typeof e.latestDepartureMin === 'number' && e.latestDepartureMin >= 0) edit.latestDepartureMin = e.latestDepartureMin
      ruleEdits[id] = edit
    }
  }
  return { orders, catalogue, ruleEdits, paused: v.paused === true }
}

function sanitizeTabStacks(v: unknown): TabStacks {
  const stacks = { ...INITIAL_TAB_STACKS }
  if (!isObj(v)) return stacks
  for (const tab of TAB_IDS) {
    const path = v[tab]
    if (typeof path === 'string' && path.startsWith('/')) stacks[tab] = path
  }
  return stacks
}

function sanitizeBookings(v: unknown): ConfirmedBooking[] {
  if (!Array.isArray(v)) return [EXAMPLE_BOOKING]
  const seen = new Set<string>()
  return v
    .map(sanitizeConfirmed)
    .filter((b): b is ConfirmedBooking => b !== null && !seen.has(b.reference) && Boolean(seen.add(b.reference)))
}

export function sanitizeJourney(v: unknown): JourneyState {
  if (!isObj(v)) return INITIAL_JOURNEY
  const demo = isObj(v.demo) ? v.demo : {}
  const acc = isObj(v.account) ? v.account : null
  const role = acc ? (oneOf(ROLES, acc.role) as Role | null) : null
  return {
    account: role ? { role, name: typeof acc!.name === 'string' && acc!.name ? acc!.name : DEMO_ACCOUNTS[role].name } : null,
    brief: sanitizeBrief(v.brief),
    draft: sanitizeDraft(v.draft),
    confirmed: sanitizeConfirmed(v.confirmed),
    listing: sanitizeListing(v.listing),
    shortlist: Array.isArray(v.shortlist) ? [...new Set(v.shortlist.filter((id): id is string => typeof id === 'string' && Boolean(getSpace(id))))] : [],
    tabStacks: sanitizeTabStacks(v.tabStacks),
    bookings: sanitizeBookings(v.bookings),
    ownerLive: v.ownerLive === true,
    // The autopilot never survives a reload: it stops on any refresh.
    demo: { autopilot: false, reduceMotion: demo.reduceMotion === true },
    host: sanitizeHost(v.host),
    vendor: sanitizeVendor(v.vendor),
    explore: sanitizeExplore(v.explore),
  }
}

const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null)

function sanitizeExplore(v: unknown): ExploreState {
  if (!isObj(v)) return INITIAL_EXPLORE
  const cam = isObj(v.camera) ? v.camera : null
  const lng = cam ? num(cam.lng, -180, 180) : null
  const lat = cam ? num(cam.lat, -85, 85) : null
  const zoom = cam ? num(cam.zoom, 0, 22) : null
  const f = isObj(v.filters) ? v.filters : {}
  const ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((id): id is string => typeof id === 'string' && Boolean(getSpace(id))))] : [])
  return {
    view: v.view === 'map' ? 'map' : 'list',
    camera: lng !== null && lat !== null && zoom !== null ? { lng, lat, zoom } : null,
    selectedId: typeof v.selectedId === 'string' && getSpace(v.selectedId) ? v.selectedId : null,
    detent: oneOf(['peek', 'half', 'full'] as const, v.detent) ?? 'peek',
    searchAsMove: v.searchAsMove !== false,
    filters: {
      category: oneOf(EXPLORE_CATEGORY_IDS, f.category),
      event: oneOf(EVENT_TYPES, f.event),
      guests: num(f.guests, 1, 10000),
      maxPrice: num(f.maxPrice, 1, 100000),
      setting: oneOf(['any', 'indoor', 'outdoor'] as const, f.setting) ?? 'any',
      freeToday: f.freeToday === true,
      goodFits: f.goodFits === true,
    },
    viewedIds: ids(v.viewedIds),
    legendSeen: v.legendSeen === true,
  }
}
