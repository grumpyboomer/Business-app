import type { HTMLAttributes } from 'react'

/**
 * A Liquid Glass surface (blur + saturate + highlight + hairline; styles/motion.css `glass`).
 * Blur is expensive on iPhone: keep at most two glass layers on screen (tab bar + nav bar),
 * never on list cards, and never animate the blur radius.
 */
export default function GlassSurface({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass ${className}`} {...rest} />
}
