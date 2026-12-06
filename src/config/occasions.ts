import type { EventType } from './business'
import type { AddOnTag, VendorType } from '../data/vendorTypes'

/**
 * Occasions shape the Plan sheet (4 Dec 2026, research folder 04-feature-spec.md and
 * 08-seed-occasions-and-vendors.md). World → category → occasion. Each occasion decides the
 * extra questions, the "pick N" choice groups, which catalogue items are offered and the checks
 * shown before paying. English only for the expo.
 *
 * Three worlds (Events, Personal, Production; the Events world's id is 'business'), no stays. Café quiet hours sit in Events ›
 * Learning. Every occasion id is also an EventType (config/business.ts).
 */

export type WorldId = 'business' | 'personal' | 'production'
export type CategoryId = 'team' | 'learning' | 'brand' | 'celebration' | 'gathering' | 'shoot'

export const WORLDS: { id: WorldId; label: string; categories: CategoryId[] }[] = [
  // Shown as "Events" since 6 Dec (Baraa); the id stays 'business' so data and tests keep working.
  { id: 'business', label: 'Events', categories: ['team', 'learning', 'brand'] },
  { id: 'personal', label: 'Personal', categories: ['celebration', 'gathering'] },
  { id: 'production', label: 'Production', categories: ['shoot'] },
]

export const CATEGORY_LABEL: Record<CategoryId, string> = {
  team: 'Team',
  learning: 'Learning',
  brand: 'Brand',
  celebration: 'Celebration',
  gathering: 'Gathering',
  shoot: 'Shoot',
}

export const OCCASION_IDS = [
  'team-movie-night',
  'team-day',
  'year-end-celebration',
  'company-gathering',
  'business-meeting',
  'workshop',
  'hackathon',
  'conference',
  'cafe-quiet-hours',
  'pop-up',
  'product-launch',
  'brand-activation',
  'birthday-party',
  'engagement',
  'new-baby',
  'graduation',
  'family-gathering',
  'friends-gathering',
  'eid-gathering',
  'photo-shoot',
  'video-shoot',
  'podcast',
] as const satisfies readonly EventType[]
export type OccasionId = (typeof OCCASION_IDS)[number]

// --- Questions -------------------------------------------------------------------------

export type QuestionId =
  | 'company-name-on-signs'
  | 'brand-files'
  | 'crew-size'
  | 'shoot-type'
  | 'pieces-count'
  | 'separate-areas'
  | 'kids-count'
  | 'dietary'
  | 'stage-or-screen'
  | 'teams-count'

export interface QuestionDef {
  id: QuestionId
  label: string
  kind: 'single' | 'number' | 'text' | 'switch' | 'file'
  options?: { id: string; label: string }[]
  /** One plain sentence under the field. */
  help?: string
  placeholder?: string
  required: boolean
  min?: number
  max?: number
  /** A number answer that sets the booking length, e.g. pieces → hours. */
  setsHours?: { upTo: number; hours: number }[]
}

