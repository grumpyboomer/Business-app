import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CANCELLATION_TERMS, SAMPLE_COORDINATOR } from '../../config/business'
import { useJourney } from '../../state/JourneyContext'
import { useRenterBookings } from '../pass/bookingStatus'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Icon from '../ui/Icon'

/**
 * Renter-only sections on /account, above Settings (renter UX pass): saved spaces and bookings,
 * payment methods and help (sheets). Switching to the host demo is the "Switch account" row on
 * Account, so this file no longer repeats it as a "Become a host" card. Same row look as Account.tsx.
 */
export default function RenterAccountRows() {
  const navigate = useNavigate()
  const { state } = useJourney()
  const { upcoming } = useRenterBookings()
  const [sheet, setSheet] = useState<'pay' | 'help' | null>(null)
  const saved = state.shortlist.length

  return (
    <>
      <h2 className="label mx-5 mt-7">Your events</h2>
      <div className="mx-4 mt-2 divide-y divide-line rounded-card border border-line bg-white px-4">
        <Row icon={<Icon name="heart" size={18} />} onClick={() => navigate('/account/saved')} detail={saved ? String(saved) : undefined}>Saved spaces</Row>
        <Row icon={<TicketIcon />} onClick={() => navigate('/bookings', { state: { tab: true } })} detail={upcoming.length ? `${upcoming.length} upcoming` : undefined}>Bookings</Row>
      </div>

      <h2 className="label mx-5 mt-7">Payments and help</h2>
      <div className="mx-4 mt-2 divide-y divide-line rounded-card border border-line bg-white px-4">
        <Row icon={<CardIcon />} onClick={() => setSheet('pay')} detail="mada">Payment methods</Row>
        <Row icon={<HelpIcon />} onClick={() => setSheet('help')}>Help and support</Row>
      </div>


      <Sheet open={sheet === 'pay'} onClose={() => setSheet(null)} title="Payment methods">
        <div className="space-y-4 pb-3">
          <ul className="divide-y divide-line rounded-card border border-line bg-white px-4">
            <li className="flex min-h-14 items-center gap-3 py-3">
              <span className="grid h-8 w-12 shrink-0 place-items-center rounded-md bg-deep text-[12px] font-bold text-paper">mada</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">mada •••• 4821</span>
                <span className="block text-[14px] text-slate">Expires 08/29</span>
              </span>
              <span className="badge-vetted">Default</span>
            </li>
            <li className="flex min-h-14 items-center gap-3 py-3">
              <span className="grid h-8 w-12 shrink-0 place-items-center rounded-md border border-line text-[12px] font-bold text-ink">Pay</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">Apple Pay</span>
                <span className="block text-[14px] text-slate">On this iPhone</span>
              </span>
            </li>
          </ul>
          <p className="rounded-card bg-sky-tint p-4 text-[15px] leading-5 text-ink">Adding a card is not open in the preview. Payments go through a SAMA-licensed partner; Masa7a never stores your card.</p>
        </div>
      </Sheet>

      <Sheet open={sheet === 'help'} onClose={() => setSheet(null)} title="Help and support">
        <div className="space-y-3 pb-3">
          <Faq q="Can I cancel?">{CANCELLATION_TERMS.join('. ')}. Cancel from the booking's pass in Bookings.</Faq>
          <Faq q="Do I need a permit?">Private gatherings usually don't. Public or ticketed events need a GEA permit, which takes about 30 working days. The Masa7a team confirms the steps for your event.</Faq>
          <Faq q="When do I get the address?">The exact address and gate code appear on your pass 24 hours before the event.</Faq>
          <Faq q="How does the deposit work?">It is a hold on your card, not a charge. It is released after clean check-out photos.</Faq>
          <p className="pt-1 text-[14px] text-slate">{SAMPLE_COORDINATOR.name} · {SAMPLE_COORDINATOR.hours}</p>
          <Button variant="primary" block onClick={() => { setSheet(null); navigate('/assistant', { state: { tab: true } }) }}>Chat with the Assistant</Button>
        </div>
      </Sheet>
    </>
  )
}

function Row({ children, icon, detail, onClick }: { children: string; icon: ReactNode; detail?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring pressable flex min-h-11 w-full items-center gap-3 py-3 text-left text-[17px] text-ink">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-mint-tint text-accent" aria-hidden="true">{icon}</span>
      <span className="flex-1">{children}</span>
      {detail && <span className="text-[15px] text-slate">{detail}</span>}
      <Chevron className="text-slate" />
    </button>
  )
}

function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="font-semibold text-ink">{q}</p>
      <p className="mt-1 text-[15px] leading-5 text-slate">{children}</p>
    </div>
  )
}

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="m9 5 7 7-7 7" />
    </svg>
  )
}

const ic = { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
function TicketIcon() { return <svg {...ic}><path d="M3 7a1.5 1.5 0 011.5-1.5h11A1.5 1.5 0 0117 7v1.5a1.5 1.5 0 000 3V13a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 13v-1.5a1.5 1.5 0 000-3z" /></svg> }
function CardIcon() { return <svg {...ic}><rect x="2.5" y="4.5" width="15" height="11" rx="2" /><path d="M2.5 8.5h15M5.5 12.5h3" /></svg> }
function HelpIcon() { return <svg {...ic}><circle cx="10" cy="10" r="7.5" /><path d="M7.8 7.8a2.3 2.3 0 114 1.6c-.8.6-1.8 1-1.8 2.1M10 14.3v.1" /></svg> }
