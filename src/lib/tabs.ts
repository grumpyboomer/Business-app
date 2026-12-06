/**
 * The bottom tabs of the iPhone shell and which tab each route belongs to.
 * Shared contract (docs/iphone/OWNERSHIP.md). Pure: no React, no DOM.
 *
 * Two kinds of account (4 Dec, Baraa), each with its own menu:
 * - Renter: Explore · Bookings · Chat · Account
 * - Owner:  Today · Spaces · Requests · Chat · Account
 * - Vendor: Today · Orders · Catalogue · Chat · Account (4 Dec 2026, vendor accounts)
 *
 * Chat (CH-B, 5 Dec): Chat replaces the Assistant tab for renters (the assistant is pinned first in
 * Chat, at /chat/assistant) and Earnings for owners and vendors. /owner/earnings and
 * /vendor/earnings stay as pushed screens under Today (a Today card and an Account row lead there).
 */

export type Role = 'renter' | 'owner' | 'vendor'

export const ROLES: readonly Role[] = ['renter', 'owner', 'vendor']

export const TAB_IDS = [
  'explore',
  'bookings',
  'chat',
  'account',
  'today',
  'spaces',
  'requests',
  'ownerChat',
  'ownerAccount',
  'vendorToday',
  'orders',
  'catalogue',
  'vendorChat',
  'vendorAccount',
] as const
export type TabId = (typeof TAB_IDS)[number]

export interface TabDef {
  id: TabId
  label: string
  /** The tab's root route. Tapping the active tab pops back to it. */
  root: string
}

export const RENTER_TABS: readonly TabDef[] = [
  { id: 'explore', label: 'Explore', root: '/' },
  { id: 'bookings', label: 'Bookings', root: '/bookings' },
  { id: 'chat', label: 'Chat', root: '/chat' },
  { id: 'account', label: 'Account', root: '/account' },
]

export const OWNER_TABS: readonly TabDef[] = [
  { id: 'today', label: 'Today', root: '/host' },
  { id: 'spaces', label: 'Spaces', root: '/owner/spaces' },
  { id: 'requests', label: 'Requests', root: '/owner/requests' },
  { id: 'ownerChat', label: 'Chat', root: '/owner/chat' },
  { id: 'ownerAccount', label: 'Account', root: '/owner/account' },
]

export const VENDOR_TABS: readonly TabDef[] = [
  { id: 'vendorToday', label: 'Today', root: '/vendor' },
  { id: 'orders', label: 'Orders', root: '/vendor/orders' },
  { id: 'catalogue', label: 'Catalogue', root: '/vendor/catalogue' },
  { id: 'vendorChat', label: 'Chat', root: '/vendor/chat' },
  { id: 'vendorAccount', label: 'Account', root: '/vendor/account' },
]

/** Every tab of the three menus. */
export const TABS: readonly TabDef[] = [...RENTER_TABS, ...OWNER_TABS, ...VENDOR_TABS]

export function tabsFor(role: Role): readonly TabDef[] {
  return role === 'owner' ? OWNER_TABS : role === 'vendor' ? VENDOR_TABS : RENTER_TABS
}

/** Where each kind of account starts. */
export function homeFor(role: Role): string {
  return tabsFor(role)[0].root
}

/** Last path visited in each bottom tab, so switching tabs returns where you were (iOS tab stacks). */
export type TabStacks = Record<TabId, string>

export const INITIAL_TAB_STACKS: TabStacks = Object.fromEntries(TABS.map((t) => [t.id, t.root])) as TabStacks

