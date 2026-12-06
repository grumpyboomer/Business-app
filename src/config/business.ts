/**
 * Business rules from the handoff (docs/handoff/masa7a/README.md; earlier rules from docs/handoff/archive/HANDOFF.md).
 *
 * Every value marked TEST is a placeholder until the team's Financial Brief sets it.
 * Change it HERE only; never hard-code these numbers in components.
 */

export const CURRENCY = 'SAR' as const

/** Locked by Financial Brief: booking commission taken from the owner's payout. */
export const COMMISSION_RATE = 0.1

/** Locked by Financial Brief: service fee Masa7a charges the renter on the venue subtotal. */
export const RENTER_SERVICE_FEE_RATE = 0.05

/** Financial Brief p. 1 sets setup packages at supplier cost + 20%; the app uses the same 20% for every add-on (decision, 5 Dec). */
export const ADDON_MARGIN = 0.2

/** Masa7a is not VAT-registered until about month 3 of Year 3 (Financial Brief p. 2); no VAT is charged. */
export const VAT_REGISTERED = false

/** Saudi VAT (15%) on Masa7a's service fee, kept for later: used only when VAT_REGISTERED is true. */
export const VAT_RATE = 0.15

export type RenterTrack = 'personal' | 'professional'

/** Refundable security deposit hold (a hold, not a charge; released after clean check-out). */
export const DEPOSIT_HOLD: Record<RenterTrack, number> = {
  personal: 500,
  professional: 2000,
}

export const DEPOSIT_RELEASE_DAYS = 3
export const PERSONAL_MAX_GUESTS = 150
export const PERSONAL_MIN_LEAD_HOURS = 24

/** No owner fee: listing and photos are free (Financial Brief p. 1; only 20% of owners would pay any upfront fee). */
export const OWNER_ACTIVATION_FEE = 0

/** Launch offer (Financial Brief p. 2): the first booking of each of our first N spaces is commission-free. Payout maths is unchanged. */
export const LAUNCH_OFFER_SPACES = 10
export const LAUNCH_OFFER_TEXT = `The first booking of each of our first ${LAUNCH_OFFER_SPACES} spaces is commission-free.`

/** TEST value: hours an hourly add-on (e.g. security) is charged for on each full-day booking. */
export const ADDON_HOURS_PER_DAY = 10

/** Booking unit is decided: by the hour or by the day. */
export type BookingUnit = 'hour' | 'day'

/**
 * TEST value: largest guest count we call a "small" event when showing likely permit timing
 * (Deliverable 2: small indoor events ~2–3 weeks, larger events 4–6+ weeks). Team to confirm.
 */
export const SMALL_EVENT_MAX_GUESTS = 100

// --- Owner price suggestions (lib/priceSuggestion.ts). All TEST values until the team sets them.

/** Months (1–12) when events bunch up: the cooler season, October to April. */
export const BUSY_MONTHS = [10, 11, 12, 1, 2, 3, 4]
/** TEST value: suggested price multiplier in the busy and the quiet (summer) season. */
export const SEASON_FACTOR = { busy: 1.1, quiet: 0.85 } as const
/** TEST value: extra suggested for Thursday to Saturday evenings, when demand peaks. */
export const PEAK_UPLIFT = 0.15
/** TEST value: a suggested day rate is about this many hours at the hourly rate. */
export const DAY_RATE_HOURS = 7
/** TEST value: never suggest less than this per hour. */
export const MIN_SUGGESTED_HOURLY = 100
/**
 * Minimum rental for every space: 5 hours, which includes the renter's own set-up and
 * pack-down time (Baraa, 4 Dec 2026; the details are to be discussed later).
 */
export const MIN_RENTAL_HOURS = 5
/** Minimum booking length for a newly listed space: the same platform minimum. */
export const OWNER_MIN_HOURS = MIN_RENTAL_HOURS

// --- Legal rules (docs/handoff/masa7a/05_Research/masa7a-legal-check.html). Research, not legal advice.

/** Platform licence shown in the footer. PLACEHOLDER until REGA issues the FAL e-platform licence. */
export const REGA_FAL_LICENCE = '1100 0000 00 (placeholder)'

/** Working days a GEA permit for a public event usually takes (legal check: about 30 working days). */
export const GEA_PERMIT_WORKING_DAYS = 30

/** Saudi weekend (0 = Sunday … 6 = Saturday): Friday and Saturday. */
export const WEEKEND_DAYS = [5, 6]

/** TEST values: cancellation and refund terms shown on every booking (journeys demo, clause "Cancellation"). */
export const CANCELLATION_TERMS = [
  'Full refund up to 7 days before',
  '50% back up to 48 hours before',
  'After that, no refund of the space fee',
] as const

