import type { CSSProperties, ReactNode } from 'react'

export type SkeletonShape = 'line' | 'card' | 'photo' | 'circle'

const SHAPE: Record<SkeletonShape, string> = {
  line: 'h-4 rounded-full',
  card: 'h-[168px] rounded-card',
  photo: 'aspect-[4/3] rounded-card',
  circle: 'size-11 shrink-0 rounded-full',
}

/**
 * A placeholder block in the shape of what is loading (UI-11, P1-7; NN/g: skeletons for page
 * loads under 10 s, a spinner only inside a button). The shimmer lives in styles/motion.css: it
 * moves by transform only and is static under Reduce motion. Always hidden from VoiceOver: wrap a
 * region's skeletons in one <SkeletonGroup>, which says "Loading" once.
 *
 *   <SkeletonGroup><Skeleton shape="photo" /><Skeleton shape="line" width="60%" /></SkeletonGroup>
 */
export default function Skeleton({ shape = 'line', width, height, className = '' }: { shape?: SkeletonShape; width?: CSSProperties['width']; height?: CSSProperties['height']; className?: string }) {
  return <span aria-hidden="true" className={`skeleton block ${SHAPE[shape]} ${className}`} style={{ width, height }} />
}

/** One loading region: `role="status"` with a hidden "Loading" label (or yours), and its skeletons. */
export function SkeletonGroup({ label = 'Loading', children, className = '' }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={`flex flex-col gap-2 ${className}`}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