export const QUESTIONS: Record<QuestionId, QuestionDef> = {
  'company-name-on-signs': {
    id: 'company-name-on-signs',
    label: 'Name on the signs',
    kind: 'text',
    placeholder: 'Your company or team name',
    help: 'Printed on signage and materials exactly as you type it.',
    required: false,
  },
  'brand-files': {
    id: 'brand-files',
    label: 'Your logo',
    kind: 'file',
    help: 'Stays on this phone in the preview. The printer gets it with the order.',
    required: false,
  },
  'crew-size': {
    id: 'crew-size',
    label: 'Crew size',
    kind: 'single',
    options: [
      { id: '1-3', label: '1–3' },
      { id: '4-8', label: '4–8' },
      { id: '9-15', label: '9–15' },
    ],
    help: 'People behind the camera.',
    required: true,
  },
  'shoot-type': {
    id: 'shoot-type',
    label: 'Shoot type',
    kind: 'single',
    options: [
      { id: 'photo', label: 'Photo' },
      { id: 'video', label: 'Video' },
      { id: 'podcast', label: 'Podcast' },
      { id: 'content', label: 'Social content' },
    ],
    required: true,
  },
  'pieces-count': {
    id: 'pieces-count',
    label: 'Pieces to shoot',
    kind: 'number',
    min: 1,
    max: 80,
    help: 'Sets the length: up to 15 pieces in 5 hours, 30 in 6, 50 in 8.',
    required: false,
    setsHours: [
      { upTo: 15, hours: 5 },
      { upTo: 30, hours: 6 },
      { upTo: 50, hours: 8 },
      { upTo: 80, hours: 10 },
    ],
  },
  'separate-areas': {
    id: 'separate-areas',
    label: "Separate men's and women's areas",
    kind: 'switch',
    help: 'The host sets up both sides before you arrive.',
    required: false,
  },
  'kids-count': {
    id: 'kids-count',
    label: 'Number of children',
    kind: 'number',
    min: 0,
    max: 100,
    required: false,
  },
  dietary: {
    id: 'dietary',
    label: 'Allergies or diets',
    kind: 'text',
    placeholder: 'For example: nuts, vegetarian',
    help: 'Optional. The caterer reads it with your order.',
    required: false,
  },
  'stage-or-screen': {
    id: 'stage-or-screen',
    label: 'Stage and screen',
    kind: 'single',
    options: [
      { id: 'stage', label: 'Stage' },
      { id: 'screen', label: 'Screen' },
      { id: 'both', label: 'Both' },
      { id: 'none', label: 'Neither' },
    ],
    required: false,
  },
  'teams-count': {
    id: 'teams-count',
    label: 'Number of teams',
    kind: 'number',
    min: 1,
    max: 40,
    help: 'We plan one table and a power strip for each team.',
    required: false,
  },
}

// --- "Pick N of M" choice groups -------------------------------------------------------

export type ChoiceGroupId = 'film' | 'event-identity' | 'team-experience' | 'interactive-corner' | 'hospitality-style' | 'photo-backdrop' | 'shoot-backdrop'

export interface ChoiceOption {
  id: string
  label: string
  /** Short line under the label. */
  detail?: string
  vendorType?: VendorType
  /** The vendor that delivers this pick. */
  vendorId?: string
}

export interface ChoiceGroupDef {
  id: ChoiceGroupId
  label: string
  /** One line under the title. */
  blurb: string
  /** Picks included in `includedPrice`. 0 = every pick is an extra. */
  pickMin: number
  pickMax: number
  /** Vendor cost (SAR, before margin) of the included picks, per booking or per person. */
  includedPrice: number
  includedUnit: 'booking' | 'person'
  /** Vendor cost of each pick above pickMin (before margin). */
  extraPickPrice: number
  options: ChoiceOption[]
}

