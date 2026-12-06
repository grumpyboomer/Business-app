import type { City, SpaceType } from '../config/business'

/**
 * Vendors, their catalogue and each space's vendor rules (occasion-aware options + vendor
 * accounts, 4 Dec 2026). Adapted from the research folder's proposed-types.ts. Every vendor,
 * item and price is fictional. English only for the expo (no Arabic labels yet).
 */

export type VendorType =
  | 'printing'
  | 'signage'
  | 'branding'
  | 'decor'
  | 'flowers'
  | 'catering'
  | 'coffee'
  | 'av'
  | 'lighting'
  | 'photo-video'
  | 'furniture'
  | 'cleaning'
  | 'security'
  | 'entertainment'

/** Tags let one item serve many occasions without listing every occasion by hand. */
export type AddOnTag =
  | 'identity' //      signage, printing, branding, display cubes, flags, entrance gate
  | 'hospitality' //   Saudi coffee, dates, tea, water
  | 'meal' //          buffet, boxed lunch, dinner
  | 'snacks' //        popcorn, nachos, cinema combos
  | 'av-basic' //      speaker pair, mics, projector
  | 'av-stage' //      stage, LED screen, lighting rig
  | 'decor' //         balloons, flowers, table styling, lighting
  | 'seating' //       chairs, lounge, majlis set
  | 'kids' //          entertainer, play corner
  | 'capture' //       photographer, videographer, highlights reel
  | 'gear' //          camera, lenses, lights, mics (production)
  | 'crew' //          technician, assistant, make-up (production)
  | 'care' //          cleaning, security
  | 'gifts' //         custom gifts, printed giveaways
  | 'entertainment' // calligrapher, henna, musician

/** How an item is priced. 'hour', 'person', 'item' and 'day' are multiplied by the line's quantity. */
export type PriceUnit = 'booking' | 'hour' | 'person' | 'item' | 'day'

/** What a space must have before an item is offered there. */
export type SpaceNeed = 'power' | 'three-phase' | 'wall-fixing' | 'van-access' | 'water' | 'kitchen'

/** One thing a renter can add to a booking. The five original add-ons are items of 'masa7a-house'. */
export interface CatalogueItem {
  id: string
  vendorId: string
  vendorType: VendorType
  tags: AddOnTag[]
  name: string
  description: string
  unit: PriceUnit
  /** Vendor price in SAR before Masa7a's margin (ADDON_MARGIN). null = priced by the vendor (a request). */
  vendorCost: number | null
  minQty?: number
  maxQty?: number
  /** Days of notice the vendor needs. The item is greyed out when the event is sooner. */
  leadTimeDays: number
  /** Minutes on site before guests arrive and after they leave. */
  setupMinutes: number
  packDownMinutes: number
  needs?: SpaceNeed[]
  onlySpaceTypes?: SpaceType[]
  /** Cities the vendor serves with this item. */
  cities: City[]
  active: boolean
}

export interface Vendor {
  id: string
  /** Always fictional; never a real business. */
  name: string
  types: VendorType[]
  /** Where the vendor is based. */
  baseCity: City
  /** Cities the vendor serves. */
  cities: City[]
  bio: string
  /** Checks Masa7a shows as ticks on the profile (demo values). */
  verified: { commercialRegistration: boolean; vatRegistered: boolean; insurance: boolean; municipalLicence?: boolean }
  /** Sample numbers, always shown as examples. */
  rating: number
  reviewCount: number
  /** Median reply time, "Replies in about 2 h". */
  replyHours: number
  /** 0 = Sunday … 6 = Saturday. */
  workingHours: { days: number[]; from: string; to: string }
  dailyCapacity: number
  /** Demo only, never a real number. */
  payout: { bank: string; ibanLast4: string }
}

export interface VendorAccessRules {
  /** How early vendors may arrive before the renter's start time (minutes). 0 = inside the booked hours only. */
  earliestArrivalMin: number
  /** How long after the end time vendors may stay to pack down (minutes). */
  latestDepartureMin: number
  /** Plain-words directions for vendors. */
  entranceNotes: string
  loadingBay: boolean
  liftForGear: boolean
  vanParking: number
  quietHours?: string
  signage: 'freestanding-only' | 'removable-tape-ok' | 'fixings-ok'
  powerNotes: string
}

export type VendorPolicy = 'masa7a-vendors' | 'approved-list-only' | 'no-outside-vendors'
export type VendorApproval = 'auto-for-verified' | 'owner-approves-each'

/** What the building has, checked against an item's `needs`. Every space has normal power. */
export interface SpaceFacilities {
  threePhase: boolean
  wallFixing: boolean
  vanAccess: boolean
  water: boolean
  kitchen: boolean
}

/** A space's vendor and access rules (data/spaceRules.ts); the owner edits part of them. */
export interface SpaceVendorRules {
  /** Occasions the owner refuses at this space. */
  blocked: string[]
  /** Extra occasions the owner allows beyond the ones that match the space's "best for". */
  alsoAllowed?: string[]
  /** The owner's own extras, shown first. */
  hostItems?: CatalogueItem[]
  vendorPolicy: VendorPolicy
  approvedVendorIds?: string[]
  vendorApproval: VendorApproval
  access: VendorAccessRules
  facilities: SpaceFacilities
}

/** The parts of a space's rules the owner can change on "Vendors and access". */
export interface SpaceRuleEdit {
  vendorPolicy?: VendorPolicy
  vendorApproval?: VendorApproval
  earliestArrivalMin?: number
  latestDepartureMin?: number
}

/** The parts of an item the vendor can change on Catalogue. */
export interface CatalogueEdit {
  active?: boolean
  vendorCost?: number
  leadTimeDays?: number
  setupMinutes?: number
}
