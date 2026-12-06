import type { EventBrief } from '../lib/journey'

/**
 * The scripted demo brief for the deck and the expo: "Product launch, 80 guests, Al Khobar,
 * up to SAR 4,000". The matcher really runs on it; match.test.ts checks it always returns
 * DEMO_SPACE_IDS. Fictional example, like all sample data.
 */
export const DEMO_BRIEF: EventBrief = {
  eventType: 'product-launch',
  guests: 80,
  city: 'Al Khobar',
  /** A Thursday, after the expo, so Book can pre-fill a plausible date. */
  date: '2026-12-10',
  budgetSAR: 4000,
  hours: null,
  freeText: 'Product launch for 80 guests in Khobar, budget 4,000 SAR',
}
export const DEMO_EVENT_LABEL = 'Product launch'
/** In this order. All three have example images (lib/photos.ts). */
export const DEMO_SPACE_IDS = ['rakah-warehouse', 'corniche-rooftop', 'khobar-office-floor'] as const

/**
 * More scripted briefs for the demo, typed in one sentence on Describe. match.test.ts checks
 * each one puts `first` at the top. "Weekday" and "weekend" are not read by the matcher.
 */
export const DEMO_BRIEFS = [
  { text: 'Product launch, 80 guests, Al Khobar, up to SAR 4,000', first: 'rakah-warehouse' },
  { text: 'Business conference, 60 guests, Al Khobar, weekday', first: 'khobar-office-floor' },
  { text: 'Birthday party, 40 guests, Al Khobar, weekend', first: 'beach-villa' },
] as const

/** The three example chips above the Describe composer (tap to fill). */
export const EXAMPLE_SENTENCES = [
  'Birthday for 40 in Dammam under 3,000 SAR',
  'Team workshop, 25 people, Dhahran, 6 hours',
  'Family Eid gathering for 60 in Khobar',
] as const

/** Composer placeholder: a full example sentence. */
export const COMPOSER_PLACEHOLDER = 'Product launch for 80 guests in Khobar, Thursday evening, about 4,000 SAR'

/**
 * Sample voice requests (labelled "Sample voice request" on screen; no microphone is used).
 * They rotate on each tap. The first is the scripted demo brief, so the autopilot lands on
 * DEMO_SPACE_IDS; match.test.ts checks every one of them parses to at least four details.
 */
export const SAMPLE_VOICE_SENTENCES = [
  'Product launch for 80 guests in Khobar on Thursday evening, budget 4,000 SAR',
  'Business conference for 60 people in Khobar on Monday, 6 hours',
  'Birthday party for 40 guests in Khobar on Saturday evening, with parking, under 6,000 SAR',
] as const
