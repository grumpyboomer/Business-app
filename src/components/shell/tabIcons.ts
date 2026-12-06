import type { IconName } from '../ui/Icon'

/**
 * Each tab's shape in the shared icon set, for the tab bar and the laptop side rail (ui/Icon.tsx draws the outline and the filled form).
 * Keyed by string, not TabId, so ids can be added to or dropped from lib/tabs.ts without this file
 * breaking the build; an id missing here falls back to the compass.
 */
export const TAB_ICON: Readonly<Record<string, IconName>> = {
  explore: 'compass',
  bookings: 'ticket',
  assistant: 'chat',
  chat: 'chat',
  ownerChat: 'chat',
  vendorChat: 'chat',
  account: 'person',
  today: 'home',
  spaces: 'grid',
  requests: 'inbox',
  earnings: 'chart',
  ownerAccount: 'person',
  vendorToday: 'home',
  orders: 'receipt',
  catalogue: 'box',
  vendorEarnings: 'chart',
  vendorAccount: 'person',
}

