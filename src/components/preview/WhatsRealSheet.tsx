import AiTag from '../ai/AiTag'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Sparkle from '../ai/Sparkle'

/**
 * "About this preview" (D §5.2 C4): what is real and what is imagined in an AI set-up preview,
 * opened from the AI tag on the image. Progressive disclosure in the spirit of C2PA labels.
 */
export default function WhatsRealSheet({ open, onClose, onSeeEmpty }: { open: boolean; onClose: () => void; onSeeEmpty: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="About this preview"
      accessory={<AiTag />}
      footer={<Button variant="secondary" block onClick={onSeeEmpty}>See the empty photo</Button>}
    >
      <dl className="space-y-4 pb-2 text-[16px]">
        <div>
          <dt className="label">Real</dt>
          <dd className="mt-1">The room, its size, windows and walls, from the photos of the space.</dd>
        </div>
        <div>
          <dt className="label">Imagined</dt>
          <dd className="mt-1">Furniture, decor, lighting and guests, made in advance as a <Sparkle /> concept for this alpha. Nothing is generated live.</dd>
        </div>
        <div>
          <dt className="label">Not a promise</dt>
          <dd className="mt-1">It shows an idea, not what the owner provides. Add-ons are chosen at booking.</dd>
        </div>
      </dl>
      <p className="mt-4 rounded-chip bg-sky-tint px-4 py-3 text-[14px]">Every preview carries a <Sparkle /> preview watermark, also when you share it.</p>
    </Sheet>
  )
}
