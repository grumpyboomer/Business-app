import { Fragment } from 'react'

/**
 * The sparkle that stands for "AI" everywhere on screen (4 Dec: Baraa asked for the icon in place of
 * the word). Screen readers still hear "AI": the icon carries it as its accessible name.
 * Same 4-point shape as the Banner's 'ai' icon.
 */
export const SPARKLE_PATH = 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z'

export default function Sparkle({ className = '', size = '1.05em', label = 'AI' }: { className?: string; size?: string | number; label?: string | null }) {
  return (
    <svg
      viewBox="4 2 16 16"
      width={size}
      height={size}
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={SPARKLE_PATH} fill="currentColor" />
    </svg>
  )
}

/** The sparkle as an HTML string, for DOM built outside React (the 360 viewer's hotspots). */
export const SPARKLE_SVG = `<svg viewBox="4 2 16 16" width="1.05em" height="1.05em" role="img" aria-label="AI" style="display:inline-block;vertical-align:-0.14em"><path d="${SPARKLE_PATH}" fill="currentColor"/></svg>`

/**
 * Renders a plain string with every "AI" word (and any "✦") shown as the sparkle.
 * "AI-made" becomes "✦ made". Use it where a string from data or a helper is shown on screen;
 * keep the plain string for aria-labels and alt text.
 */
export function SparkleText({ text }: { text: string }) {
  const parts = text.split(/(\bAI-made\b|\bAI\b|✦)/)
  return (
    <>
      {parts.map((p, i) =>
        p === 'AI' || p === '✦' ? <Sparkle key={i} /> : p === 'AI-made' ? <Fragment key={i}><Sparkle /> made</Fragment> : p ? <Fragment key={i}>{p}</Fragment> : null,
      )}
    </>
  )
}