export const CHOICE_GROUPS: Record<ChoiceGroupId, ChoiceGroupDef> = {
  film: {
    id: 'film',
    label: 'Which film?',
    blurb: 'Screened with the licence included. Titles only, the list changes each month.',
    pickMin: 1,
    pickMax: 1,
    includedPrice: 0,
    includedUnit: 'booking',
    extraPickPrice: 0,
    options: [
      { id: 'harbour-lights', label: 'Harbour Lights', detail: 'Drama · 1 h 52' },
      { id: 'the-long-majlis', label: 'The Long Majlis', detail: 'Comedy · 1 h 38' },
      { id: 'sandline', label: 'Sandline', detail: 'Adventure · 2 h 04' },
      { id: 'night-market', label: 'Night Market', detail: 'Family · 1 h 41' },
      { id: 'paper-kites', label: 'Paper Kites', detail: 'Animation · 1 h 30' },
      { id: 'the-quiet-coast', label: 'The Quiet Coast', detail: 'Mystery · 1 h 55' },
      { id: 'second-gear', label: 'Second Gear', detail: 'Sports · 1 h 47' },
      { id: 'falcon-season', label: 'Falcon Season', detail: 'Documentary · 1 h 24' },
    ],
  },
  'event-identity': {
    id: 'event-identity',
    label: 'Event identity',
    blurb: 'Your name at the door and on the tables, made by local printers.',
    pickMin: 2,
    pickMax: 4,
    includedPrice: 1200,
    includedUnit: 'booking',
    extraPickPrice: 750,
    options: [
      { id: 'welcome-signage', label: 'Welcome signage', detail: 'Freestanding, at the entrance', vendorType: 'signage', vendorId: 'dana-print' },
      { id: 'printed-materials', label: 'Printed materials', detail: 'Name cards and table menus', vendorType: 'printing', vendorId: 'dana-print' },
      { id: 'digital-assets', label: 'Digital assets', detail: 'Screen slides and invitations', vendorType: 'printing', vendorId: 'dana-print' },
      { id: 'entrance-gate', label: 'Entrance gate', detail: 'Branded arch', vendorType: 'branding', vendorId: 'marsa-brand' },
      { id: 'feather-flags', label: 'Feather flags', detail: 'A pair, outside', vendorType: 'branding', vendorId: 'marsa-brand' },
      { id: 'display-cubes', label: 'Display cubes', detail: 'Set of 3 with your logo', vendorType: 'branding', vendorId: 'marsa-brand' },
    ],
  },
  'team-experience': {
    id: 'team-experience',
    label: 'Team experience',
    blurb: 'A hosted activity for the whole team.',
    pickMin: 1,
    pickMax: 2,
    includedPrice: 1500,
    includedUnit: 'booking',
    extraPickPrice: 1500,
    options: [
      { id: 'coffee-roasting', label: 'Coffee roasting class', vendorType: 'coffee', vendorId: 'qahwa-cart' },
      { id: 'calligraphy', label: 'Calligraphy workshop', vendorType: 'entertainment', vendorId: 'farha-fun' },
      { id: 'escape-box', label: 'Escape room in a box', vendorType: 'entertainment', vendorId: 'farha-fun' },
      { id: 'quiz-show', label: 'Quiz show', vendorType: 'entertainment', vendorId: 'farha-fun' },
      { id: 'desert-games', label: 'Desert games corner', vendorType: 'entertainment', vendorId: 'layali-decor' },
    ],
  },
  'interactive-corner': {
    id: 'interactive-corner',
    label: 'Interactive corner',
    blurb: 'Something guests can try between sessions.',
    pickMin: 1,
    pickMax: 2,
    includedPrice: 1200,
    includedUnit: 'booking',
    extraPickPrice: 1200,
    options: [
      { id: 'calligrapher', label: 'Calligrapher', vendorType: 'entertainment', vendorId: 'farha-fun' },
      { id: 'photobooth', label: 'Photobooth', vendorType: 'photo-video', vendorId: 'lamha-media' },
      { id: 'henna', label: 'Henna', vendorType: 'entertainment', vendorId: 'farha-fun' },
      { id: 'coffee-artisan', label: 'Coffee artisan', vendorType: 'coffee', vendorId: 'qahwa-cart' },
      { id: 'caricature', label: 'Caricature', vendorType: 'entertainment', vendorId: 'farha-fun' },
    ],
  },
  'hospitality-style': {
    id: 'hospitality-style',
    label: 'Hospitality style',
    blurb: 'How guests are welcomed. Priced per person.',
    pickMin: 1,
    pickMax: 1,
    includedPrice: 15,
    includedUnit: 'person',
    extraPickPrice: 0,
    options: [
      { id: 'saudi-coffee', label: 'Saudi coffee and dates', vendorType: 'coffee', vendorId: 'qahwa-cart' },
      { id: 'coffee-cart', label: 'Coffee cart with barista', vendorType: 'coffee', vendorId: 'qahwa-cart' },
      { id: 'tea-sweets', label: 'Tea and sweets', vendorType: 'coffee', vendorId: 'qahwa-cart' },
    ],
  },
  'photo-backdrop': {
    id: 'photo-backdrop',
    label: 'Photo backdrop',
    blurb: 'One wall made for photos.',
    pickMin: 1,
    pickMax: 1,
    includedPrice: 900,
    includedUnit: 'booking',
    extraPickPrice: 0,
    options: [
      { id: 'flower-wall', label: 'Flower wall', vendorType: 'flowers', vendorId: 'nawar-flowers' },
      { id: 'neon-sign', label: 'Neon sign', vendorType: 'decor', vendorId: 'layali-decor' },
      { id: 'plain-paper', label: 'Plain colour paper', vendorType: 'decor', vendorId: 'layali-decor' },
      { id: 'arch-drapes', label: 'Arch with drapes', vendorType: 'decor', vendorId: 'nawar-flowers' },
    ],
  },
  'shoot-backdrop': {
    id: 'shoot-backdrop',
    label: 'Backdrops',
    blurb: 'Optional. Each one is set up before you arrive.',
    pickMin: 0,
    pickMax: 2,
    includedPrice: 0,
    includedUnit: 'booking',
    extraPickPrice: 600,
    options: [
      { id: 'flower-wall', label: 'Flower wall', vendorType: 'flowers', vendorId: 'nawar-flowers' },
      { id: 'neon-sign', label: 'Neon sign', vendorType: 'decor', vendorId: 'layali-decor' },
      { id: 'plain-paper', label: 'Plain colour paper', vendorType: 'decor', vendorId: 'layali-decor' },
      { id: 'arch-drapes', label: 'Arch with drapes', vendorType: 'decor', vendorId: 'nawar-flowers' },
    ],
  },
}

