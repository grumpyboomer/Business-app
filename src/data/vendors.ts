import { CITIES, type City } from '../config/business'
import type { Vendor } from './vendorTypes'

/**
 * Twelve fictional local vendors plus Masa7a's own house services (4 Dec 2026). Names were
 * checked against Saudi business listings on 4 Dec 2026 (research folder, seed file §4); keep the
 * full names, never a single common word. Ratings and review counts are sample numbers.
 * The demo vendor account is Dana Print House.
 */

const ALL: City[] = [...CITIES]
const WEEK = { days: [0, 1, 2, 3, 4, 6], from: '08:00', to: '22:00' }
const v = (x: Omit<Vendor, 'cities' | 'workingHours' | 'payout'> & Partial<Pick<Vendor, 'cities' | 'workingHours' | 'payout'>>): Vendor => ({
  cities: ALL,
  workingHours: WEEK,
  payout: { bank: 'Business account', ibanLast4: '0000' },
  ...x,
})
const ok = { commercialRegistration: true, vatRegistered: true, insurance: true }

export const DEMO_VENDOR_ID = 'dana-print'
export const HOUSE_VENDOR_ID = 'masa7a-house'

export const VENDORS: Vendor[] = [
  v({
    id: 'dana-print', name: 'Dana Print House', types: ['printing', 'signage'], baseCity: 'Al Khobar',
    bio: 'Signs, name badges and printed materials for events, made in Al Khobar.',
    verified: { ...ok, municipalLicence: true }, rating: 4.8, reviewCount: 126, replyHours: 2, dailyCapacity: 4,
    payout: { bank: 'Business account', ibanLast4: '3307' },
  }),
  v({ id: 'marsa-brand', name: 'Marsa Brand Works', types: ['branding', 'signage'], baseCity: 'Dammam', bio: 'Entrance gates, flags and display cubes.', verified: ok, rating: 4.6, reviewCount: 58, replyHours: 4, dailyCapacity: 2 }),
  v({ id: 'qahwa-cart', name: 'Qahwat Al Saha Cart', types: ['coffee'], baseCity: 'Al Khobar', bio: 'Saudi coffee, dates and a barista cart.', verified: ok, rating: 4.9, reviewCount: 211, replyHours: 1, dailyCapacity: 3 }),
  v({ id: 'sufra-kitchen', name: 'Sufra Table Kitchen', types: ['catering'], baseCity: 'Dammam', bio: 'Buffets and boxed lunches from a licensed kitchen.', verified: ok, rating: 4.7, reviewCount: 143, replyHours: 3, dailyCapacity: 3 }),
  v({ id: 'nawar-flowers', name: 'Nawar Flower Studio', types: ['flowers', 'decor'], baseCity: 'Al Khobar', bio: 'Flower walls and table pieces.', verified: ok, rating: 4.8, reviewCount: 97, replyHours: 3, dailyCapacity: 2 }),
  v({ id: 'layali-decor', name: 'Layali Event Decor', types: ['decor'], baseCity: 'Dhahran', bio: 'Balloons, drapes and play corners for children.', verified: ok, rating: 4.5, reviewCount: 64, replyHours: 5, dailyCapacity: 3 }),
  v({ id: 'sada-av', name: 'Sada Sound & Light', types: ['av', 'lighting'], baseCity: 'Dammam', bio: 'Speakers, mics, projectors, stages and LED walls.', verified: ok, rating: 4.7, reviewCount: 175, replyHours: 2, dailyCapacity: 3 }),
  v({ id: 'lamha-media', name: 'Lamha Photo & Film', types: ['photo-video'], baseCity: 'Al Khobar', bio: 'Photographers, videographers and gear by the day.', verified: ok, rating: 4.9, reviewCount: 88, replyHours: 2, dailyCapacity: 2 }),
  v({ id: 'majlis-hire', name: 'Majlis Furniture Hire', types: ['furniture'], baseCity: 'Dammam', bio: 'Chairs, majlis sets and bean bags.', verified: ok, rating: 4.6, reviewCount: 120, replyHours: 3, dailyCapacity: 5 }),
  v({ id: 'naqa-clean', name: 'Naqa Cleaning Crew', types: ['cleaning'], baseCity: 'Dammam', bio: 'Cleaning before and after events.', verified: ok, rating: 4.7, reviewCount: 302, replyHours: 1, dailyCapacity: 6 }),
  v({ id: 'aman-guard', name: 'Aman Event Security', types: ['security'], baseCity: 'Dhahran', bio: 'Licensed guards by the hour.', verified: { ...ok, municipalLicence: true }, rating: 4.6, reviewCount: 81, replyHours: 4, dailyCapacity: 4 }),
  v({ id: 'farha-fun', name: 'Farha Entertainment', types: ['entertainment'], baseCity: 'Al Khobar', bio: 'Calligraphers, henna artists and live music.', verified: ok, rating: 4.8, reviewCount: 69, replyHours: 6, dailyCapacity: 2 }),
  v({
    id: HOUSE_VENDOR_ID, name: 'Masa7a Essentials', types: ['furniture', 'lighting', 'av', 'cleaning', 'security'], baseCity: 'Al Khobar',
    bio: 'Sourced and set up by the Masa7a team.', verified: { ...ok, municipalLicence: true }, rating: 4.8, reviewCount: 410, replyHours: 1, dailyCapacity: 10,
  }),
]

export function getVendor(id: string): Vendor | undefined {
  return VENDORS.find((x) => x.id === id)
}

export const vendorName = (id: string) => getVendor(id)?.name ?? 'Vendor'
