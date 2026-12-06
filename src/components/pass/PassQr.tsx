import { generate, correction } from 'lean-qr'
import { toSvgPath } from 'lean-qr/extras/svg'
import { useMemo } from 'react'

/**
 * A real, scannable QR made offline with lean-qr. Its text is the honest demo payload
 * (ends in NOT VALID FOR ENTRY). Deep Ink modules on pure white, with a quiet zone.
 */
export default function PassQr({ text, className = '', label }: { text: string; className?: string; label: string }) {
  const { path, size } = useMemo(() => {
    const code = generate(text, { minCorrectionLevel: correction.M })
    return { path: toSvgPath(code), size: code.size }
  }, [text])
  return (
    <svg viewBox={`-3 -3 ${size + 6} ${size + 6}`} className={className} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-3" y="-3" width={size + 6} height={size + 6} fill="var(--sr-white)" />
      <path d={path} fill="var(--sr-ink)" />
    </svg>
  )
}
