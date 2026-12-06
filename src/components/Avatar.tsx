/**
 * Illustrated profile picture for the made-up people in the demo (reviewers and owners). Drawn in
 * code, no photos and no AI (4 Dec, Baraa): men in a ghutra or shemagh with an agal, women in a
 * hijab. The look (skin tone, colours, beard) comes from the seed, so one person always looks the
 * same. `kind="initials"` is the plain fallback for someone with no picture.
 */
export type Gender = 'male' | 'female'

const SKIN = ['#E9BF9B', '#D7A47F', '#C38B65', '#A9714E']
const BG = ['#DDF3EC', '#E6EAF7', '#F6E7D8', '#EAE3F4', '#E2F0F7', '#F3E3E6']
const HIJAB = ['#2B2D42', '#6B4E71', '#3E5C76', '#8C6A5A', '#4A6B5A', '#7A3B4B']

/**
 * Up to two initials for a name, skipping the article Al / Al- (one rule for every avatar: the inbox,
 * the thread, the pass and the Ask sheet). "Majed Al-Qahtani" → "MQ", "Qahwat Al Saha Cart" → "QS",
 * "Dana Print House" → "DP".
 */
export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((w) => w && w.toLowerCase() !== 'al')
      .map((w) => w.replace(/^Al-/i, ''))
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') ||
    name.trim()[0]?.toUpperCase() ||
    '?'
  )
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export default function Avatar({ seed, gender, name, size = 40, kind = 'picture', className = '' }: {
  seed: string
  gender: Gender
  /** For the accessible name and the initials. */
  name: string
  size?: number
  kind?: 'picture' | 'initials'
  className?: string
}) {
  const h = hash(seed)
  const bg = BG[h % BG.length]
  if (kind === 'initials') {
    const initials = initialsOf(name)
    return (
      <span
        role="img"
        aria-label={name}
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold ${className}`}
        // Deep Ink on a pale tint in BOTH themes (UI-9): inline, so no theme class can turn it
        // white. Every BG tint gives at least 12:1 with #0B1240.
        style={{ width: size, height: size, background: bg, color: '#0B1240', fontSize: size * 0.38 }}
      >
        {initials}
      </span>
    )
  }
  const skin = SKIN[(h >> 3) % SKIN.length]
  const id = `av${h.toString(36)}`
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={name} className={`shrink-0 rounded-full ${className}`}>
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
        <pattern id={`${id}p`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#FBFAF7" />
          <path d="M0 2h4M2 0v4" stroke="#C8343F" strokeWidth="1.1" />
        </pattern>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="64" height="64" fill={bg} />
        {gender === 'male' ? <Man h={h} skin={skin} pattern={`url(#${id}p)`} /> : <Woman h={h} skin={skin} />}
      </g>
    </svg>
  )
}

function Face({ skin, rx = 8.6, ry = 10.6 }: { skin: string; rx?: number; ry?: number }) {
  return (
    <>
      <ellipse cx="32" cy="31" rx={rx} ry={ry} fill={skin} />
      <circle cx="28.6" cy="30" r="1.05" fill="#2A211C" />
      <circle cx="35.4" cy="30" r="1.05" fill="#2A211C" />
      <path d="M26.6 26.9q2-1.1 4 0M33.4 26.9q2-1.1 4 0" fill="none" stroke="#2A211C" strokeWidth="0.9" strokeLinecap="round" />
    </>
  )
}

function Man({ h, skin, pattern }: { h: number; skin: string; pattern: string }) {
  const shemagh = (h >> 5) % 3 === 0
  const beard = (h >> 7) % 4 !== 0
  const cloth = shemagh ? pattern : '#FBFAF7'
  return (
    <>
      {/* thobe */}
      <path d="M6 64c2-11 12-16 26-16s24 5 26 16z" fill="#F4F3EE" />
      <path d="M32 48v9" stroke="#D9D6CC" strokeWidth="1.2" />
      <rect x="28" y="38" width="8" height="10" fill={skin} />
      {/* ghutra falling to the shoulders */}
      <path d="M14 52C12 33 18 14 32 14s20 19 18 38l-8-2-1-19H23l-1 19z" fill={cloth} stroke="#E2DED3" strokeWidth="0.6" />
      <Face skin={skin} />
      {beard && <path d="M23.6 33c1 9.6 15.8 9.6 16.8 0-2 4.6-4.6 6.2-8.4 6.2S25.6 37.6 23.6 33z" fill="#2A211C" />}
      <path d="M29.2 35.6q2.8 1.6 5.6 0" fill="none" stroke={beard ? '#F4F3EE' : '#7A4A3A'} strokeWidth="0.9" strokeLinecap="round" />
      {/* ghutra over the forehead, then the agal */}
      <path d="M21.4 26.4C22 18.6 26.6 15.6 32 15.6s10 3 10.6 10.8C39.4 23 35.8 22 32 22s-7.4 1-10.6 4.4z" fill={cloth} />
      <ellipse cx="32" cy="17.6" rx="11.6" ry="2.6" fill="none" stroke="#1F1F24" strokeWidth="1.9" />
    </>
  )
}

function Woman({ h, skin }: { h: number; skin: string }) {
  const hijab = HIJAB[(h >> 5) % HIJAB.length]
  return (
    <>
      {/* abaya */}
      <path d="M5 64c2-12 13-17 27-17s25 5 27 17z" fill="#24242B" />
      {/* hijab around the face and over the shoulders */}
      <path d="M13 54C10 32 17 13 32 13s22 19 19 41c-5 4-33 4-38 0z" fill={hijab} />
      <ellipse cx="32" cy="31.4" rx="10.2" ry="12.4" fill={hijab} stroke="#000" strokeOpacity="0.12" strokeWidth="1.4" />
      <Face skin={skin} rx={8.2} ry={10.2} />
      <circle cx="27" cy="34" r="1.7" fill="#E58B8B" opacity="0.35" />
      <circle cx="37" cy="34" r="1.7" fill="#E58B8B" opacity="0.35" />
      <path d="M29.2 35.8q2.8 1.7 5.6 0" fill="none" stroke="#7A4A3A" strokeWidth="0.9" strokeLinecap="round" />
    </>
  )
}
