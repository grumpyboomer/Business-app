import { AnimatePresence, motion } from 'motion/react'
import { useSyncExternalStore, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'
const STORAGE_KEY = 'masa7a-theme'
/** Status-bar colour of the installed app (theme-color meta; used by iOS only in Home Screen apps). */
const THEME_COLOR: Record<Theme, string> = { light: '#F5F7FC', dark: '#0B1240' }

const listeners = new Set<() => void>()

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_COLOR[theme]))
  listeners.forEach((l) => l())
}

/** Sets the theme everywhere (every toggle, the laptop frame via the storage event) and remembers it. */
export function setTheme(theme: Theme): void {
  applyTheme(theme)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked (private mode); the toggle still works for this visit.
  }
}

/** The visitor's own choice, or null when they never picked one (then the phone decides). */
function savedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'dark' || v === 'light' ? v : null
  } catch {
    return null
  }
}

if (typeof window !== 'undefined') {
  // Another document of this app (the laptop frame or the app inside it) changed the theme.
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) applyTheme(e.newValue)
  })
  // With no saved choice, follow the phone's appearance live (index.html sets the first paint).
  const media = window.matchMedia?.('(prefers-color-scheme: dark)')
  media?.addEventListener?.('change', (e) => {
    if (!savedTheme()) applyTheme(e.matches ? 'dark' : 'light')
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

function reducedMotion(): boolean {
  return document.documentElement.hasAttribute('data-reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Changes the theme with a circle that grows out of (x, y) and covers the screen (4 Dec, Baraa).
 * Uses the View Transitions API (iPhone Safari 18+); where it is missing the change is a quick
 * cross-fade, and under Reduce motion it is instant.
 */
export function setThemeAnimated(theme: Theme, x: number, y: number): void {
  const doc = document as ViewTransitionDoc
  if (reducedMotion()) return setTheme(theme)
  if (!doc.startViewTransition) {
    const root = document.documentElement
    root.classList.add('theme-fading')
    setTheme(theme)
    window.setTimeout(() => root.classList.remove('theme-fading'), 400)
    return
  }
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const t = doc.startViewTransition(() => flushSync(() => setTheme(theme)))
  t.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 520, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
}

/** Light is the main theme (brand v2); dark is the Mint Glow look. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'light' as Theme)
  return [theme, setTheme]
}

/**
 * Light / dark switch. Sets `data-theme` on <html> (the `dark:` variant and the theme
 * variables in index.css follow it) and remembers the choice in localStorage. Until the visitor
 * picks one, the app follows the phone's Dark Mode (prefers-color-scheme). index.html applies
 * the stored choice, or the phone's, before the first paint, so there is no flash.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme] = useTheme()
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        const b = e.currentTarget.getBoundingClientRect()
        setThemeAnimated(isDark ? 'light' : 'dark', b.left + b.width / 2, b.top + b.height / 2)
      }}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Light theme' : 'Dark theme'}
      className={`focus-ring pressable inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? 'sun' : 'moon'}
          className="inline-flex"
          initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        >
          {isDark ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
              <path
                d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
