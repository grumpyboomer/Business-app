import { useState } from 'react'
import type { Participant } from '../../lib/chat/types'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Icon from '../ui/Icon'

/**
 * Masked call (CH-C, PM-HANDOFF §2.3 rule 6). Real numbers are never shown: both sides see a
 * Masa7a relay number that stays the same for one person. Demo: no call is placed.
 */
export default function CallSheet({ open, onClose, person }: { open: boolean; onClose: () => void; person: Participant }) {
  const [calling, setCalling] = useState(false)
  const first = person.name.split(' ')[0]
  const close = () => {
    setCalling(false)
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={close}
      title={`Call ${first}`}
      footer={
        calling ? (
          <Button variant="secondary" block onClick={close}>End call</Button>
        ) : (
          <Button variant="primary" block onClick={() => setCalling(true)}>
            <Icon name="phone" size={20} />
            Call through Masa7a
          </Button>
        )
      }
    >
      <div className="space-y-3 pb-3" aria-live="polite">
        <div className="rounded-card border border-line bg-white p-4">
          <p className="label">{person.name}</p>
          <p className="mt-1 font-display text-[24px] font-semibold tabular-nums"><bdi>{maskedNumber(person.id)}</bdi></p>
          <p className="mt-1 text-[15px] text-slate">{calling ? `Connecting you to ${first} (demo, no call is placed)` : 'A Masa7a relay number, not a real phone number'}</p>
        </div>
        <p className="flex gap-2 text-[15px] text-slate">
          <Icon name="lock" size={18} className="mt-0.5 shrink-0" />
          Calls go through Masa7a, so nobody sees your number and you never see theirs.
        </p>
      </div>
    </Sheet>
  )
}

/** A made-up, masked number that stays the same for one person (same rule as VendorOrderDetail). */
export function maskedNumber(seed: string): string {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 100
  return `+966 5• ••• ••${String(h).padStart(2, '0')}`
}
