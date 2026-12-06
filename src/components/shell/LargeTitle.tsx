import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useOptionalPage } from './PageChrome'

/**
 * iOS large title: a big Lexend title at the top of the screen's content. While it is on
 * screen the compact nav bar title stays hidden; once it scrolls under the bar, the compact
 * title fades in. Put it first in the screen's content.
 */
export default function LargeTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const page = useOptionalPage()
  const setVisible = page?.setLargeTitleVisible
  const scroller = page?.scrollerRef

  // Layout effect: the nav bar knows about the large title before the first paint (no logo flash).
  // "Under the bar" is measured against this screen's real nav bar (its bottom edge), on every
  // scroll and resize, so it holds in the laptop frame, a plain tab (?frame=0) and the Home
  // Screen app alike (UI-10; the old probe in <body> missed the safe area in some modes).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !setVisible) return
    const root = scroller?.current ?? el.closest<HTMLElement>('.app-page')
    const nav = () => root?.querySelector<HTMLElement>(':scope > header')
    let last: boolean | null = null
    const check = () => {
      const bar = nav()
      const navBottom = bar ? bar.getBoundingClientRect().bottom : (root?.getBoundingClientRect().top ?? 0)
      const visible = el.getBoundingClientRect().top >= navBottom - 1
      if (visible !== last) {
        last = visible
        setVisible(visible)
      }
    }
    check()
    const target: HTMLElement | Window = root ?? window
    target.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    const ro = new ResizeObserver(check)
    if (root) ro.observe(root)
    return () => {
      target.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
      ro.disconnect()
      setVisible(null)
    }
  }, [setVisible, scroller])

  return (
    <h1 ref={ref} className={`large-title px-4 pb-2 pt-1 text-ink ${className}`}>
      {children}
    </h1>
  )
}
