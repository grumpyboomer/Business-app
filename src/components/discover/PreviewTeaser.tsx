import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { EVENT_TYPE_LABEL } from '../../config/business'
import { getSpace } from '../../data/spaces'
import { heroShot, withArticle } from '../../lib/photos'
import AiTag, { PreviewBadge } from '../ai/AiTag'
import SpaceImage from '../SpaceImage'
import { useReduceMotion } from '../shell/ReduceMotion'
import SegmentedControl from '../ui/SegmentedControl'
import Sparkle from '../ai/Sparkle'

/**
 * The AI set-up preview teaser on Explore (DECISION-BRIEF §3 c). The Empty | Set up segmented
 * control is the main, accessible control. Once the card scrolls into view it switches to Set up
 * by itself, one time, after 2 s (not under Reduce motion). The preview is a pre-made AI image:
 * it carries the burned-in "AI preview" watermark and the "not a photo" label.
 */
const SPACE_ID = 'rakah-warehouse'

export default function PreviewTeaser() {
  const space = getSpace(SPACE_ID)
  const reduced = useReduceMotion()
  const [view, setView] = useState<'empty' | 'setup'>('empty')
  const touched = useRef(false)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || reduced) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !timer) {
          timer = setTimeout(() => !touched.current && setView('setup'), 2000)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimeout(timer)
    }
  }, [reduced])

  if (!space) return null
  const shot = heroShot(space, 'product-launch')
  const event = shot.event ? EVENT_TYPE_LABEL[shot.event].toLowerCase() : 'an event'

  return (
    <section ref={ref} aria-labelledby="teaser-title" className="card overflow-hidden">
      <div className="p-4 pb-3">
        <AiTag>
          <span className="label">Set-up preview</span>
        </AiTag>
        <h2 id="teaser-title" className="mt-2 font-display text-[22px] font-semibold leading-7 text-ink">
          See an empty space set up for your event
        </h2>
        <p className="mt-1 text-[15px] leading-5 text-slate">
          {space.name} set up for {withArticle(event)}: a pre-made <Sparkle /> picture. The room comes from the space's photo; furniture, decor, lighting and guests are imagined.
        </p>
      </div>
      <div className="relative aspect-[4/3] bg-deep">
        <SpaceImage space={space} kind="empty" angle={shot.angle} lazy className="absolute inset-0 h-full w-full" />
        <AnimatePresence initial={false}>
          {view === 'setup' && (
            <motion.div
              key="setup"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.15 : 0.5, ease: 'easeInOut' }}
            >
              <SpaceImage space={space} kind="preview" angle={shot.angle} event={shot.event} lazy className="absolute inset-0 h-full w-full" />
            </motion.div>
          )}
        </AnimatePresence>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {view === 'setup' && <PreviewBadge className="shadow-1" />}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <SegmentedControl
          label="Preview"
          options={[
            { value: 'empty', label: 'Empty' },
            { value: 'setup', label: 'Set up' },
          ]}
          value={view}
          onChange={(v) => {
            touched.current = true
            setView(v)
          }}
          className="flex-1"
        />
        <Link to={`/space/${space.id}`} className="focus-ring inline-flex min-h-11 items-center rounded-full px-1 text-[15px] font-semibold text-accent">
          Try it on a space
        </Link>
      </div>
    </section>
  )
}
