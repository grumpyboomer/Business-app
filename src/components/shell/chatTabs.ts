/**
 * The Chat tab of each menu (Chat section, 5 Dec: Chat replaces Assistant for renters and Earnings
 * for owners and vendors). lib/tabs.ts adds these ids (CH-B); the shell is ready for them first.
 */
export const CHAT_TAB_IDS = ['chat', 'ownerChat', 'vendorChat'] as const
export type ChatTabId = (typeof CHAT_TAB_IDS)[number]
export function isChatTab(id: string): id is ChatTabId {
  return (CHAT_TAB_IDS as readonly string[]).includes(id)
}
