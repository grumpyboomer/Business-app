import { CITIES } from '../config/business'
import type { AddOnTag, CatalogueItem, PriceUnit, SpaceNeed, VendorType } from './vendorTypes'
import { HOUSE_VENDOR_ID } from './vendors'

/**
 * Everything a renter can add to a booking (4 Dec 2026; replaces data/addons.ts). Vendor prices
 * in SAR before Masa7a's 20% margin (lib/pricing.ts adds it). The first five items are the
 * original add-ons, now sold by "Masa7a Essentials" with the same ids, prices and units.
 */

const ALL = [...CITIES]

function item(
  id: string,
  vendorId: string,
  vendorType: VendorType,
  tags: AddOnTag[],
  name: string,
  description: string,
  unit: PriceUnit,
  vendorCost: number | null,
  leadTimeDays: number,
  setupMinutes: number,
  packDownMinutes: number,
  extra: Partial<Pick<CatalogueItem, 'minQty' | 'maxQty' | 'onlySpaceTypes'>> & { needs?: SpaceNeed[] } = {},
): CatalogueItem {
  return { id, vendorId, vendorType, tags, name, description, unit, vendorCost, leadTimeDays, setupMinutes, packDownMinutes, cities: ALL, active: true, ...extra }
}

const H = HOUSE_VENDOR_ID

/** The original five add-ons, unchanged in price and unit (lib/pricing.test.ts relies on them). */
export const HOUSE_ITEM_IDS = ['furniture', 'lighting', 'av', 'cleaning', 'security'] as const
export type HouseItemId = (typeof HOUSE_ITEM_IDS)[number]

