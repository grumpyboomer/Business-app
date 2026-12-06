// Shared by rehearse.mjs and screenshots.mjs: a seeded journey (sessionStorage `sr-journey-v2`,
// see src/lib/journey.ts) so every screen has content, plus the device sizes we test.

export const BASE = process.env.BASE_URL ?? 'http://localhost:4173/'
export const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}

/** Every portrait phone size we support (DECISION-BRIEF §9): iPhone SE, iPhone 12 (the expo phone), Pro Max. */
export const PHONES = [
  { tag: '375x667', label: 'iPhone SE', viewport: { width: 375, height: 667 } },
  { tag: '390x844', label: 'iPhone 12', viewport: { width: 390, height: 844 } },
  { tag: '430x932', label: 'Pro Max', viewport: { width: 430, height: 932 } },
]
/** The laptop: the app runs inside the CSS phone frame. */
export const LAPTOP = { tag: 'laptop', label: 'Laptop frame', viewport: { width: 1920, height: 1080 } }

/** Every route in the route map (docs/iphone/OWNERSHIP.md). */
export const ROUTES = [
  '/',
  '/find',
  '/matches',
  '/space/rakah-warehouse',
  '/space/rakah-warehouse/tour',
  '/book/rakah-warehouse',
  '/bookings',
  '/bookings/MS7-4821',
  '/confirmation',
  '/assistant',
  '/account',
  '/account/saved',
  '/welcome',
  '/host',
  '/owner/spaces',
  '/owner/spaces/corniche-rooftop',
  '/owner/spaces/corniche-rooftop/price',
  '/owner/spaces/corniche-rooftop/availability',
  '/owner/requests',
  '/owner/requests/req-noura',
  '/owner/account',
  '/owner/list',
  '/owner/price',
  '/owner/availability',
  '/owner/verify',
  '/owner/earnings',
  '/demo',
  '/privacy',
]

const BRIEF = {
  eventType: 'product-launch',
  guests: 80,
  city: 'Al Khobar',
  date: '2026-12-10',
  budgetSAR: 4000,
  hours: null,
  freeText: 'Product launch for 80 guests in Khobar, budget 4,000 SAR',
}
const DRAFT = {
  spaceId: 'rakah-warehouse',
  unit: 'hour',
  quantity: 4,
  date: '2026-12-10',
  startTime: '16:00',
  addOnIds: ['furniture', 'lighting', 'av'],
  track: 'personal',
  isPublic: false,
  isTicketed: false,
  guests: 80,
  pdplConsent: false,
  nafathVerified: false,
  company: null,
  paymentMethod: 'mada',
  signatoryName: '',
  signatoryTitle: '',
  waiverSignedAt: null,
}
const CONFIRMED = {
  ...DRAFT,
  pdplConsent: true,
  nafathVerified: true,
  waiverSignedAt: '2026-11-30T12:00:00.000Z',
  reference: 'MS7-4821',
  confirmedAt: '2026-11-30T12:00:00.000Z',
  example: false,
}
// The seeded example booking from lib/journey.ts (EXAMPLE_BOOKING).
const EXAMPLE_BOOKING = {
  ...DRAFT,
  spaceId: 'corniche-rooftop',
  date: '2026-12-17',
  startTime: '18:00',
  addOnIds: ['lighting'],
  guests: 40,
  pdplConsent: true,
  nafathVerified: true,
  waiverSignedAt: '2026-12-01T17:30:00.000Z',
  reference: 'MS7-2048',
  confirmedAt: '2026-12-01T17:30:00.000Z',
  example: true,
}
const LISTING = {
  name: 'Al Rakah warehouse',
  type: 'warehouse',
  city: 'Al Khobar',
  district: 'Al Rakah',
  sizeSqm: 420,
  capacity: 150,
  availableFor: ['product-launch', 'pop-up', 'hackathon', 'company-gathering'],
  photoCount: 0,
  pricePerHour: null,
  pricePerDay: null,
  blockedDates: [],
}

/** The renter demo account (lib/journey.ts DEMO_ACCOUNTS): without one every screen opens /welcome. */
export const RENTER_ACCOUNT = { role: 'renter', name: 'Sara Al-Otaibi' }

export const SEEDED_JOURNEY = {
  account: RENTER_ACCOUNT,
  brief: BRIEF,
  draft: DRAFT,
  confirmed: CONFIRMED,
  listing: LISTING,
  shortlist: ['rakah-warehouse'],
  bookings: [CONFIRMED, EXAMPLE_BOOKING],
  ownerLive: false,
  demo: { autopilot: false, reduceMotion: false },
}

/**
 * Init script for a browser context: skip the splash, set the theme, and (if `journey` is given)
 * seed the journey once per tab, so a screen's own changes survive later navigations.
 */
export async function prepareContext(ctx, { journey = null, theme = 'light' } = {}) {
  await ctx.addInitScript(
    ({ journey, theme }) => {
      try {
        sessionStorage.setItem('masa7a-splash-shown', '1')
        localStorage.setItem('masa7a-theme', theme)
        if (journey && !sessionStorage.getItem('rehearse-seeded')) {
          sessionStorage.setItem('sr-journey-v2', JSON.stringify(journey))
          sessionStorage.setItem('rehearse-seeded', '1')
        }
      } catch {
        // storage blocked: the app still runs
      }
    },
    { journey, theme },
  )
}

/** Horizontal overflow on the page or the visible screen's scroller (px; 0 is good). */
export function overflowOf(page) {
  return page.evaluate(() => {
    const doc = document.documentElement.scrollWidth - window.innerWidth
    const pages = [...document.querySelectorAll('.app-page')].map((el) => el.scrollWidth - el.clientWidth)
    return Math.max(doc, 0, ...pages)
  })
}
