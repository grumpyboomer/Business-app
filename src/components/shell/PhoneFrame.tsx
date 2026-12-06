import { useEffect, useRef, useState } from 'react'
import type { TabId } from '../../lib/tabs'
import { useTheme } from '../ThemeToggle'
import { isShellState, type SelectTabMessage, type ShellStateMessage } from './frameBridge'
import SideRail, { RAIL_MEDIA, RAIL_W } from './SideRail'

/**
 * Laptop only: a generic CSS phone (no Apple artwork or logo) sized like the expo phone, an
 * iPhone 12 (390 × 844 pt screen, notch). The app runs inside it in an iframe, so its own
 * media queries, fixed layers and sheets behave exactly as on a 390 px phone. The app inside
 * draws the status bar and fakes the notch safe areas (html[data-frame], styles/motion.css).
 *
 * Shown only when the window is wider than a phone (lib/device.ts FRAME_MEDIA) and the page is
 * not the installed app. `?frame=0` before the hash turns it off.
 * From 1024 px up a side rail (SideRail.tsx) shows the logo and the account's tabs to the left.
 */

const SCREEN_W = 390
const SCREEN_H = 844
const BEZEL = 12

export default function PhoneFrameHost() {
  const iframe = useRef<HTMLIFrameElement>(null)
  const [theme] = useTheme()
  const rail = useMedia(RAIL_MEDIA)
  const scale = useFitScale(rail ? RAIL_W : 0)
  const [shell, setShell] = useState<Omit<ShellStateMessage, 'type'>>({ role: null, active: null, badges: {} })
  const [src] = useState(() => `${window.location.pathname}${window.location.search}${window.location.hash || '#/'}`)

  // Keep the laptop's address bar in step with the screen inside, so a reload returns there.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframe.current?.contentWindow) return
      if (isShellState(e.data)) {
        setShell({ role: e.data.role, active: e.data.active, badges: e.data.badges })
        return
      }
      const data = e.data as { type?: string; hash?: string }
      if (data?.type === 'masa7a:route' && typeof data.hash === 'string') {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}${data.hash}`)
        document.title = iframe.current?.contentDocument?.title ?? document.title
      }
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])

  const openInside = (hash: string) => {
    const win = iframe.current?.contentWindow
    if (win) win.location.hash = hash
  }

  const selectTab = (tab: TabId) => {
    const msg: SelectTabMessage = { type: 'masa7a:select-tab', tab }
    iframe.current?.contentWindow?.postMessage(msg, window.location.origin)
  }

  const outerW = SCREEN_W + BEZEL * 2
  const outerH = SCREEN_H + BEZEL * 2

  return (
    <div className="fixed inset-0 flex overflow-hidden" style={{ background: 'var(--c-page-bg)' }}>
      {rail && <SideRail role={shell.role} active={shell.active} badges={shell.badges} onSelect={selectTab} onDemo={() => openInside('#/demo')} />}
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-5">
      <div style={{ width: outerW * scale, height: outerH * scale }}>
        <div
          className="relative origin-top-left"
          style={{
            width: outerW,
            height: outerH,
            transform: `scale(${scale})`,
            borderRadius: 60,
            padding: BEZEL,
            background: 'linear-gradient(145deg, #2a2f45, #0d1020 45%, #1c2134)',
            boxShadow: '0 0 0 2px #3b4160, 0 40px 80px -30px rgb(11 18 64 / .55), inset 0 0 0 1px rgb(255 255 255 / .08)',
          }}
        >
          {/* Side buttons (generic). */}
          <span aria-hidden="true" className="absolute -left-[3px] top-[150px] h-[30px] w-[3px] rounded-l bg-[#2a2f45]" />
          <span aria-hidden="true" className="absolute -left-[3px] top-[205px] h-[58px] w-[3px] rounded-l bg-[#2a2f45]" />
          <span aria-hidden="true" className="absolute -left-[3px] top-[275px] h-[58px] w-[3px] rounded-l bg-[#2a2f45]" />
          <span aria-hidden="true" className="absolute -right-[3px] top-[220px] h-[90px] w-[3px] rounded-r bg-[#2a2f45]" />
          <div className="relative h-full w-full overflow-hidden bg-black" style={{ borderRadius: 48 }}>
            <iframe
              ref={iframe}
              src={src}
              title="Masa7a app on a phone (preview)"
              width={SCREEN_W}
              height={SCREEN_H}
              allow="accelerometer; gyroscope; web-share; clipboard-write; screen-wake-lock"
              className="block border-0"
              style={{ width: SCREEN_W, height: SCREEN_H, colorScheme: 'normal' }}
            />
            {/* Notch, iPhone 12 style (generic shape). */}
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-[30px] w-[210px] -translate-x-1/2 rounded-b-[20px] bg-black">
              <span className="absolute left-1/2 top-[8px] h-[6px] w-[50px] -translate-x-1/2 rounded-full bg-[#1b1f2e]" />
              <span className="absolute right-[44px] top-[7px] size-[9px] rounded-full bg-[#1b1f2e]" />
            </div>
            {/* Home indicator. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[8px] left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full"
              style={{ background: theme === 'dark' ? 'rgb(255 255 255 / .85)' : 'rgb(11 18 64 / .85)' }}
            />
          </div>
        </div>
      </div>
      {!rail && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-6 text-center text-[14px] text-slate">
          <span>Masa7a · iPhone preview · alpha prototype</span>
          <button type="button" onClick={() => openInside('#/demo')} className="focus-ring rounded-full px-2 py-1 font-semibold text-ink underline underline-offset-2">
            Demo settings
          </button>
        </div>
      )}
      </div>
    </div>
  )
}

/** Scale the phone down to fit short laptop screens (never up), leaving `aside` px for the rail. */
function useFitScale(aside: number): number {
  const compute = () => Math.min(1, (window.innerHeight - 72) / (SCREEN_H + BEZEL * 2), (window.innerWidth - aside - 32) / (SCREEN_W + BEZEL * 2))
  const [scale, setScale] = useState(compute)
  useEffect(() => {
    const on = () => setScale(compute())
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [aside])
  return scale
}

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}
