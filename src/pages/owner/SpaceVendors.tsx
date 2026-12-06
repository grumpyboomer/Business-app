import { Navigate, useParams } from 'react-router-dom'
import { Group, OwnerPage, chipClass } from '../../components/owner/OwnerUi'
import { usePageChrome } from '../../components/shell/PageChrome'
import Emoji from '../../components/ui/Emoji'
import Stepper from '../../components/ui/Stepper'
import { getSpace } from '../../data/spaces'
import { APPROVAL_LABEL, POLICY_LABEL, effectiveRules } from '../../data/spaceRules'
import type { SpaceRuleEdit, VendorApproval, VendorPolicy } from '../../data/vendorTypes'
import { ACCESS_EMOJI } from '../../lib/emoji'
import { useJourney } from '../../state/JourneyContext'

/**
 * Vendors and access (/owner/spaces/:id/vendors): who may bring services into the space, whether
 * each visit needs the owner's yes, and how early vendors may arrive and how late they may stay.
 * Changes reach the renter's Plan sheet and new vendor orders at once.
 */

const SIGNAGE: Record<string, string> = {
  'freestanding-only': 'Free-standing signs only',
  'removable-tape-ok': 'Removable tape is fine',
  'fixings-ok': 'Wall fixings allowed',
}

/** Short chip labels (the long ones are in APPROVAL_LABEL). */
const APPROVAL_CHIP: Record<VendorApproval, string> = { 'auto-for-verified': 'Auto-approve verified', 'owner-approves-each': 'I approve each visit' }

const minutes = (m: number) => (m === 0 ? 'Inside the booked hours' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`)
/** Stepper value: always short so it fits beside the label at 375 px. */
const short = (m: number) => (m === 0 ? '0 min' : minutes(m))

export default function SpaceVendors() {
  const { id = '' } = useParams()
  const { state, dispatch } = useJourney()
  const space = getSpace(id)
  usePageChrome({ title: 'Vendors & access', tabBar: false })
  if (!space) return <Navigate to="/owner/spaces" replace />
  const rules = effectiveRules(id, state.vendor.ruleEdits[id])
  const edit = (patch: SpaceRuleEdit) => dispatch({ type: 'editSpaceRules', spaceId: id, patch })
  const closed = rules.vendorPolicy === 'no-outside-vendors'

  return (
    <section className="pb-8">
      <OwnerPage>
        <header className="px-5 pt-3">
          <p className="text-[15px] text-slate">{space.name}</p>
          <h1 className="font-display text-[28px] font-bold leading-8 text-ink">Vendors and access</h1>
          <p className="mt-1 text-[17px] leading-6 text-slate">Renters add services when they book. You decide who comes in and when.</p>
        </header>

        <Group title="Who can bring services" footer="Masa7a Essentials (furniture, lighting, AV, cleaning, security) is always allowed.">
          <div className="flex flex-wrap gap-2 p-4">
            {(Object.keys(POLICY_LABEL) as VendorPolicy[]).map((p) => (
              <button key={p} type="button" aria-pressed={rules.vendorPolicy === p} className={chipClass(rules.vendorPolicy === p)} onClick={() => edit({ vendorPolicy: p })}>
                {POLICY_LABEL[p]}
              </button>
            ))}
          </div>
        </Group>

        {!closed && (
          <Group title="Approving visits" footer={`${APPROVAL_LABEL[rules.vendorApproval]}. Verified means Masa7a has checked the vendor’s registration and insurance.`}>
            <div className="flex flex-wrap gap-2 p-4">
              {(Object.keys(APPROVAL_LABEL) as VendorApproval[]).map((a) => (
                <button key={a} type="button" aria-pressed={rules.vendorApproval === a} className={chipClass(rules.vendorApproval === a)} onClick={() => edit({ vendorApproval: a })}>
                  {APPROVAL_CHIP[a]}
                </button>
              ))}
            </div>
          </Group>
        )}

        <Group title="Set-up time" footer="Vendors arrive and leave inside these limits. The renter’s Plan sheet warns when a service needs more time.">
          <TimeRow
            label="Earliest arrival before guests"
            value={rules.access.earliestArrivalMin}
            onChange={(v) => edit({ earliestArrivalMin: v })}
          />
          <TimeRow label="Latest stay after the event" value={rules.access.latestDepartureMin} onChange={(v) => edit({ latestDepartureMin: v })} />
        </Group>

        <Group title="Getting in" footer="Shown to every vendor on their order. Editing these isn’t open in the preview yet.">
          <Line emoji={ACCESS_EMOJI.entrance} label="Entrance">{rules.access.entranceNotes}</Line>
          <Line emoji={ACCESS_EMOJI['loading-bay']} label="Loading bay">{rules.access.loadingBay ? 'Yes' : 'No'}</Line>
          <Line emoji={ACCESS_EMOJI['van-parking']} label="Van parking">
            {rules.access.vanParking ? `${rules.access.vanParking} spot${rules.access.vanParking === 1 ? '' : 's'}` : 'None'}
          </Line>
          <Line emoji={ACCESS_EMOJI.signs} label="Signs">{SIGNAGE[rules.access.signage]}</Line>
          {rules.access.powerNotes && <Line emoji={ACCESS_EMOJI.power} label="Power">{rules.access.powerNotes}</Line>}
        </Group>
      </OwnerPage>
    </section>
  )
}

/** Set-up minutes in 30-minute steps, 0 to 4 h, on the shared Stepper. */
function TimeRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-6 text-ink">{label}</span>
        {value === 0 && <span className="block text-[15px] leading-5 text-slate">{minutes(0)}</span>}
      </span>
      <Stepper size="sm" label={label} value={value} min={0} max={240} step={30} format={short} onChange={onChange} />
    </div>
  )
}

function Line({ label, emoji, children }: { label: string; emoji?: string; children: string }) {
  return (
    <div className="flex min-h-11 items-start justify-between gap-4 px-4 py-3">
      <span className="shrink-0 text-[15px] text-slate">
        <Emoji char={emoji} />
        {label}
      </span>
      <span className="min-w-0 text-right text-[15px] font-semibold text-ink">{children}</span>
    </div>
  )
}
