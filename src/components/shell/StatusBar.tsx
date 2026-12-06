import { useEffect, useState } from 'react'

/**
 * Fake iOS status bar, drawn only inside the laptop PhoneFrame (a real phone draws its own).
 * Time on the left ear, signal / Wi-Fi / battery drawn by us on the right ear. Generic glyphs,
 * no Apple artwork.
 */
export default function StatusBar() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: false })
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[70] flex h-[47px] items-center justify-between px-[34px] pt-1 text-ink">
      <span className="w-[72px] text-center font-body text-[16px] font-semibold tracking-[-0.01em]">{time}</span>
      <span className="flex w-[72px] items-center justify-center gap-[5px]">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.6 8.6 0 0 1 6-2.4Zm0 3.4c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 3.8a7 7 0 0 0-4.8 1.9L4.4 7A5.2 5.2 0 0 1 8 5.6ZM8 9 6 11l2 1 2-1-2-2Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="18" height="9" rx="2" fill="currentColor" />
          <path d="M25 4.5v4a2 2 0 0 0 0-4Z" fill="currentColor" opacity=".45" />
        </svg>
      </span>
    </div>
  )
}