/** Which tab a route lives in, or null for screens outside the tabs (/welcome, /demo, /privacy, /lab). */
export function tabForPath(pathname: string): TabId | null {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p === '/' || p === '/find' || p === '/matches' || p.startsWith('/space/') || p.startsWith('/book/') || p.startsWith('/owners/')) return 'explore'
  if (p === '/bookings' || p.startsWith('/bookings/') || p === '/confirmation') return 'bookings'
  if (p === '/chat' || p.startsWith('/chat/') || p === '/assistant') return 'chat'
  if (p === '/account' || p.startsWith('/account/')) return 'account'
  if (p === '/owner/spaces' || p.startsWith('/owner/spaces/') || p === '/owner/list' || p === '/owner/price' || p === '/owner/availability' || p === '/owner/verify') return 'spaces'
  if (p === '/owner/requests' || p.startsWith('/owner/requests/')) return 'requests'
  if (p === '/owner/chat' || p.startsWith('/owner/chat/')) return 'ownerChat'
  if (p === '/owner/account' || p.startsWith('/owner/account/')) return 'ownerAccount'
  if (p === '/host' || p.startsWith('/owner/')) return 'today'
  if (p === '/vendor/orders' || p.startsWith('/vendor/orders/')) return 'orders'
  if (p === '/vendor/catalogue' || p.startsWith('/vendor/catalogue/')) return 'catalogue'
  if (p === '/vendor/chat' || p.startsWith('/vendor/chat/')) return 'vendorChat'
  if (p === '/vendor/account' || p.startsWith('/vendor/account/')) return 'vendorAccount'
  if (p === '/vendor' || p.startsWith('/vendor/')) return 'vendorToday'
  return null
}

/** Which kind of account a screen belongs to (null: shared or outside the tabs). */
export function roleForPath(pathname: string): Role | null {
  const tab = tabForPath(pathname)
  if (!tab) return null
  if (OWNER_TABS.some((t) => t.id === tab)) return 'owner'
  if (VENDOR_TABS.some((t) => t.id === tab)) return 'vendor'
  return 'renter'
}

/** True for a tab's root screen (no back button there). */
export function isTabRoot(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '') || '/'
  return TABS.some((t) => t.root === p)
}

/**
 * Screens that hide the tab bar by default. A page can still override this with
 * usePageChrome({ tabBar }) from components/shell/PageChrome.
 */
export function hidesTabBar(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (tabForPath(p) === null) return true
  // A chat thread or the assistant (its composer sits at the bottom edge).
  if (/^(?:\/owner|\/vendor)?\/chat\/[^/]+$/.test(p)) return true
  return p.startsWith('/book/') || /^\/space\/[^/]+\/tour$/.test(p)
}

/** Where Back goes when there is no in-app history (a deep link or a refresh). */
export function parentPath(pathname: string): string {
  const p = pathname.replace(/\/+$/, '') || '/'
  const tour = /^\/space\/([^/]+)\/tour$/.exec(p)
  if (tour) return `/space/${tour[1]}`
  if (p.startsWith('/space/')) return '/'
  if (p.startsWith('/owners/')) return '/'
  if (p.startsWith('/book/')) return `/space/${p.slice('/book/'.length)}`
  if (p === '/matches') return '/find'
  if (p.startsWith('/bookings/') || p === '/confirmation') return '/bookings'
  // Owner: a space's price and calendar screens sit under its manage screen; the add-a-space
  // steps go back one step (list → price → availability → verify).
  const ownerSpace = /^\/owner\/spaces\/([^/]+)\/(price|availability|vendors)$/.exec(p)
  if (ownerSpace) return `/owner/spaces/${ownerSpace[1]}`
  if (p === '/owner/price') return '/owner/list'
  if (p === '/owner/availability') return '/owner/price'
  if (p === '/owner/verify') return '/owner/availability'
  if (p.startsWith('/owner/spaces/') || p === '/owner/list') return '/owner/spaces'
  if (p.startsWith('/owner/requests/')) return '/owner/requests'
  if (p.startsWith('/vendor/orders/')) return '/vendor/orders'
  if (p === '/account/saved') return '/account'
  const tab = tabForPath(p)
  return tab ? TABS.find((t) => t.id === tab)!.root : '/'
}
