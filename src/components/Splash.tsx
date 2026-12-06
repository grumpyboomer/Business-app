import { useEffect, useState } from 'react'

/**
 * Loading splash, once per browser session (about 1.6 s, tap to skip). Brand v2 version of the
 * handoff's 06_Motion "Masa7a Loading Screen": the Opening mark is the loader, a mint stroke
 * chases around the room and the Aurora dot pulses at the opening, on the Mint Glow background.
 * Pure CSS animation (styles/index.css, `.splash-*`), no external assets, works offline.
 */

const SHOWN_KEY = 'masa7a-splash-shown'
const SHOW_MS = 1600
const FADE_MS = 400
const ROOM = 'M60 22H32a10 10 0 0 0-10 10v36a10 10 0 0 0 10 10h36a10 10 0 0 0 10-10V40'

function alreadyShown(): boolean {
  // Automated runs (npm run screenshots / rehearse) skip the splash so it never covers a click.
  if (navigator.webdriver) return true
  try {
    return sessionStorage.getItem(SHOWN_KEY) === '1'
  } catch {
    return false
  }
}

export default function Splash() {
  const [phase, setPhase] = useState<'on' | 'fading' | 'off'>(() => (alreadyShown() ? 'off' : 'on'))

  useEffect(() => {
    if (phase !== 'on') return
    try {
      sessionStorage.setItem(SHOWN_KEY, '1')
    } catch {
      // Storage blocked: the splash shows on every load, which is harmless.
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t = setTimeout(() => setPhase('fading'), reduced ? 600 : SHOW_MS)
    return () => clearTimeout(t)
  }, [phase])

  useEffect(() => {
    if (phase !== 'fading') return
    const t = setTimeout(() => setPhase('off'), FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  if (phase === 'off') return null
  return (
    <div
      role="status"
      aria-label="Loading Masa7a"
      onClick={() => setPhase('fading')}
      className={`splash fixed inset-0 z-[100] grid place-items-center ${phase === 'fading' ? 'splash-out' : ''}`}
    >
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 100 100" fill="none" className="size-32 overflow-visible md:size-40" aria-hidden="true">
          <defs>
            <linearGradient id="splash-aurora" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--sr-mint)' }} />
              <stop offset="1" style={{ stopColor: 'var(--sr-cyan)' }} />
            </linearGradient>
          </defs>
          <path d={ROOM} className="stroke-on-accent" strokeOpacity=".14" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
          <path d={ROOM} pathLength={100} className="splash-comet" stroke="url(#splash-aurora)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="78" cy="22" r="8.25" className="splash-ring stroke-mint" strokeWidth="2" />
          <circle cx="78" cy="22" r="8.25" className="splash-dot" fill="url(#splash-aurora)" />
        </svg>
        <p className="mt-10 text-[17px] font-medium text-paper/75">Loading your space<span className="splash-dots" /></p>
      </div>
      <p className="absolute bottom-10 left-1/2 -translate-x-1/2 font-display text-[26px] font-bold tracking-[-0.035em] text-paper/55">Masa7a</p>
    </div>
  )
}
