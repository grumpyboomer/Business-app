/**
 * One emoji character beside a text label (see lib/emoji.ts for the vocabulary and the rules).
 * Decorative by default: hidden from VoiceOver, so the text next to it is read once.
 * Give `label` only when the emoji stands for something the text does not say.
 * Pages never type emoji characters themselves; they pass one from lib/emoji.ts.
 */
export default function Emoji({ char, label, size = 'text', className = '' }: { char?: string; label?: string; size?: 'text' | 'pill' | 'hero'; className?: string }) {
  if (!char) return null
  const sizing = size === 'hero' ? 'text-[48px] leading-none' : 'text-[1.1em] leading-none me-[0.3em]'
  return (
    <span
      className={`emoji inline-block shrink-0 align-[-0.1em] [font-family:'Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif] ${sizing} ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {char}
    </span>
  )
}