// --- Checks before paying --------------------------------------------------------------

export type CheckId =
  | 'gea-permit-if-public'
  | 'sound-curfew'
  | 'separate-areas'
  | 'prayer-space'
  | 'power-for-av'
  | 'load-in-access'
  | 'filming-permit'
  | 'food-allowed'
  | 'guest-cap'

// --- Occasions -------------------------------------------------------------------------

export interface OccasionDef {
  id: OccasionId
  world: WorldId
  category: CategoryId
  label: string
  /** "For your …" wording, e.g. "movie night". */
  short: string
  blurb: string
  /** Hours the Plan sheet starts on (never below the space's minimum). */
  defaultHours: number
  guestRange: [number, number]
  questions: QuestionId[]
  choiceGroups: ChoiceGroupId[]
  /** Catalogue items with one of these tags are offered. */
  addOnTags: AddOnTag[]
  /** Tags shown first, marked "Suggested". */
  suggestedTags?: AddOnTag[]
  checks: CheckId[]
  /** Older event types that count as this occasion when matching spaces ("best for"). */
  matchAs: EventType[]
  /** Guests are "people on set" (Production). */
  crew?: boolean
}

const occ = (o: Omit<OccasionDef, 'matchAs'> & { matchAs?: EventType[] }): OccasionDef => ({ ...o, matchAs: o.matchAs ?? [o.id] })

