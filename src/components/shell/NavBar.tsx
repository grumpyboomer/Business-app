import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { duration } from '../../lib/motion'
import ThemeToggle from '../ThemeToggle'
import Icon from '../ui/Icon'

/**
 * iOS-style nav bar, sticky at the top of each screen's scroller: back chevron, centred title,
 * actions on the right. Explore's root bar adds the theme toggle and the Demo settings link
 * (a gear with a visible "Demo" label, so it never reads as Filters; 6 Dec). The logo lockup
 * fills the empty left slot on the tab roots that open each role (Explore, and the owner and
 * vendor Today screens), large title or not (Baraa, 6 Dec); there it stands in for the compact
 * title, so the two never overlap.
 */
export default function NavBar({
  title,
  titleVisible,
  onBack,
  explore,
  tone,
  scrollerRef,
  actionSlotRef,
}: {
  title: string
  titleVisible: boolean
  onBack: (() => void) | null
  explore: boolean
  /** The screen shows a LargeTitle: the compact title takes over on scroll (not on logo screens). */
  hasLargeTitle?: boolean
  tone: 'glass' | 'clear'
  scrollerRef: RefObject<HTMLDivElement | null>
  actionSlotRef: (el: HTMLDivElement | null) => void
}) {
  const scrolled = useScrolled(scrollerRef, tone === 'clear')
  const glass = tone === 'glass' || scrolled
  const logo = !onBack && (explore || title === 'Today')
  // The logo leads to the role's own home: Explore for renters, Today for owners and vendors.
  const { pathname } = useLocation()
  const home = explore ? '/' : pathname
  return (
    <header
      className={`sticky top-0 z-30 ${glass ? 'glass-flat border-b border-line/60' : ''}`}
      style={{ paddingTop: 'var(--safe-top)', transition: `background-color ${duration.fast}s` }}
    >
      <div className="relative flex h-[var(--nav-h)] items-center gap-1 px-1.5">
        <div className="flex min-w-0 items-center">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="focus-ring pressable inline-flex h-11 items-center rounded-full pl-1 pr-2 text-accent"
            >
              <Icon name="chevron-left" size={24} flipRtl />
              <span className="text-[17px] font-medium">Back</span>
            </button>
          )}
          {logo && (
            <Link to={home} aria-label="Masa7a home" className="focus-ring ml-1.5 inline-flex h-11 items-center rounded-chip">
              <img src="./logos/masa7a-lockup-horizontal.svg" alt="Masa7a" className="h-8 dark:hidden" />
              <img src="./logos/masa7a-lockup-horizontal-white.svg" alt="Masa7a" className="hidden h-8 dark:block" />
            </Link>
          )}
        </div>
        {!logo && (
          <AnimatePresence initial={false}>
            {titleVisible && (
              <motion.p
                key="title"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.fast }}
                className="pointer-events-none absolute left-1/2 max-w-[calc(100%-220px)] -translate-x-1/2 truncate font-body text-[17px] font-semibold leading-[22px] text-ink"
              >
                {title}
              </motion.p>
            )}
          </AnimatePresence>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          <div ref={actionSlotRef} className="flex items-center gap-0.5" />
          {explore && <ThemeToggle />}
          {explore && <DemoLink />}
        </div>
      </div>
    </header>
  )
}

function DemoLink(): ReactNode {
  return (
    <Link
      to="/demo"
      aria-label="Demo settings"
      title="Demo settings"
      className="focus-ring pressable inline-flex h-11 items-center gap-1 rounded-full pl-2 pr-2.5 text-ink hover:bg-ink/5"
    >
      <Icon name="gear" size={20} />
      <span className="text-[15px] font-semibold">Demo</span>
    </Link>
  )
}

function useScrolled(ref: RefObject<HTMLDivElement | null>, enabled: boolean): boolean {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const on = () => setScrolled(el.scrollTop > 8)
    on()
    el.addEventListener('scroll', on, { passive: true })
    return () => el.removeEventListener('scroll', on)
  }, [ref, enabled])
  return scrolled
}
