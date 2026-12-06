import { CITIES, MIN_RENTAL_HOURS, type SpaceType } from '../config/business'
import type { CatalogueItem, SpaceRuleEdit, SpaceVendorRules, VendorAccessRules } from './vendorTypes'

/**
 * Each sample space's vendor rules and facilities (4 Dec 2026, research seed file §6). The owner
 * changes policy, approval and the access window on Spaces › space › Vendors and access; those
 * edits live in the journey (vendor.ruleEdits) and are applied with `effectiveRules`.
 */

/**
 * Minimum booking length (IDEAS feature 3, approved by Baraa 5 Dec 2026): small rooms (studios and
 * cafés for up to 45 guests) book from 2 hours, because a 1-hour meeting costing 5 hours looks
 * wrong. Event spaces (warehouses, rooftops, villas, istirahas…) keep the 5-hour minimum, which
 * includes the renter's set-up time. Book enforces `space.minHours` (pricing.validateBooking).
 */
export const SMALL_ROOM_MIN_HOURS = 2
export const SMALL_ROOM_TYPES: readonly SpaceType[] = ['studio', 'cafe']
export const SMALL_ROOM_MAX_GUESTS = 45
export const isSmallRoom = (s: { type: SpaceType; capacity: number }) => SMALL_ROOM_TYPES.includes(s.type) && s.capacity <= SMALL_ROOM_MAX_GUESTS
export const minHoursFor = (s: { type: SpaceType; capacity: number }) => (isSmallRoom(s) ? SMALL_ROOM_MIN_HOURS : MIN_RENTAL_HOURS)

/** Vendor id used for a space owner's own extras (hostItems). */
export const HOST_ITEMS_VENDOR = 'host'

const access = (a: Partial<VendorAccessRules> & Pick<VendorAccessRules, 'entranceNotes'>): VendorAccessRules => ({
  earliestArrivalMin: 60,
  latestDepartureMin: 60,
  loadingBay: false,
  liftForGear: false,
  vanParking: 1,
  signage: 'removable-tape-ok',
  powerNotes: 'Normal power points on every wall.',
  ...a,
})

const cafeItems: CatalogueItem[] = [
  {
    id: 'cafe-barista', vendorId: HOST_ITEMS_VENDOR, vendorType: 'coffee', tags: ['hospitality'], name: 'Coffee from the café bar',
    description: 'Made by the café’s own barista', unit: 'person', vendorCost: 16, leadTimeDays: 0, setupMinutes: 0, packDownMinutes: 0, cities: [...CITIES], active: true, maxQty: 60,
  },
  {
    id: 'cafe-pastries', vendorId: HOST_ITEMS_VENDOR, vendorType: 'catering', tags: ['hospitality', 'meal', 'snacks'], name: 'Pastry platter',
    description: 'Baked in the café that morning', unit: 'item', vendorCost: 120, leadTimeDays: 1, setupMinutes: 0, packDownMinutes: 0, cities: [...CITIES], active: true, maxQty: 6,
  },
]

const sawtItems: CatalogueItem[] = [
  {
    id: 'sawt-engineer', vendorId: HOST_ITEMS_VENDOR, vendorType: 'av', tags: ['crew'], name: 'Sound engineer',
    description: 'The studio’s own engineer runs the desk and the booth', unit: 'hour', vendorCost: 120, leadTimeDays: 1, setupMinutes: 0, packDownMinutes: 0, cities: [...CITIES], active: true, maxQty: 12,
  },
  {
    id: 'sawt-mix-master', vendorId: HOST_ITEMS_VENDOR, vendorType: 'av', tags: ['crew'], name: 'Mixing and mastering, one song',
    description: 'Delivered within 5 days of the session', unit: 'item', vendorCost: 600, leadTimeDays: 0, setupMinutes: 0, packDownMinutes: 0, cities: [...CITIES], active: true, maxQty: 5,
  },
]

