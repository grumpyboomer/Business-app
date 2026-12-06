import { useId, type ReactNode } from 'react'

/**
 * The one line-icon set of the app (UI-6, 6 Dec). Every icon sits on a 24 × 24 grid, drawn with a
 * 2 px stroke, round caps and joins, in `currentColor`, so it matches the text next to it
 * (DM Sans 600 at 17 px). Icons are decoration: always `aria-hidden`; the button carries the label.
 *
 *   <Icon name="chevron-left" flipRtl />                 // 24 px outline
 *   <Icon name="heart" fill={saved} className="text-accent" />
 *   <Icon name="gear" size={20} />
 *
 * `fill` draws the solid form (heart, star, sparkle and the tab icons have one): the shape is
 * filled and its inner details are cut out, so it works on any background in both themes.
 * Icons without a solid form ignore `fill`. The paths are drawn for Masa7a (no icon library).
 */
export type IconName =
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'close'
  | 'check'
  | 'plus'
  | 'minus'
  | 'heart'
  | 'share'
  | 'calendar'
  | 'clock'
  | 'pin'
  | 'map'
  | 'list'
  | 'search'
  | 'mic'
  | 'send'
  | 'info'
  | 'warning'
  | 'gear'
  | 'star'
  | 'people'
  | 'sparkle'
  // Chat (UI-C4, 5 Dec): masked call, private-chat note, Translate, new message.
  | 'phone'
  | 'lock'
  | 'globe'
  | 'compose'
  // Tab bar shapes (TabBar can swap its inline paths for these).
  | 'compass'
  | 'ticket'
  | 'chat'
  | 'person'
  | 'home'
  | 'grid'
  | 'inbox'
  | 'chart'
  | 'receipt'
  | 'box'

interface IconDef {
  /** The outline drawing (stroked). */
  line: ReactNode
  /** Solid form: `shape` is filled, `cut` is knocked out of it. */
  solid?: { shape: ReactNode; cut?: ReactNode }
}