export const CATALOGUE: CatalogueItem[] = [
  // Masa7a Essentials (the original add-ons)
  item('furniture', H, 'furniture', ['seating'], 'Furniture', 'Lounge set, 30 chairs, 4 high tables', 'booking', 480, 1, 30, 30),
  item('lighting', H, 'lighting', ['decor'], 'Lighting', 'Warm wash lights and 2 feature spots', 'booking', 360, 1, 40, 30),
  item('av', H, 'av', ['av-basic'], 'AV', 'Speaker pair, 2 mics, projector and screen', 'booking', 440, 1, 30, 20),
  item('cleaning', H, 'cleaning', ['care'], 'Cleaning', 'Before and after the event', 'booking', 240, 1, 30, 30),
  item('security', H, 'security', ['care'], 'Security', 'One licensed guard', 'hour', 64, 1, 0, 0),

  // Dana Print House
  item('welcome-signage', 'dana-print', 'signage', ['identity'], 'Welcome signage', 'Freestanding A1 sign on an easel', 'item', 180, 3, 15, 10, { maxQty: 6 }),
  item('name-badges', 'dana-print', 'printing', ['identity'], 'Printed name badges', 'One per guest, with a lanyard', 'person', 6, 3, 0, 0, { maxQty: 300 }),
  item('agenda-cards', 'dana-print', 'printing', ['identity'], 'Printed agenda cards', 'A5 card on every seat', 'person', 4, 2, 0, 0, { maxQty: 300 }),
  item('roll-up-banner', 'dana-print', 'signage', ['identity'], 'Roll-up banner', '85 × 200 cm, freestanding', 'item', 260, 3, 10, 10, { maxQty: 6 }),
  item('custom-gifts', 'dana-print', 'printing', ['gifts'], 'Custom gifts', 'Printed notebook and pen in a box', 'person', 40, 5, 0, 0, { maxQty: 300 }),

  // Marsa Brand Works
  item('entrance-gate', 'marsa-brand', 'branding', ['identity'], 'Entrance gate', 'Branded arch at the door', 'booking', 1900, 4, 60, 40, { needs: ['van-access'] }),
  item('feather-flags', 'marsa-brand', 'branding', ['identity'], 'Feather flags', 'A pair, printed both sides', 'item', 420, 4, 20, 15, { maxQty: 4 }),
  item('display-cubes', 'marsa-brand', 'branding', ['identity'], 'Display cubes', 'Set of 3 with your logo', 'booking', 650, 4, 20, 15),

  // Qahwat Al Saha Cart
  item('saudi-coffee', 'qahwa-cart', 'coffee', ['hospitality'], 'Saudi coffee and dates', 'Served by a host in traditional dress', 'person', 18, 1, 30, 20, { maxQty: 150 }),
  item('barista-cart', 'qahwa-cart', 'coffee', ['hospitality'], 'Barista coffee cart', 'Espresso drinks for up to 100', 'booking', 1400, 1, 45, 30, { needs: ['power'] }),
  item('cinema-combo', 'qahwa-cart', 'coffee', ['snacks'], 'Cinema combo', 'Popcorn, a soft drink and nachos', 'person', 35, 1, 20, 15, { maxQty: 150 }),
  item('popcorn-cart', 'qahwa-cart', 'coffee', ['snacks'], 'Popcorn cart', 'Fresh popcorn all evening', 'booking', 450, 1, 20, 15, { needs: ['power'] }),

  // Sufra Table Kitchen
  item('lunch-buffet', 'sufra-kitchen', 'catering', ['meal'], 'Lunch buffet', 'Three mains, salads and dessert', 'person', 75, 2, 60, 45, { maxQty: 300 }),
  item('dinner-buffet', 'sufra-kitchen', 'catering', ['meal'], 'Dinner buffet', 'Grills, rice, salads and dessert', 'person', 110, 2, 60, 45, { maxQty: 300 }),
  item('boxed-lunch', 'sufra-kitchen', 'catering', ['meal'], 'Boxed lunch', 'Sandwich, salad, fruit and water', 'person', 45, 2, 15, 10, { maxQty: 300 }),

  // Nawar Flower Studio
  item('flower-wall', 'nawar-flowers', 'flowers', ['decor'], 'Flower wall', '2.4 m wide, fresh flowers', 'booking', 1600, 2, 60, 40),
  item('table-flowers', 'nawar-flowers', 'flowers', ['decor'], 'Table flowers', 'Low arrangement for one table', 'item', 120, 2, 10, 5, { maxQty: 30 }),

  // Layali Event Decor
  item('balloon-arch', 'layali-decor', 'decor', ['decor', 'kids'], 'Balloon arch', 'In your colours', 'booking', 700, 2, 45, 20),
  item('kids-corner', 'layali-decor', 'decor', ['kids'], "Kids' play corner", 'Soft play and a host for 2 hours', 'booking', 900, 2, 40, 30),

  // Sada Sound & Light
  item('speaker-mics', 'sada-av', 'av', ['av-basic'], 'Speaker pair and 2 mics', 'With a technician for set-up', 'booking', 380, 1, 30, 20),
  item('projector-kit', 'sada-av', 'av', ['av-basic'], 'Projector and screen', 'Movie kit: 3 m screen and sound', 'booking', 450, 1, 30, 20),
  item('led-wall', 'sada-av', 'av', ['av-stage'], 'LED wall 3 × 2 m', 'With a technician all event', 'booking', 4800, 3, 120, 90, { needs: ['three-phase', 'van-access'] }),
  item('stage', 'sada-av', 'av', ['av-stage'], 'Stage 4 × 3 m', 'Carpeted, with steps', 'booking', 2200, 3, 90, 60, { needs: ['van-access'] }),

  // Lamha Photo & Film
  item('photographer', 'lamha-media', 'photo-video', ['capture'], 'Photographer', 'Edited photos within 3 days', 'hour', 350, 2, 10, 10),
  item('videographer', 'lamha-media', 'photo-video', ['capture'], 'Videographer', 'Full event filmed', 'hour', 420, 2, 15, 10),
  item('highlights-reel', 'lamha-media', 'photo-video', ['capture'], 'Highlights reel', '60-second edit for social media', 'booking', null, 3, 0, 0),
  item('camera-kit', 'lamha-media', 'photo-video', ['gear'], 'Camera kit', 'Body and 2 lenses', 'day', 480, 1, 15, 15),
  item('light-pair', 'lamha-media', 'lighting', ['gear'], 'Continuous light pair', 'With stands and softboxes', 'day', 260, 1, 20, 15, { needs: ['power'] }),
  item('podcast-mics', 'lamha-media', 'av', ['gear'], 'Podcast mic set', '4 mics and a recorder', 'day', 220, 1, 15, 10),
  item('makeup-artist', 'lamha-media', 'photo-video', ['crew'], 'Make-up artist', 'For models and presenters', 'hour', 220, 2, 0, 0),

  // Majlis Furniture Hire
  item('chairs-10', 'majlis-hire', 'furniture', ['seating'], 'Chairs, set of 10', 'Padded, stackable', 'item', 90, 1, 20, 20, { maxQty: 30 }),
  item('majlis-set', 'majlis-hire', 'furniture', ['seating'], 'Majlis set', 'Floor seating for 20', 'booking', 850, 1, 40, 30),
  item('bean-bags-10', 'majlis-hire', 'furniture', ['seating'], 'Bean bags, set of 10', 'For movie nights', 'item', 160, 1, 15, 15, { maxQty: 10 }),

  // Naqa Cleaning Crew
  item('cleaning-crew', 'naqa-clean', 'cleaning', ['care'], 'Cleaning crew', 'Before and after, 3 people', 'booking', 240, 1, 45, 45),

  // Aman Event Security
  item('guard', 'aman-guard', 'security', ['care'], 'Licensed guard', 'Per guard, per hour', 'hour', 64, 2, 0, 0),

  // Farha Entertainment
  item('calligrapher', 'farha-fun', 'entertainment', ['entertainment'], 'Calligrapher', "Guests' names in Arabic script", 'hour', 300, 3, 10, 10),
  item('henna-artist', 'farha-fun', 'entertainment', ['entertainment'], 'Henna artist', 'Simple designs, about 6 an hour', 'hour', 250, 3, 10, 10),
  item('oud-musician', 'farha-fun', 'entertainment', ['entertainment'], 'Musician (oud)', 'Live music for an hour', 'booking', null, 5, 20, 15),
]

export function getItem(id: string, extra: CatalogueItem[] = []): CatalogueItem | undefined {
  return CATALOGUE.find((i) => i.id === id) ?? extra.find((i) => i.id === id)
}
