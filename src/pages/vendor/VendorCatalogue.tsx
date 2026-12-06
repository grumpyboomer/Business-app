import { useState } from 'react'
import { Group, OwnerPage, StepButton } from '../../components/owner/OwnerUi'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import Switch from '../../components/ui/Switch'
import { useVendorOrders } from '../../components/vendor/VendorUi'
import { DEMO_VENDOR_ID } from '../../data/vendors'
import type { CatalogueEdit, CatalogueItem, PriceUnit, VendorType } from '../../data/vendorTypes'
import { STATUS_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import { applyCatalogueEdits } from '../../lib/options'
import { formatSAR, withMargin } from '../../lib/pricing'

const PER: Record<PriceUnit, string> = { booking: 'per event', hour: 'per hour', person: 'per guest', item: 'each', day: 'per day' }

const TYPE_LABEL: Record<VendorType, string> = {
  printing: 'Printing',
  signage: 'Signage',
  branding: 'Branding',
  decor: 'Decor',
  flowers: 'Flowers',
  catering: 'Catering',
  coffee: 'Coffee',
  av: 'Sound and screens',
  lighting: 'Lighting',
  'photo-video': 'Photo and video',
  furniture: 'Furniture',
  cleaning: 'Cleaning',
  security: 'Security',
  entertainment: 'Entertainment',
}

const MAX_PRICE = 99_999
const MAX_NOTICE = 30

/**
 * Vendor Catalogue (/vendor/catalogue): take orders or pause, turn items on or off, change a price
 * (steppers or typed) and the days of notice. Changes reach the renter's Plan sheet at once.
 */
export default function VendorCatalogue() {
  usePageChrome({ title: 'Catalogue' })
  const { state, dispatch } = useVendorOrders()
  const paused = state.vendor.paused
  const items = applyCatalogueEdits(state.vendor.catalogue).filter((i) => i.vendorId === DEMO_VENDOR_ID)
  const edit = (itemId: string, patch: CatalogueEdit) => dispatch({ type: 'editCatalogueItem', itemId, patch })
  const step = (cost: number) => (cost >= 100 ? 10 : 1)
  const [pricing, setPricing] = useState<CatalogueItem | null>(null)

  const types = [...new Set(items.map((i) => i.vendorType))]

  return (
    <section className="pb-8">
      <LargeTitle>Catalogue</LargeTitle>
      <OwnerPage>
        <p className="px-5 text-[17px] leading-6 text-slate">What renters can add when they book a space. Masa7a adds its 20% on top of your price.</p>

        <Group className="!mt-4">
          <div className="px-4 py-2">
            <Switch checked={!paused} onChange={(on) => dispatch({ type: 'setVendorPaused', paused: !on })} description={paused ? undefined : 'Renters can add your items to a booking.'}>
              <span className="text-[17px]">Taking orders</span>
            </Switch>
          </div>
          {paused && (
            <p className="bg-wait-tint px-4 py-3 text-[15px] leading-5 text-ink" role="status">
              <Emoji char={STATUS_EMOJI.paused} />
              <strong>Paused</strong> · renters can’t add your items. Orders you already have are not affected.
            </p>
          )}
        </Group>

        {types.map((type) => (
          <Group
            key={type}
            title={
              <>
                <Emoji char={VENDOR_EMOJI[type]} />
                {TYPE_LABEL[type]}
              </>
            }
          >
            {items
              .filter((i) => i.vendorType === type)
              .map((i) => (
                <div key={i.id} className={`px-4 py-3 ${i.active && !paused ? '' : 'opacity-60'}`}>
                  <Switch checked={i.active} onChange={(on) => edit(i.id, { active: on })} description={i.description}>
                    {i.name}
                  </Switch>
                  {i.vendorCost !== null && (
                    <div className="mt-2 flex items-center gap-3">
                      <StepButton label={`Lower the price of ${i.name}`} onClick={() => edit(i.id, { vendorCost: Math.max(1, i.vendorCost! - step(i.vendorCost!)) })} disabled={!i.active}>
                        −
                      </StepButton>
                      <button
                        type="button"
                        onClick={() => setPricing(i)}
                        disabled={!i.active}
                        aria-label={`Type a price for ${i.name}: now ${formatSAR(i.vendorCost)} ${PER[i.unit]}`}
                        className="focus-ring min-h-11 min-w-0 flex-1 rounded-chip text-center active:bg-ink/5"
                      >
                        <span className="block font-display text-[20px] font-bold tabular-nums text-ink underline decoration-line decoration-dotted underline-offset-4">{formatSAR(i.vendorCost)}</span>
                        <span className="block text-[13px] text-slate tabular-nums">
                          {PER[i.unit]} · renter pays {formatSAR(withMargin(i.vendorCost))}
                        </span>
                      </button>
                      <StepButton label={`Raise the price of ${i.name}`} onClick={() => edit(i.id, { vendorCost: Math.min(MAX_PRICE, i.vendorCost! + step(i.vendorCost!)) })} disabled={!i.active} haptic>
                        +
                      </StepButton>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-[15px] text-slate" id={`notice-${i.id}`}>
                      Notice needed
                    </span>
                    <span className="flex items-center gap-2" role="group" aria-labelledby={`notice-${i.id}`}>
                      <StepButton label={`Less notice for ${i.name}`} onClick={() => edit(i.id, { leadTimeDays: Math.max(0, i.leadTimeDays - 1) })} disabled={!i.active || i.leadTimeDays <= 0}>
                        −
                      </StepButton>
                      <span className="w-16 text-center text-[15px] font-semibold tabular-nums text-ink" aria-live="polite">
                        {i.leadTimeDays} {i.leadTimeDays === 1 ? 'day' : 'days'}
                      </span>
                      <StepButton label={`More notice for ${i.name}`} onClick={() => edit(i.id, { leadTimeDays: Math.min(MAX_NOTICE, i.leadTimeDays + 1) })} disabled={!i.active || i.leadTimeDays >= MAX_NOTICE}>
                        +
                      </StepButton>
                    </span>
                  </div>
                </div>
              ))}
          </Group>
        ))}
        <p className="mt-2 px-5 text-[13px] leading-[18px] text-slate">Items that are off stay hidden from renters. Orders already placed keep their price.</p>
      </OwnerPage>

      <PriceSheet item={pricing} onClose={() => setPricing(null)} onSave={(price) => {
        if (pricing) edit(pricing.id, { vendorCost: price })
        setPricing(null)
      }} />
    </section>
  )
}

/** Type a price (SAR 1–99,999) and see what the renter pays as you type. */
function PriceSheet({ item, onClose, onSave }: { item: CatalogueItem | null; onClose: () => void; onSave: (price: number) => void }) {
  const [value, setValue] = useState('')
  const [forId, setForId] = useState<string | null>(null)
  if (item && forId !== item.id) {
    setForId(item.id)
    setValue(String(item.vendorCost ?? ''))
  }
  const n = Number(value)
  const ok = Number.isInteger(n) && n >= 1 && n <= MAX_PRICE
  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={item ? item.name : 'Price'}
      footer={
        <Button variant="primary" block disabled={!ok} onClick={() => ok && onSave(n)}>
          Save price
        </Button>
      }
    >
      {item && (
        <div className="pb-3">
          <label htmlFor="catalogue-price" className="mb-1.5 block text-[15px] font-semibold text-ink">
            Your price (SAR, {PER[item.unit]})
          </label>
          <input
            id="catalogue-price"
            autoFocus
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && ok) onSave(n)
            }}
            aria-describedby="catalogue-renter-pays"
            className="focus-ring block h-[52px] w-full rounded-chip border border-line bg-white px-4 text-[20px] font-semibold tabular-nums text-ink"
          />
          <p id="catalogue-renter-pays" aria-live="polite" className={`mt-1.5 text-[15px] tabular-nums ${value && !ok ? 'font-semibold text-danger' : 'text-slate'}`}>
            {value && !ok ? 'Check the amount: SAR 1 to 99,999' : ok ? `Renter pays ${formatSAR(withMargin(n))} (incl. Masa7a 20%)` : 'Type your price'}
          </p>
        </div>
      )}
    </Sheet>
  )
}