export const SPACE_RULES: Record<string, SpaceVendorRules> = {
  'rakah-warehouse': {
    blocked: [],
    alsoAllowed: ['team-movie-night', 'year-end-celebration', 'team-day', 'conference', 'video-shoot', 'podcast'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 120, latestDepartureMin: 60, entranceNotes: 'Use the yard roller door; ring the guard at gate 2.', loadingBay: true, vanParking: 4, signage: 'fixings-ok', powerNotes: 'Three-phase power by door 2.' }),
    facilities: { threePhase: true, wallFixing: true, vanAccess: true, water: true, kitchen: false },
  },
  'aqrabiyah-shopfront': {
    blocked: ['team-movie-night'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 0, latestDepartureMin: 0, entranceNotes: 'Street-front door; no van parking, load within 15 minutes.', vanParking: 0, signage: 'removable-tape-ok' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: false },
  },
  'corniche-rooftop': {
    blocked: [],
    alsoAllowed: ['year-end-celebration', 'team-movie-night', 'birthday-party', 'engagement'],
    vendorPolicy: 'approved-list-only',
    approvedVendorIds: ['dana-print', 'qahwa-cart', 'sufra-kitchen', 'nawar-flowers', 'sada-av', 'lamha-media', 'majlis-hire', 'naqa-clean', 'farha-fun'],
    vendorApproval: 'owner-approves-each',
    access: access({
      earliestArrivalMin: 60,
      latestDepartureMin: 30,
      entranceNotes: 'Service lift from basement B1; ask the concierge for the rooftop key.',
      liftForGear: true,
      vanParking: 1,
      quietHours: 'Quiet building after 23:00',
      signage: 'freestanding-only',
      powerNotes: 'Power points along the parapet; no three-phase.',
    }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: false },
  },
  'dammam-industrial-loft': {
    blocked: [],
    alsoAllowed: ['year-end-celebration', 'team-day', 'product-launch', 'video-shoot'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 180, latestDepartureMin: 90, entranceNotes: 'Truck gate on the north side.', loadingBay: true, liftForGear: false, vanParking: 6, signage: 'fixings-ok', powerNotes: 'Three-phase sockets on every column.' }),
    facilities: { threePhase: true, wallFixing: true, vanAccess: true, water: true, kitchen: true },
  },
  'old-dammam-heritage': {
    blocked: ['team-movie-night', 'hackathon'],
    vendorPolicy: 'approved-list-only',
    approvedVendorIds: ['qahwa-cart', 'sufra-kitchen', 'nawar-flowers', 'lamha-media', 'majlis-hire', 'naqa-clean', 'farha-fun'],
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 60, latestDepartureMin: 30, entranceNotes: 'Side door on the lane; carry gear through the courtyard.', vanParking: 0, signage: 'freestanding-only', powerNotes: 'Few sockets; bring extension leads.' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: false },
  },
  'shati-shopfront': {
    blocked: [],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 60, latestDepartureMin: 30, entranceNotes: 'Back door from the parking lot.', vanParking: 2 }),
    facilities: { threePhase: false, wallFixing: true, vanAccess: true, water: true, kitchen: true },
  },
  'dhahran-palm-istiraha': {
    blocked: [],
    alsoAllowed: ['team-day', 'year-end-celebration', 'team-movie-night'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 120, latestDepartureMin: 60, entranceNotes: 'Main gate; vans park by the tent.', loadingBay: true, vanParking: 8, signage: 'fixings-ok', powerNotes: 'Generator hook-up by the tent.' }),
    facilities: { threePhase: true, wallFixing: true, vanAccess: true, water: true, kitchen: true },
  },
  'dhahran-rooftop-studio': {
    blocked: [],
    alsoAllowed: ['photo-shoot', 'video-shoot', 'podcast'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 30, latestDepartureMin: 30, entranceNotes: 'Lift to the top floor; sign in at reception.', liftForGear: true, vanParking: 1, signage: 'removable-tape-ok' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: false },
  },
  'khobar-office-floor': {
    blocked: ['team-movie-night'],
    alsoAllowed: ['year-end-celebration', 'team-day'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'auto-for-verified',
    access: access({ earliestArrivalMin: 60, latestDepartureMin: 30, entranceNotes: 'Goods lift from the basement; badge at security.', liftForGear: true, vanParking: 2, signage: 'removable-tape-ok' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: true, water: true, kitchen: true },
  },
  'khobar-quiet-cafe': {
    blocked: ['team-movie-night'],
    hostItems: cafeItems,
    vendorPolicy: 'no-outside-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 0, latestDepartureMin: 0, entranceNotes: 'Café front door.', vanParking: 0 }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: true },
  },
  'beach-villa': {
    blocked: [],
    alsoAllowed: ['photo-shoot', 'video-shoot'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 90, latestDepartureMin: 60, entranceNotes: 'Garage gate on the beach road.', vanParking: 3, signage: 'freestanding-only' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: true, water: true, kitchen: true },
  },
  'daylight-styling-studio': {
    blocked: ['team-movie-night', 'football', 'pool-party', 'wedding'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 30, latestDepartureMin: 30, entranceNotes: 'The glass front door on the forecourt.', vanParking: 1, signage: 'freestanding-only' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: true, water: true, kitchen: false },
  },
  'sawt-production-studio': {
    blocked: ['team-movie-night', 'hackathon', 'birthday-party', 'engagement'],
    hostItems: sawtItems,
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 30, latestDepartureMin: 30, entranceNotes: 'The glass door at the front of the unit; ring the bell.', vanParking: 1, signage: 'freestanding-only', powerNotes: 'Normal power points in every room; no three-phase. Nothing fixed to the foam walls.' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: false, water: true, kitchen: true },
  },
  'shamal-shoot-studio': {
    blocked: ['team-movie-night', 'football', 'pool-party', 'wedding'],
    alsoAllowed: ['product-launch', 'brand-activation'],
    vendorPolicy: 'masa7a-vendors',
    vendorApproval: 'owner-approves-each',
    access: access({ earliestArrivalMin: 30, latestDepartureMin: 30, entranceNotes: 'Load in through the front glass door; 1 van can park in front.', vanParking: 1, signage: 'freestanding-only' }),
    facilities: { threePhase: false, wallFixing: false, vanAccess: true, water: true, kitchen: false },
  },
}

