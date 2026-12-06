import { tabsFor, type Role, type TabId } from '../../lib/tabs'
import Icon from '../ui/Icon'
import { useTheme } from '../ThemeToggle'
import { isChatTab } from './chatTabs'
import { TAB_ICON } from './tabIcons'

/** Rail width in px; PhoneFrame keeps the phone clear of it. */
export const RAIL_W = 248
/** The rail shows from this width up (laptop and desktop); narrower windows keep the plain frame. */
export const RAIL_MEDIA = '(min-width: 1024px)'

const ROLE_LABEL: Record<Role, string> = { renter: 'Renter account', owner: 'Host account', vendor: 'Vendor account' }

/**
 * Laptop side rail (port 5, 6 Dec, Baraa): on wide screens the phone stays in the middle and this
 * rail fills the left edge with the Masa7a logo and the same tabs as the phone's tab bar. It only
 * mirrors the app (frameBridge.ts): a click asks the app inside the frame to open that tab, so the
 * phone and the rail always show the same place. Not drawn on a phone or a narrow window.
 */
export default function SideRail({ role, active, badges, onSelect, onDemo }: {
  role: Role | null
  active: TabId | null
  badges: Partial<Record<string, boolean>>
  onSelect: (tab: TabId) => void
  onDemo: () => void
}) {
  const [theme] = useTheme()
  const tabs = role ? tabsFor(role) : []
  return (
    <aside className="flex h-full shrink-0 flex-col border-e border-line bg-white px-4 pb-5 pt-7" style={{ width: RAIL_W }}>
      <img
        src={theme === 'dark' ? './logos/masa7a-lockup-horizontal-white.svg' : './logos/masa7a-lockup-horizontal.svg'}
        alt="Masa7a"
        width={160}
        className="ms-3 h-auto w-[160px]"
      />
      <p className="mt-2 ms-3 text-[14px] leading-5 text-slate">Idle space, revived.</p>

      {role ? (
        <>
          <p className="label ms-3 mt-9 text-slate">{ROLE_LABEL[role]}</p>
          <nav aria-label="App sections" className="mt-2">
            <ul className="flex flex-col gap-1">
              {tabs.map((t) => {
                const on = t.id === active
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(t.id)}
                      aria-current={on ? 'page' : undefined}
                      className={`focus-ring pressable relative flex min-h-11 w-full items-center gap-3 rounded-full px-3 py-2 text-start text-[16px] font-semibold ${
                        on ? 'bg-ink/[0.07] text-accent dark:bg-paper/14' : 'text-ink hover:bg-ink/5 dark:hover:bg-paper/8'
                      }`}
                    >
                      <Icon name={TAB_ICON[t.id] ?? 'compass'} size={24} fill={on && TAB_ICON[t.id] !== 'chart'} />
                      <span className="min-w-0 flex-1 truncate">{isChatTab(t.id) ? 'Chat' : t.label}</span>
                      {badges[t.id] && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>
        </>
      ) : (
        <p className="ms-3 mt-9 text-[15px] leading-[21px] text-slate">Pick a demo account on the phone to see its tabs here.</p>
      )}

      <div className="mt-auto flex flex-col items-start gap-1 ps-3 text-[13px] leading-[18px] text-slate">
        <button type="button" onClick={onDemo} className="focus-ring -ms-2 min-h-11 rounded-full px-2 text-[14px] font-semibold text-ink underline underline-offset-2">
          Demo settings
        </button>
        <span>iPhone preview · alpha prototype</span>
        <span>Every space, owner and price is a demo.</span>
      </div>
    </aside>
  )
}
