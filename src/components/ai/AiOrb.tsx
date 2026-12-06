/**
 * The one AI look: an Aurora orb (conic Mint → Cyan, soft blur). 28 px at rest, 64 px while
 * "listening". It glows and breathes ONLY while `working`, and the breathing stops by itself
 * after 4.5 s (WCAG 2.2.2: no loop over 5 s). Static under Reduce motion. Pure CSS, no Lottie.
 *
 * It is decoration: give the surrounding UI the words ("Checking 11 example spaces").
 */
export default function AiOrb({
  working = false,
  size = 'rest',
  className = '',
}: {
  working?: boolean
  /** 'rest' 28 px, 'listening' 64 px, or a pixel size. */
  size?: 'rest' | 'listening' | number
  className?: string
}) {
  const px = size === 'rest' ? 28 : size === 'listening' ? 64 : size
  return (
    <span
      aria-hidden="true"
      className={`ai-orb ${working ? 'ai-orb-working' : ''} ${className}`}
      style={{ width: px, height: px }}
    />
  )
}
