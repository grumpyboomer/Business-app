import type { Role, TabId } from '../../lib/tabs'

/**
 * Messages between the app inside the laptop phone frame and the frame host (PhoneFrame.tsx).
 * Same origin only. The app tells the host which account, tab and dots are showing, so the side
 * rail mirrors the tab bar; the rail asks the app to open a tab, so the app's own tab memory
 * (per-tab stacks, tap the active tab to go back to its root) still decides where it lands.
 */

/** App → host, on every change. `role` is null before a demo account is chosen. */
export interface ShellStateMessage {
  type: 'masa7a:shell'
  role: Role | null
  active: TabId | null
  badges: Partial<Record<string, boolean>>
}

/** Host → app: the rail's tab was clicked. */
export interface SelectTabMessage {
  type: 'masa7a:select-tab'
  tab: TabId
}

export function isShellState(data: unknown): data is ShellStateMessage {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === 'masa7a:shell'
}

export function isSelectTab(data: unknown): data is SelectTabMessage {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === 'masa7a:select-tab' && typeof (data as { tab?: unknown }).tab === 'string'
}
