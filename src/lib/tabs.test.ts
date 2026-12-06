import { describe, expect, it } from 'vitest'
import { hidesTabBar, homeFor, isTabRoot, parentPath, roleForPath, tabForPath, tabsFor } from './tabs'

/** AC13: the vendor account has its own tab bar, and Back never leaves the vendor area. */
describe('vendor tabs', () => {
  it('has Today, Orders, Catalogue, Chat and Account', () => {
    expect(tabsFor('vendor').map((t) => t.root)).toEqual(['/vendor', '/vendor/orders', '/vendor/catalogue', '/vendor/chat', '/vendor/account'])
    expect(homeFor('vendor')).toBe('/vendor')
  })

  it('keeps vendor screens in the vendor area', () => {
    expect(roleForPath('/vendor/orders/VO-2048-1')).toBe('vendor')
    expect(tabForPath('/vendor/orders/VO-2048-1')).toBe('orders')
    expect(parentPath('/vendor/orders/VO-2048-1')).toBe('/vendor/orders')
    expect(parentPath('/vendor/catalogue')).toBe('/vendor/catalogue')
  })

  it('keeps the owner vendor screens in the owner area', () => {
    expect(parentPath('/owner/requests/vendor/VO-2048-1')).toBe('/owner/requests')
    expect(parentPath('/owner/spaces/corniche-rooftop/vendors')).toBe('/owner/spaces/corniche-rooftop')
    expect(roleForPath('/owner/requests/vendor/VO-2048-1')).toBe('owner')
  })
})

/** CH-B (5 Dec): Chat replaces Assistant for renters and Earnings for owners and vendors. */
describe('chat tabs', () => {
  it('puts Chat in each menu, in the place of Assistant or Earnings', () => {
    expect(tabsFor('renter').map((t) => t.label)).toEqual(['Explore', 'Bookings', 'Chat', 'Account'])
    expect(tabsFor('owner').map((t) => t.label)).toEqual(['Today', 'Spaces', 'Requests', 'Chat', 'Account'])
    expect(tabsFor('vendor').map((t) => t.label)).toEqual(['Today', 'Orders', 'Catalogue', 'Chat', 'Account'])
    expect(tabsFor('owner').map((t) => t.root)).toContain('/owner/chat')
  })

  it('keeps threads and the assistant in their role’s Chat tab, with no tab bar', () => {
    expect(tabForPath('/chat')).toBe('chat')
    expect(tabForPath('/chat/assistant')).toBe('chat')
    expect(tabForPath('/assistant')).toBe('chat')
    expect(tabForPath('/owner/chat/bk-MS7-2048-sara-alotaibi')).toBe('ownerChat')
    expect(tabForPath('/vendor/chat/assistant')).toBe('vendorChat')
    expect(roleForPath('/owner/chat')).toBe('owner')
    expect(roleForPath('/vendor/chat/x')).toBe('vendor')
    expect(isTabRoot('/chat')).toBe(true)
    expect(hidesTabBar('/chat')).toBe(false)
    expect(hidesTabBar('/chat/assistant')).toBe(true)
    expect(hidesTabBar('/owner/chat/x')).toBe(true)
    expect(parentPath('/vendor/chat/x')).toBe('/vendor/chat')
    expect(parentPath('/chat/assistant')).toBe('/chat')
  })

  it('keeps Earnings reachable as a screen under Today', () => {
    expect(tabForPath('/owner/earnings')).toBe('today')
    expect(tabForPath('/vendor/earnings')).toBe('vendorToday')
    expect(parentPath('/owner/earnings')).toBe('/host')
    expect(parentPath('/vendor/earnings')).toBe('/vendor')
  })
})
