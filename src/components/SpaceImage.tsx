import { useState } from 'react'
import { EVENT_TYPE_LABEL, SPACE_TYPE_LABEL, type EventType } from '../config/business'
import type { AngleNumber, Space } from '../data/types'
import { emptyPhotoPath, getAngle, previewPath } from '../lib/photos'
import Sparkle from './ai/Sparkle'

/**
 * One prepared image of a space at one camera angle, or a calm "photos coming soon" tile when the
 * space has no image for it yet (see lib/photos.ts for the file names).
 *   empty   → the space as it is today (AI-generated image)
 *   preview → the same angle set up for an event: an AI set-up preview, never presented as a photo.
 *             The image always carries an "AI preview" watermark; the caller adds the AI tag label.
 */
export default function SpaceImage({
  space,
  kind,
  angle,
  event = null,
  className = '',
  compact = false,
  labelAt = 'center',
  lazy = false,
  mark = true,
}: {
  space: Space
  kind: 'empty' | 'preview'
  /** Camera angle (1–4); defaults to the space's hero angle. */
  angle?: AngleNumber
  /** For previews: which event the space is set up for. */
  event?: EventType | null
  className?: string
  /** Small label for cards and thumbnails. */
  compact?: boolean
  /** Where the no-photo label sits, so it doesn't collide with text laid over the image. */
  labelAt?: 'center' | 'right'
  lazy?: boolean
  /** Previews: show the sparkle "preview" mark. Off only where the screen already labels it (the space page hero, whose "✦ Set-up" toggle says what is shown). */
  mark?: boolean
}) {
  const n = angle ?? space.heroAngle ?? 1
  const a = getAngle(space, n)
  const previewAlt = event ? a?.previews[event] : undefined
  const src = kind === 'empty' ? emptyPhotoPath(space, n) : previewPath(space, event, n)
  const alt =
    kind === 'empty'
      ? (a?.alt ?? `${space.name}, the empty ${SPACE_TYPE_LABEL[space.type].toLowerCase()}`)
      : (previewAlt ?? `AI set-up preview of ${space.name} set up for ${event ? `a ${EVENT_TYPE_LABEL[event].toLowerCase()}` : 'an event'}, not a photo`)
  const declared = kind === 'empty' ? Boolean(a) : Boolean(previewAlt)
  const [missingSrc, setMissingSrc] = useState<string | null>(null)

  if (declared && missingSrc !== src) {
    const img = (cls: string) => (
      <img src={src} alt={alt} loading={lazy ? 'lazy' : 'eager'} decoding="async" onError={() => setMissingSrc(src)} className={`object-cover ${cls}`} />
    )
    if (kind === 'empty') return img(className)
    // Every generated preview carries a visible sparkle "preview" watermark (legal check, SDAIA guidance).
    return (
      <div className={`relative overflow-hidden ${className}`}>
        {img('h-full w-full')}
        {mark && <span aria-hidden className={`pointer-events-none absolute bottom-2 right-2 rounded-full bg-deep/65 font-semibold uppercase tracking-[0.08em] text-paper backdrop-blur-sm ${compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px] md:bottom-4 md:right-4'}`}>
          <Sparkle className="mr-1" />preview
        </span>}
      </div>
    )
  }

  // No image yet (a few spaces still wait for their photos): a calm tile with a building icon,
  // never the word "placeholder", so the screen still looks finished.
  return (
    <div
      role="img"
      aria-label={`${alt}. Photos coming soon.`}
      className={`${kind === 'empty' ? 'e-ph-empty' : 'e-ph-preview'} flex ${labelAt === 'right' ? 'items-start justify-end' : 'items-center justify-center'} ${className}`}
    >
      <div className={`flex flex-col items-center text-on-accent/80 ${compact ? 'p-2' : labelAt === 'right' ? 'px-5 pt-6' : 'p-8'}`}>
        <svg width={compact ? 26 : 40} height={compact ? 26 : 40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 20V9l9-5 9 5v11" />
          <path d="M7 20v-7h10v7M3 20h18" />
        </svg>
        {!compact && <p className="mt-2 text-[13px] font-semibold">Photos coming soon</p>}
      </div>
    </div>
  )
}