/** A closed gear outline: `teeth` flat-topped teeth between two radii. */
function gearPath(teeth = 8, outer = 9.6, inner = 7.2): string {
  const pts: string[] = []
  const step = (Math.PI * 2) / teeth
  const half = step * 0.22
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2
    const ring = [
      [inner, a - step / 2 + half * 0.6],
      [outer, a - half],
      [outer, a + half],
      [inner, a + step / 2 - half * 0.6],
    ] as const
    for (const [r, t] of ring) pts.push(`${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

/** A five-point star centred on the grid. */
function starPath(outer = 9.4, inner = 4.1, cy = 12.6): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const t = (i * Math.PI) / 5 - Math.PI / 2
    pts.push(`${(12 + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

const GEAR = gearPath()
const STAR = starPath()
const HEART = 'M12 20.2C7.1 16.9 3.6 13.5 3.6 9.6A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 8.4 2.4c0 3.9-3.5 7.3-8.4 10.6Z'
const SPARKLE = 'M12 3.2Q12.9 10.9 20.8 12 12.9 13.1 12 20.8 11.1 13.1 3.2 12 11.1 10.9 12 3.2Z'
const PIN = 'M12 21s-6.6-5.7-6.6-11.1a6.6 6.6 0 0 1 13.2 0C18.6 15.3 12 21 12 21Z'
const CHAT = 'M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3v-3H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z'
const TICKET = 'M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4V7.5Z'
const HOME = 'M4 11 12 4.5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1v-8Z'
const RECEIPT = 'M6 4.5h12a1 1 0 0 1 1 1v14l-2.5-1.5L14 19.5l-2-1.5-2 1.5-2.5-1.5L5 19.5v-14a1 1 0 0 1 1-1Z'
const BOX = 'M4.5 6.5 12 3l7.5 3.5v11L12 21l-7.5-3.5v-11Z'
const PERSON_HEAD = <circle cx="12" cy="8.5" r="3.8" />
const PERSON_BODY = 'M4.8 19.5c1.2-3.4 4-5 7.2-5s6 1.6 7.2 5'

const PHONE = 'M6 3.8h2.6a1 1 0 0 1 .95.68l1.1 3.3a1 1 0 0 1-.35 1.1L8.6 10a11.5 11.5 0 0 0 5.4 5.4l1.12-1.7a1 1 0 0 1 1.1-.35l3.3 1.1a1 1 0 0 1 .68.95V18a2.2 2.2 0 0 1-2.4 2.2A15.6 15.6 0 0 1 3.8 6.2 2.2 2.2 0 0 1 6 3.8Z'
const LOCK_BODY = <rect x="5" y="10.5" width="14" height="10" rx="2" />
const LOCK_SHACKLE = 'M8 10.5V7.8a4 4 0 0 1 8 0v2.7'
const GLOBE_LINES = 'M3.2 12h17.6M12 3c-2.5 2.6-3.7 5.6-3.7 9s1.2 6.4 3.7 9c2.5-2.6 3.7-5.6 3.7-9S14.5 5.6 12 3Z'
const COMPOSE_FRAME = 'M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13'
const COMPOSE_PEN = 'M17.4 4.1a1.9 1.9 0 0 1 2.7 2.7l-7.7 7.7-3.5.8.8-3.5 7.7-7.7Z'

const ICONS: Record<IconName, IconDef> = {
  'chevron-left': { line: <path d="M15 5 8 12l7 7" /> },
  'chevron-right': { line: <path d="m9 5 7 7-7 7" /> },
  'chevron-down': { line: <path d="m5 9 7 7 7-7" /> },
  close: { line: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /> },
  check: { line: <path d="M4.5 12.5l5 5 10-10.5" /> },
  plus: { line: <path d="M12 5v14M5 12h14" /> },
  minus: { line: <path d="M5 12h14" /> },
  heart: { line: <path d={HEART} />, solid: { shape: <path d={HEART} /> } },
  share: {
    line: <path d="M12 3.5v11M8 7.2l4-3.7 4 3.7M8.5 10H6.5A1.5 1.5 0 0 0 5 11.5v7.5A1.5 1.5 0 0 0 6.5 20.5h11A1.5 1.5 0 0 0 19 19v-7.5a1.5 1.5 0 0 0-1.5-1.5h-2" />,
  },
  calendar: {
    line: (
      <>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </>
    ),
  },
  clock: {
    line: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  pin: {
    line: (
      <>
        <path d={PIN} />
        <circle cx="12" cy="10" r="2.4" />
      </>
    ),
    solid: { shape: <path d={PIN} />, cut: <circle cx="12" cy="10" r="2.4" /> },
  },
  map: { line: <path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2-6-2ZM9 4.5v13M15 6.5v13" /> },
  list: { line: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" /> },
  search: {
    line: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-4.2-4.2" />
      </>
    ),
  },
  mic: {
    line: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      </>
    ),
  },
  send: { line: <path d="M20.5 3.5 3.5 10.6l6.8 3.1 3.1 6.8 7.1-17ZM10.3 13.7l10.2-10.2" /> },
  info: {
    line: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5.5M12 7.6h.01" />
      </>
    ),
  },
  warning: { line: <path d="M12 4 2.9 19.5h18.2L12 4ZM12 10v4.5M12 17h.01" /> },
  gear: {
    line: (
      <>
        <path d={GEAR} />
        <circle cx="12" cy="12" r="2.8" />
      </>
    ),
    solid: { shape: <path d={GEAR} />, cut: <circle cx="12" cy="12" r="2.8" /> },
  },
  star: { line: <path d={STAR} />, solid: { shape: <path d={STAR} /> } },
  people: {
    line: (
      <>
        <circle cx="9" cy="8.5" r="3.2" />
        <path d="M3 19.5c.8-3 3.2-4.6 6-4.6s5.2 1.6 6 4.6M15.6 5.5a3.2 3.2 0 0 1 0 6.1M17.6 14.9c1.8.5 3 1.9 3.4 4.6" />
      </>
    ),
  },
  sparkle: { line: <path d={SPARKLE} />, solid: { shape: <path d={SPARKLE} /> } },
  phone: { line: <path d={PHONE} />, solid: { shape: <path d={PHONE} /> } },
  lock: {
    line: (
      <>
        {LOCK_BODY}
        <path d={`${LOCK_SHACKLE}M12 14.5v2`} />
      </>
    ),
    solid: {
      shape: (
        <>
          {LOCK_BODY}
          <path d={LOCK_SHACKLE} fill="none" />
        </>
      ),
      cut: <path d="M12 14.5v2" />,
    },
  },
  globe: {
    line: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d={GLOBE_LINES} />
      </>
    ),
    solid: { shape: <circle cx="12" cy="12" r="9" />, cut: <path d={GLOBE_LINES} /> },
  },
  compose: {
    line: <path d={`${COMPOSE_FRAME}M${COMPOSE_PEN.slice(1)}`} />,
    solid: {
      shape: (
        <>
          <path d={COMPOSE_FRAME} fill="none" />
          <path d={COMPOSE_PEN} />
        </>
      ),
    },
  },
  compass: {
    line: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
      </>
    ),
    solid: { shape: <circle cx="12" cy="12" r="9" />, cut: <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /> },
  },
  ticket: {
    line: <path d={`${TICKET}M14 6v12`} />,
    solid: { shape: <path d={TICKET} />, cut: <path d="M14 8.5v7" strokeDasharray="1.5 2.5" /> },
  },
  chat: {
    line: (
      <>
        <path d={CHAT} />
        <path d="m12 8.5.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" fill="currentColor" stroke="none" />
      </>
    ),
    solid: { shape: <path d={CHAT} />, cut: <path d="m12 8.5.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" fill="black" stroke="none" /> },
  },
  person: {
    line: (
      <>
        {PERSON_HEAD}
        <path d={PERSON_BODY} />
      </>
    ),
    solid: {
      shape: (
        <>
          {PERSON_HEAD}
          <path d={`${PERSON_BODY}Z`} />
        </>
      ),
    },
  },
  home: { line: <path d={HOME} />, solid: { shape: <path d={HOME} /> } },
  grid: {
    line: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.6" />
        <rect x="13" y="4" width="7" height="7" rx="1.6" />
        <rect x="4" y="13" width="7" height="7" rx="1.6" />
        <rect x="13" y="13" width="7" height="7" rx="1.6" />
      </>
    ),
    solid: {
      shape: (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1.6" />
          <rect x="13" y="4" width="7" height="7" rx="1.6" />
          <rect x="4" y="13" width="7" height="7" rx="1.6" />
          <rect x="13" y="13" width="7" height="7" rx="1.6" />
        </>
      ),
      cut: <path d="M12 2v20M2 12h20" />,
    },
  },
  inbox: {
    line: (
      <>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M9 15l2 2 4-4" />
      </>
    ),
    solid: { shape: <rect x="4" y="5.5" width="16" height="14.5" rx="2" />, cut: <path d="M9 14.5l2 2 4-4" /> },
  },
  chart: { line: <path d="M4.5 19.5h15M7 16v-4M12 16V8M17 16v-6.5" /> },
  receipt: {
    line: <path d={`${RECEIPT}M9 9h6M9 12.5h6`} />,
    solid: { shape: <path d={RECEIPT} />, cut: <path d="M9 9h6M9 12.5h6" /> },
  },
  box: {
    line: <path d={`${BOX}M4.5 6.5 12 10l7.5-3.5M12 10v11`} />,
    solid: { shape: <path d={BOX} />, cut: <path d="M4.5 6.5 12 10l7.5-3.5M12 10v11" /> },
  },
}

export const ICON_NAMES = Object.keys(ICONS) as IconName[]

export default function Icon({
  name,
  size = 24,
  fill = false,
  flipRtl = false,
  className = '',
}: {
  name: IconName
  /** 16, 20, 24 (default) or 28; the tab bar uses 26. */
  size?: number
  /** Solid form, for selection (saved heart, rated star, the selected tab). */
  fill?: boolean
  /** Mirror under dir="rtl" (chevrons and other arrows). */
  flipRtl?: boolean
  className?: string
}) {
  const maskId = `ic${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const def = ICONS[name]
  const solid = fill ? def.solid : undefined
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${flipRtl ? 'rtl:-scale-x-100' : ''} ${className}`}
    >
      {solid ? (
        <>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <g fill="white" stroke="white">
              {solid.shape}
            </g>
            {solid.cut && (
              <g fill="none" stroke="black">
                {solid.cut}
              </g>
            )}
          </mask>
          <rect width="24" height="24" fill="currentColor" stroke="none" mask={`url(#${maskId})`} />
        </>
      ) : (
        def.line
      )}
    </svg>
  )
}
