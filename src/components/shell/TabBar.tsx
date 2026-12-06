import { AnimatePresence, motion } from 'motion/react'
import { hapticRef } from '../../lib/haptics'
import { spring } from '../../lib/motion'
import type { TabDef, TabId } from '../../lib/tabs'
import Icon from '../ui/Icon'
import { isChatTab } from './chatTabs'
import { TAB_ICON } from './tabIcons'

/** Icon's `chart` has no filled form yet, so the selected Earnings tab draws solid bars here. */
function FilledBars() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false" className="relative shrink-0" data-filled="">
      <path d="M4.5 19.5h15" fill="none" />
      <rect x="5.6" y="11.6" width="2.8" height="4.8" rx="1" />
      <rect x="10.6" y="7.6" width="2.8" height="8.8" rx="1" />
      <rect x="15.6" y="9.1" width="2.8" height="7.3" rx="1" />
    </svg>
  )
}

/** Outline when idle, filled when selected (HIG: filled symbols for the tab bar's selection; UI-2). */
function TabIcon({ id, on }: { id: TabId; on: boolean }) {
  const name = TAB_ICON[id] ?? 'compass'
  if (on && name === 'chart') return <FilledBars />
  return (
    <span className="relative inline-flex" data-filled={on ? '' : undefined}>
      <Icon name={name} size={26} fill={on} />
    </span>
  )
}

/**
 * Tab bar docked to the bottom edge (iOS standard; 5 Dec, Baraa: no floating capsule, nothing
 * showing around or under it). Full width, the white surface (navy in dark) with a hairline on
 * top, and its own padding under the home indicator (--safe-bottom), so the page never shows
 * beneath it. Screens that show it end at its top edge (styles/motion.css, --tabbar-space). Each kind of account has its own menu (lib/tabs):
 * the renter's four tabs or the owner's five. Tab switches are instant; tapping the active tab
 * pops to its root (or scrolls to the top).
 * The selected tab: a filled icon, the accent colour and a pill (`dark:bg-paper/14`: in dark mode
 * `white` is the navy surface, so the old `dark:bg-white/10` pill vanished; UI-2, P0-1).
 */
export default function TabBar({
  tabs,
  visible,
  active,
  onSelect,
  badges,
}: {
  tabs: readonly TabDef[]
  visible: boolean
  active: TabId | null
  onSelect: (tab: TabId) => void
  /** Small unread dot per tab (in-app only; the web has no app-icon badge here). Keyed by tab id. */
  badges?: Partial<Record<string, boolean>>
}) {
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.nav
          key="tabbar"
          aria-label="Main"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={spring.smooth}
          className="absolute inset-x-0 bottom-0 z-40 border-t border-line bg-white"
          style={{ paddingBottom: 'var(--safe-bottom)', paddingLeft: 'var(--safe-left)', paddingRight: 'var(--safe-right)' }}
        >
          <ul className="mx-auto grid h-[calc(var(--tabbar-h)-1px)] w-full max-w-[560px] px-1 py-1"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
            {tabs.map((t) => {
              const on = t.id === active
              return (
                <li key={t.id} className="relative">
                  <button
                    ref={hapticRef}
                    type="button"
                    onClick={() => onSelect(t.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`focus-ring pressable relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full ${on ? 'text-accent' : 'text-slate'}`}
                  >
                    {on && (
                      <motion.span
                        layoutId="tabbar-pill"
                        transition={spring.snappy}
                        className="absolute inset-x-1 inset-y-0 rounded-full bg-ink/[0.07] dark:bg-paper/14"
                        aria-hidden="true"
                      />
                    )}
                    <TabIcon id={t.id} on={on} />
                    <span className="relative max-w-full truncate px-0.5 text-[11px] font-semibold leading-3">{isChatTab(t.id) ? 'Chat' : t.label}</span>
                    {badges?.[t.id] && <span className="absolute right-[26%] top-2 size-2 rounded-full bg-accent" aria-label="New" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </motion.nav>
      )}
    </AnimatePresence>
  )
}