const FALLBACK: SpaceVendorRules = {
  blocked: [],
  vendorPolicy: 'masa7a-vendors',
  vendorApproval: 'owner-approves-each',
  access: access({ entranceNotes: 'Ask the host on the day.' }),
  facilities: { threePhase: false, wallFixing: false, vanAccess: true, water: true, kitchen: false },
}

/** A space's rules with the owner's edits applied. */
export function effectiveRules(spaceId: string, edit?: SpaceRuleEdit): SpaceVendorRules {
  const base = SPACE_RULES[spaceId] ?? FALLBACK
  if (!edit) return base
  return {
    ...base,
    vendorPolicy: edit.vendorPolicy ?? base.vendorPolicy,
    vendorApproval: edit.vendorApproval ?? base.vendorApproval,
    access: {
      ...base.access,
      earliestArrivalMin: edit.earliestArrivalMin ?? base.access.earliestArrivalMin,
      latestDepartureMin: edit.latestDepartureMin ?? base.access.latestDepartureMin,
    },
  }
}

export const POLICY_LABEL: Record<SpaceVendorRules['vendorPolicy'], string> = {
  'masa7a-vendors': 'Any Masa7a vendor',
  'approved-list-only': 'Only vendors I approve',
  'no-outside-vendors': 'No outside vendors',
}

export const APPROVAL_LABEL: Record<SpaceVendorRules['vendorApproval'], string> = {
  'auto-for-verified': 'Verified vendors are approved automatically',
  'owner-approves-each': 'I approve each visit',
}
