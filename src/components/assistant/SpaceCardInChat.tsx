import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { getSpace } from '../../data/spaces'
import { press, spring } from '../../lib/motion'
import SpaceImage from '../SpaceImage'

/**
 * An example space inside the chat. Tapping it opens the space page with the shared-photo
 * morph: the photo carries layoutId `space-photo-<id>`, the same as the space-page hero
 * (docs/iphone/OWNERSHIP.md), and the push uses `{ state: { morph: true } }`.
 */
export default function SpaceCardInChat({ card }: { card: { id: string; name: string; detail: string } }) {
  const navigate = useNavigate()
  const space = getSpace(card.id)
  if (!space) return null
  return (
    <motion.button
      type="button"
      onClick={() => navigate(`/space/${space.id}`, { state: { morph: true } })}
      whileTap={press}
      transition={spring.snappy}
      className="focus-ring flex w-full items-stretch gap-3 overflow-hidden rounded-[16px] border border-line bg-cloud p-1.5 text-left"
      dir="ltr"
      aria-label={`${card.name}. ${card.detail}. Open the space page.`}
    >
      <motion.div layoutId={`space-photo-${space.id}`} className="relative size-[76px] shrink-0 overflow-hidden rounded-[12px] bg-line">
        <SpaceImage space={space} kind="empty" compact lazy className="h-full w-full" />
      </motion.div>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-1 pr-2">
        <span className="text-[15px] font-semibold leading-5 text-ink">{card.name}</span>
        <span className="text-[13px] leading-[18px] text-slate">{card.detail}</span>
      </span>
    </motion.button>
  )
}
