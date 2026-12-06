import { ownerById } from '../../data/owners'
import { getSpace } from '../../data/spaces'

/** Default nav-bar title per route. A screen can override it with usePageChrome({ title }). */
export function routeTitle(pathname: string): string {
  const p = pathname.replace(/\/+$/, '') || '/'
  const space = /^\/(?:space|book)\/([^/]+)/.exec(p)
  if (p.endsWith('/tour')) return '360° view'
  if (p.startsWith('/book/')) return 'Review & sign'
  if (space) return getSpace(space[1])?.name ?? 'Space'
  if (p.startsWith('/owners/')) return ownerById(p.split('/')[2])?.name ?? 'Owner'
  if (p.startsWith('/bookings/')) return 'Access pass'
  if (p.startsWith('/lab')) return 'Design lab'
  if (p.startsWith('/vendor/orders/')) return 'Order'
  if (p.startsWith('/owner/requests/vendor/')) return 'Vendor visit'
  if (/^\/owner\/spaces\/[^/]+\/vendors$/.test(p)) return 'Vendors & access'
  const titles: Record<string, string> = {
    '/': 'Explore',
    '/find': 'Describe your event',
    '/matches': 'Matches',
    '/bookings': 'Bookings',
    '/confirmation': 'Booking confirmed',
    '/assistant': 'Assistant',
    '/host': 'Today',
    '/welcome': 'Welcome',
    '/account': 'Account',
    '/owner/account': 'Account',
    '/owner/spaces': 'Spaces',
    '/owner/requests': 'Requests',
    '/owner/list': 'List your space',
    '/owner/price': 'Your price',
    '/owner/availability': 'Availability',
    '/owner/verify': 'Verify & go live',
    '/owner/earnings': 'Earnings',
    '/vendor': 'Today',
    '/vendor/orders': 'Orders',
    '/vendor/catalogue': 'Catalogue',
    '/vendor/earnings': 'Earnings',
    '/vendor/account': 'Account',
    '/demo': 'Demo settings',
    '/privacy': 'Privacy notice',
  }
  return titles[p] ?? 'Masa7a'
}

/** Screens that hide the legal footer by default (full-screen or settings screens with their own). */
export function hidesFooter(pathname: string): boolean {
  return /\/tour$/.test(pathname) || pathname.startsWith('/lab') || pathname === '/demo' || pathname === '/welcome'
}
