import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Space } from '../../../data/types'

/**
 * The offline fallback (spec AC3): our own simplified drawing of the Eastern Province coast, shown
 * when map tiles cannot load (no network, blocked Wi-Fi). Not to scale. Pins sit in the drawing's
 * own coordinates, so they stay on the right district at every screen size (the old version placed
 * them by percentage and drifted off the coast on wide phones).
 */

const W = 390
const H = 640

/** Approximate district positions in the 390 × 640 drawing. */
const PIN: Record<string, [number, number]> = {
  'Al Shati': [214, 108],
  'Old Dammam': [184, 150],
  '2nd Industrial City': [112, 214],
  // Al Khobar's five are spaced so their pins never overlap (≥ 44 units apart where they share a column).
  'Al Doha': [262, 226],
  'Al Rakah': [212, 262],
  'Al Aqrabiyah': [218, 306],
  'Al Corniche': [280, 332],
  'King Fahd Road': [226, 356],
  'Al Yarmouk': [220, 404],
  // The 3 studios (6 Dec) share this district: each extra space in a district sits 34 units higher, so they don't cover each other.
  'Al Khobar Al Shamaliyah': [292, 292],
  'Dhahran outskirts': [128, 330],
  'Half Moon Bay': [196, 520],
}

const COAST =
  'M232 0 C238 60 246 110 262 160 C276 205 300 225 310 262 C318 296 300 318 292 346 C282 384 262 410 246 446 C232 478 226 492 214 500 C204 508 198 520 204 536 C212 556 236 572 240 600 L238 640 L0 640 L0 0 Z'

export default function OfflineDrawing({ spaces, hidden, renderPin, onBackgroundTap, topInset }: { spaces: Space[]; hidden: ReadonlySet<string>; renderPin: (s: Space) => ReactNode; onBackgroundTap: () => void; topInset: number }) {
  const box = useRef<HTMLDivElement>(null)
  // "xMidYMin slice": scale to cover, centred across, pinned to the top, then pushed below the chips.
  const [fit, setFit] = useState({ k: 1, dx: 0 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const k = Math.max(el.clientWidth / W, (el.clientHeight - topInset) / H)
      setFit({ k, dx: (el.clientWidth - W * k) / 2 })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [topInset])

  return (
    <div ref={box} className="d-map-water-bg absolute inset-0 overflow-hidden" onClick={(e) => e.target === e.currentTarget && onBackgroundTap()}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * fit.k}
        height={H * fit.k}
        className="absolute"
        style={{ left: fit.dx, top: topInset }}
        role="img"
        aria-label="Simplified drawing of Dammam, Al Khobar and Dhahran, not to scale"
        onClick={onBackgroundTap}
      >
        <rect x={-W} y={-H} width={W * 3} height={H * 3} className="d-map-water" />
        <path d={COAST} className="d-map-land" />
        <path d="M40 120 C120 170 170 200 230 300 M120 330 L280 330 M96 230 C150 300 190 420 200 520" className="d-map-road" />
        <text x="118" y="132" className="d-map-label">
          Dammam
        </text>
        <text x="62" y="296" className="d-map-label">
          Dhahran
        </text>
        <text x="146" y="434" className="d-map-label">
          Al Khobar
        </text>
        <text x="330" y="420" textAnchor="middle" className="d-map-label">
          <tspan x="330">Arabian</tspan>
          <tspan x="330" dy="14">
            Gulf
          </tspan>
        </text>
        <text x="120" y="560" className="d-map-label">
          Half Moon Bay
        </text>
      </svg>
      <ul aria-label="Spaces on the drawing" className="contents">
        {spaces.map((s) => {
          const [x, y0] = PIN[s.district] ?? [200, 320]
          const y = y0 - 34 * spaces.filter((o) => o.district === s.district).indexOf(s)
          const off = hidden.has(s.id)
          return (
            <li
              key={s.id}
              aria-hidden={off}
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200"
              style={{ left: fit.dx + x * fit.k, top: topInset + y * fit.k, opacity: off ? 0 : 1, pointerEvents: off ? 'none' : undefined }}
            >
              {renderPin(s)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