/** Bookings this many guests or larger get a named event coordinator (BMC: "Event coordinator for larger bookings"). */
export const COORDINATOR_GUEST_THRESHOLD = 80

export const CITIES = ['Al Khobar', 'Dammam', 'Dhahran'] as const
export type City = (typeof CITIES)[number]

export const SPACE_TYPES = ['warehouse', 'shop', 'rooftop', 'cafe', 'farm', 'heritage', 'office', 'beach-house', 'studio'] as const
export type SpaceType = (typeof SPACE_TYPES)[number]

export const SPACE_TYPE_LABEL: Record<SpaceType, string> = {
  warehouse: 'Warehouse',
  shop: 'Empty shop',
  rooftop: 'Rooftop',
  cafe: 'Café',
  farm: 'Farm / istiraha',
  heritage: 'Heritage house',
  office: 'Office (vacant floor)',
  'beach-house': 'Beach house',
  studio: 'Studio',
}

/**
 * Every event type the data knows. The handoff's launch list (EVENT_GROUPS below) is what the
 * UI offers; older types stay here because sample spaces and their AI previews still use them.
 */
export const EVENT_TYPES = [
  // Handoff launch list (Event Playbook, "start with")
  'business-meeting',
  'workshop',
  'hackathon',
  'conference',
  'company-gathering',
  'pop-up',
  'product-launch',
  'birthday-party',
  'new-baby',
  'friends-gathering',
  'family-gathering',
  'eid-gathering',
  'engagement',
  'cafe-quiet-hours',
  // Occasions added with the occasion-aware Plan sheet (config/occasions.ts, 4 Dec 2026)
  'team-movie-night',
  'year-end-celebration',
  'team-day',
  'photo-shoot',
  'video-shoot',
  'podcast',
  // Coming later (shown greyed out)
  'wedding',
  'pool-party',
  'football',
  // Older types, kept for sample data and previews; not offered as choices
  'shoot',
  'exhibition',
  'brand-activation',
  'corporate-offsite',
  'team-retreat',
  'private-gathering',
  'graduation',
  'sunset-dinner',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  'business-meeting': 'Meeting',
  workshop: 'Workshop',
  hackathon: 'Hackathon',
  conference: 'Conference',
  'company-gathering': 'Company gathering',
  'pop-up': 'Brand pop-up',
  'product-launch': 'Product launch',
  'birthday-party': 'Birthday party',
  'new-baby': 'New-baby reception',
  'friends-gathering': "Friends' get-together",
  'family-gathering': 'Family gathering',
  'eid-gathering': 'Eid or Ramadan gathering',
  engagement: 'Engagement or milka',
  'cafe-quiet-hours': 'Café quiet hours',
  'team-movie-night': 'Team movie night',
  'year-end-celebration': 'Year-end celebration',
  'team-day': 'Team day',
  'photo-shoot': 'Photo shoot',
  'video-shoot': 'Video shoot',
  podcast: 'Podcast recording',
  wedding: 'Full wedding',
  'pool-party': 'Pool day',
  football: 'Football and sports',
  shoot: 'Photo / video shoot',
  exhibition: 'Exhibition',
  'brand-activation': 'Brand activation',
  'corporate-offsite': 'Corporate offsite',
  'team-retreat': 'Team retreat',
  'private-gathering': 'Private gathering',
  graduation: 'Graduation',
  'sunset-dinner': 'Sunset dinner',
}

/**
 * The event choices the prototype offers (handoff README, "Event categories and launch focus").
 * Groups are the three worlds of config/occasions.ts (Events, Personal, Production; 4 Dec 2026, Events renamed from Business 6 Dec). "Coming later" types are shown greyed out, not bookable.
 */
export const EVENT_GROUPS: { label: string; events: EventType[] }[] = [
  {
    label: 'Events',
    events: ['business-meeting', 'workshop', 'hackathon', 'conference', 'company-gathering', 'team-movie-night', 'team-day', 'year-end-celebration', 'pop-up', 'product-launch', 'cafe-quiet-hours'],
  },
  { label: 'Personal', events: ['birthday-party', 'new-baby', 'friends-gathering', 'family-gathering', 'eid-gathering', 'engagement'] },
  { label: 'Production', events: ['photo-shoot', 'video-shoot', 'podcast'] },
]
export const COMING_LATER_EVENTS: EventType[] = ['wedding', 'pool-party', 'football']
/** Every event a renter or owner can pick now, in display order. */
export const EVENT_CHOICES: EventType[] = EVENT_GROUPS.flatMap((g) => g.events)

/** Coordinator shown on confirmation. Fictional sample contact; the number is a placeholder. */
export const SAMPLE_COORDINATOR = {
  name: 'Masa7a events team',
  whatsapp: '+966 5X XXX XXXX',
  hours: 'Sun–Thu, 9:00–21:00',
}
