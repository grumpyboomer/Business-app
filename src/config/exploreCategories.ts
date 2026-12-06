import type { EventType } from './business'

/**
 * The three category chips at the top of Explore (Baraa, 6 Dec): doors by WHO the renter is and
 * WHAT they want, not a strict split of the occasion worlds in config/occasions.ts. An occasion
 * may sit behind more than one door (workshops under Events and Production; birthdays under
 * Personal and Events). A space shows behind a door when it suits any occasion on that door's list.
 *
 * PILOT VERSION: a first guess to test with people. Revise the doors, their order and their lists
 * after the user tests; nothing else depends on the exact lists. Each item is an existing event
 * type (config/business.ts), so the filters and the space matching keep working unchanged.
 * Where the suggested list had no event type of its own, the closest one stands in:
 * meetups and networking → company-gathering, private dinners → sunset-dinner, content days → shoot.
 */

export type ExploreCategoryId = 'events' | 'personal' | 'production'

export interface ExploreCategory {
  id: ExploreCategoryId
  label: string
  /** Who the door is for (not shown yet; for the team and the tests). */
  who: string
  /** The sub-chips, in order: an event type and its short plural label. Overlaps across doors allowed. */
  items: { event: EventType; label: string }[]
}

export const EXPLORE_CATEGORIES: ExploreCategory[] = [
  {
    id: 'events',
    label: 'Events',
    who: 'Companies, organisers and communities',
    items: [
      { event: 'workshop', label: 'Workshops' },
      { event: 'conference', label: 'Conferences' },
      { event: 'product-launch', label: 'Product launches' },
      { event: 'business-meeting', label: 'Meetings and training' },
      { event: 'company-gathering', label: 'Meetups and networking' },
      { event: 'exhibition', label: 'Exhibitions' },
      { event: 'pop-up', label: 'Pop-ups' },
      { event: 'hackathon', label: 'Hackathons' },
      { event: 'team-day', label: 'Team days' },
      { event: 'year-end-celebration', label: 'Company celebrations' },
      { event: 'graduation', label: 'Graduations' },
      { event: 'birthday-party', label: 'Birthdays' },
    ],
  },
  {
    id: 'personal',
    label: 'Personal',
    who: 'Individuals and families',
    items: [
      { event: 'birthday-party', label: 'Birthdays' },
      { event: 'new-baby', label: 'New-baby receptions' },
      { event: 'graduation', label: 'Celebrations' },
      { event: 'family-gathering', label: 'Family gatherings' },
      { event: 'engagement', label: 'Engagements' },
      { event: 'eid-gathering', label: 'Eid gatherings' },
      { event: 'friends-gathering', label: 'Friends’ nights' },
      { event: 'sunset-dinner', label: 'Private dinners' },
      { event: 'cafe-quiet-hours', label: 'Café quiet hours' },
    ],
  },
  {
    id: 'production',
    label: 'Production',
    who: 'Creators and brands',
    items: [
      { event: 'photo-shoot', label: 'Photo shoots' },
      { event: 'video-shoot', label: 'Video and ads' },
      { event: 'podcast', label: 'Podcasts' },
      { event: 'shoot', label: 'Content days' },
      { event: 'workshop', label: 'Creative workshops' },
    ],
  },
]

export const EXPLORE_CATEGORY_IDS = EXPLORE_CATEGORIES.map((c) => c.id)

export const exploreCategory = (id: ExploreCategoryId): ExploreCategory => EXPLORE_CATEGORIES.find((c) => c.id === id)!