export const OCCASIONS: Record<OccasionId, OccasionDef> = {
  'team-movie-night': occ({
    id: 'team-movie-night', world: 'business', category: 'team', label: 'Team movie night', short: 'movie night',
    blurb: 'A screen, a film and cinema snacks for the team.', defaultHours: 5, guestRange: [10, 60],
    questions: [], choiceGroups: ['film'], addOnTags: ['snacks', 'av-basic', 'seating', 'care'], suggestedTags: ['snacks', 'av-basic'],
    checks: ['sound-curfew', 'power-for-av'], matchAs: ['company-gathering', 'team-movie-night'],
  }),
  'team-day': occ({
    id: 'team-day', world: 'business', category: 'team', label: 'Team day', short: 'team day',
    blurb: 'A day out together with an activity and good food.', defaultHours: 5, guestRange: [15, 80],
    questions: [], choiceGroups: ['team-experience', 'interactive-corner'], addOnTags: ['hospitality', 'meal', 'capture', 'gifts', 'av-basic'], suggestedTags: ['hospitality'],
    checks: ['prayer-space'], matchAs: ['company-gathering', 'corporate-offsite', 'team-retreat', 'team-day'],
  }),
  'year-end-celebration': occ({
    id: 'year-end-celebration', world: 'business', category: 'team', label: 'Year-end celebration', short: 'year-end celebration',
    blurb: 'Your name at the door, coffee on arrival, dinner and photos.', defaultHours: 5, guestRange: [40, 200],
    questions: ['company-name-on-signs', 'brand-files'], choiceGroups: ['event-identity'],
    addOnTags: ['identity', 'hospitality', 'meal', 'capture', 'gifts', 'entertainment', 'decor', 'care'], suggestedTags: ['identity', 'hospitality'],
    checks: ['guest-cap', 'separate-areas', 'sound-curfew', 'load-in-access'], matchAs: ['company-gathering', 'year-end-celebration'],
  }),
  'company-gathering': occ({
    id: 'company-gathering', world: 'business', category: 'team', label: 'Company gathering', short: 'company gathering',
    blurb: 'The whole company in one place.', defaultHours: 5, guestRange: [30, 150],
    questions: ['company-name-on-signs'], choiceGroups: [], addOnTags: ['identity', 'hospitality', 'meal', 'av-basic', 'capture', 'care'], suggestedTags: ['hospitality'],
    checks: ['guest-cap', 'prayer-space'],
  }),
  'business-meeting': occ({
    id: 'business-meeting', world: 'business', category: 'learning', label: 'Meeting', short: 'meeting',
    blurb: 'A quiet room, a screen and coffee.', defaultHours: 5, guestRange: [4, 30],
    questions: [], choiceGroups: [], addOnTags: ['hospitality', 'av-basic', 'identity'], suggestedTags: ['hospitality'], checks: ['power-for-av'],
  }),
  workshop: occ({
    id: 'workshop', world: 'business', category: 'learning', label: 'Workshop', short: 'workshop',
    blurb: 'Tables, a screen and coffee breaks.', defaultHours: 5, guestRange: [8, 40],
    questions: [], choiceGroups: ['hospitality-style'], addOnTags: ['hospitality', 'av-basic', 'seating', 'identity'], suggestedTags: ['av-basic'], checks: ['power-for-av'],
  }),
  hackathon: occ({
    id: 'hackathon', world: 'business', category: 'learning', label: 'Hackathon', short: 'hackathon',
    blurb: 'Team tables, power everywhere and food that keeps coming.', defaultHours: 8, guestRange: [20, 150],
    questions: ['teams-count'], choiceGroups: [], addOnTags: ['meal', 'hospitality', 'av-basic', 'seating', 'care'], suggestedTags: ['meal'], checks: ['power-for-av'],
  }),
  conference: occ({
    id: 'conference', world: 'business', category: 'learning', label: 'Conference', short: 'conference',
    blurb: 'A stage, a screen and badges at the door.', defaultHours: 8, guestRange: [40, 300],
    questions: ['stage-or-screen', 'company-name-on-signs'], choiceGroups: [], addOnTags: ['identity', 'av-basic', 'av-stage', 'hospitality', 'meal', 'capture', 'care'], suggestedTags: ['av-stage'],
    checks: ['guest-cap', 'power-for-av', 'load-in-access', 'gea-permit-if-public'],
  }),
  'cafe-quiet-hours': occ({
    id: 'cafe-quiet-hours', world: 'business', category: 'learning', label: 'Café quiet hours', short: 'quiet hours',
    blurb: 'A café to yourselves for focused work.', defaultHours: 5, guestRange: [4, 30],
    questions: [], choiceGroups: [], addOnTags: ['hospitality'], checks: [],
  }),
  'pop-up': occ({
    id: 'pop-up', world: 'business', category: 'brand', label: 'Brand pop-up', short: 'pop-up',
    blurb: 'Your brand on the door and the shelves for a day.', defaultHours: 5, guestRange: [10, 80],
    questions: ['company-name-on-signs', 'brand-files'], choiceGroups: [], addOnTags: ['identity', 'decor', 'seating', 'care'], suggestedTags: ['identity'],
    checks: ['gea-permit-if-public', 'food-allowed'],
  }),
  'product-launch': occ({
    id: 'product-launch', world: 'business', category: 'brand', label: 'Product launch', short: 'launch',
    blurb: 'A stage moment, your identity and photos for the press.', defaultHours: 5, guestRange: [30, 150],
    questions: ['company-name-on-signs', 'brand-files', 'stage-or-screen'], choiceGroups: ['event-identity'],
    addOnTags: ['identity', 'av-stage', 'av-basic', 'capture', 'hospitality', 'decor', 'care'], suggestedTags: ['identity', 'av-stage'],
    checks: ['power-for-av', 'load-in-access', 'gea-permit-if-public'],
  }),
  'brand-activation': occ({
    id: 'brand-activation', world: 'business', category: 'brand', label: 'Brand activation', short: 'activation',
    blurb: 'Something people can touch and share.', defaultHours: 5, guestRange: [20, 150],
    questions: ['company-name-on-signs'], choiceGroups: ['interactive-corner'], addOnTags: ['identity', 'decor', 'capture', 'av-basic', 'care'], suggestedTags: ['identity'],
    checks: ['gea-permit-if-public'], matchAs: ['brand-activation', 'exhibition'],
  }),
  'birthday-party': occ({
    id: 'birthday-party', world: 'personal', category: 'celebration', label: 'Birthday party', short: 'birthday',
    blurb: 'Decor, cake time and something for the children.', defaultHours: 5, guestRange: [10, 80],
    questions: ['kids-count', 'dietary'], choiceGroups: [], addOnTags: ['decor', 'kids', 'meal', 'capture', 'entertainment'], suggestedTags: ['decor'], checks: ['sound-curfew'],
  }),
  engagement: occ({
    id: 'engagement', world: 'personal', category: 'celebration', label: 'Engagement or milka', short: 'engagement',
    blurb: 'Flowers, a backdrop for photos and coffee for the families.', defaultHours: 5, guestRange: [30, 150],
    questions: ['separate-areas'], choiceGroups: ['photo-backdrop'], addOnTags: ['decor', 'capture', 'hospitality', 'entertainment'], suggestedTags: ['decor'],
    checks: ['separate-areas', 'sound-curfew'],
  }),
  'new-baby': occ({
    id: 'new-baby', world: 'personal', category: 'celebration', label: 'New-baby reception', short: 'reception',
    blurb: 'Flowers, sweets and a calm corner.', defaultHours: 5, guestRange: [15, 80],
    questions: ['separate-areas', 'dietary'], choiceGroups: [], addOnTags: ['decor', 'hospitality', 'meal', 'capture'], suggestedTags: ['decor'], checks: ['separate-areas'],
  }),
  graduation: occ({
    id: 'graduation', world: 'personal', category: 'celebration', label: 'Graduation', short: 'graduation',
    blurb: 'Photos, flowers and dinner for the family.', defaultHours: 5, guestRange: [20, 120],
    questions: ['dietary'], choiceGroups: ['photo-backdrop'], addOnTags: ['decor', 'capture', 'meal', 'hospitality'], suggestedTags: ['capture'], checks: ['sound-curfew'],
  }),
  'family-gathering': occ({
    id: 'family-gathering', world: 'personal', category: 'gathering', label: 'Family gathering', short: 'family gathering',
    blurb: 'Space for everyone, coffee and dinner.', defaultHours: 5, guestRange: [15, 120],
    questions: ['separate-areas', 'kids-count', 'dietary'], choiceGroups: [], addOnTags: ['hospitality', 'meal', 'seating', 'kids', 'care'], suggestedTags: ['hospitality'],
    checks: ['separate-areas', 'prayer-space'], matchAs: ['family-gathering', 'private-gathering'],
  }),
  'friends-gathering': occ({
    id: 'friends-gathering', world: 'personal', category: 'gathering', label: "Friends' get-together", short: 'get-together',
    blurb: 'Good seats, food and music.', defaultHours: 5, guestRange: [8, 60],
    questions: ['dietary'], choiceGroups: [], addOnTags: ['meal', 'snacks', 'seating', 'av-basic', 'decor'], checks: ['sound-curfew'],
    matchAs: ['friends-gathering', 'private-gathering', 'sunset-dinner'],
  }),
  'eid-gathering': occ({
    id: 'eid-gathering', world: 'personal', category: 'gathering', label: 'Eid or Ramadan gathering', short: 'Eid gathering',
    blurb: 'Coffee, dates and dinner, with separate areas.', defaultHours: 5, guestRange: [20, 150],
    questions: ['separate-areas', 'dietary'], choiceGroups: ['hospitality-style'], addOnTags: ['hospitality', 'meal', 'decor', 'seating', 'care'], suggestedTags: ['hospitality', 'meal'],
    checks: ['separate-areas', 'prayer-space'],
  }),
  'photo-shoot': occ({
    id: 'photo-shoot', world: 'production', category: 'shoot', label: 'Photo shoot', short: 'shoot',
    blurb: 'Light, backdrops and gear by the day.', defaultHours: 5, guestRange: [1, 15],
    questions: ['shoot-type', 'crew-size', 'pieces-count'], choiceGroups: ['shoot-backdrop'], addOnTags: ['gear', 'crew', 'capture', 'care'], suggestedTags: ['gear'],
    checks: ['filming-permit', 'power-for-av'], matchAs: ['shoot', 'photo-shoot'], crew: true,
  }),
  'video-shoot': occ({
    id: 'video-shoot', world: 'production', category: 'shoot', label: 'Video shoot', short: 'shoot',
    blurb: 'Quiet rooms, power and gear by the day.', defaultHours: 5, guestRange: [1, 15],
    questions: ['shoot-type', 'crew-size'], choiceGroups: ['shoot-backdrop'], addOnTags: ['gear', 'crew', 'capture', 'care'], suggestedTags: ['gear'],
    checks: ['filming-permit', 'power-for-av'], matchAs: ['shoot', 'video-shoot'], crew: true,
  }),
  podcast: occ({
    id: 'podcast', world: 'production', category: 'shoot', label: 'Podcast recording', short: 'recording',
    blurb: 'A quiet room, mics and lights.', defaultHours: 5, guestRange: [1, 6],
    questions: ['shoot-type', 'crew-size'], choiceGroups: [], addOnTags: ['gear', 'crew'], suggestedTags: ['gear'], checks: ['power-for-av'],
    matchAs: ['shoot', 'podcast'], crew: true,
  }),
}

export const isOccasion = (v: unknown): v is OccasionId => typeof v === 'string' && (OCCASION_IDS as readonly string[]).includes(v)

/** The occasion an older event type stands for (the brief may hold either). Null when none fits. */
export function occasionForEvent(event: EventType | null | undefined): OccasionId | null {
  if (!event) return null
  if (isOccasion(event)) return event
  const map: Partial<Record<EventType, OccasionId>> = {
    shoot: 'photo-shoot',
    'corporate-offsite': 'team-day',
    'team-retreat': 'team-day',
    'private-gathering': 'friends-gathering',
    'sunset-dinner': 'friends-gathering',
    exhibition: 'brand-activation',
  }
  return map[event] ?? null
}

/** True when a space lists the event (or an event it counts as) among its "best for". */
export function spaceSuitsEvent(bestFor: readonly EventType[], event: EventType): boolean {
  if (bestFor.includes(event)) return true
  const o = occasionForEvent(event)
  return o !== null && OCCASIONS[o].matchAs.some((e) => bestFor.includes(e))
}

export const occasionsInWorld = (world: WorldId): OccasionDef[] => OCCASION_IDS.map((id) => OCCASIONS[id]).filter((o) => o.world === world)
