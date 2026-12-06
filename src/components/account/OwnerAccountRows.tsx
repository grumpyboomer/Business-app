import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotOpen } from '../owner/HostUi'
import { useOwnerMemory } from '../owner/ownerStore'
import { useHost } from '../owner/useHost'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Switch from '../ui/Switch'
import { HOST_BANK_LAST4, HOST_MONTH } from '../../data/ownerDemo'
import { hostMonths } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'
import { getSpace } from '../../data/spaces'

/**
 * Owner-only sections on /owner/account, above Settings (owner UX pass): payouts, verification,
 * documents, notifications and help. Same row style as pages/account/Account.tsx.
 */

const DOCS: [string, string][] = [
  ['Title deed', 'Approved · in your name'],
  ['Municipal licence (Balady)', 'Approved · valid until Aug 2027'],
  ['Civil Defense approval', 'Approved · valid until Mar 2027'],
]

/** Event-day helper (P2-5): someone who can open the door for vendors but never sees money. Fictional. */
const HELPERS = [{ name: 'Saad Al-Harbi', initials: 'SA', role: 'Building caretaker · Corniche Rooftop' }]

const NOTIFY = [
  ['requests', 'New requests', 'Within a minute, so you can answer in time'],
  ['messages', 'Messages from guests', undefined],
  ['payouts', 'Payouts', 'When money is on its way'],
  ['tips', 'Hosting tips', 'Busy dates and price ideas'],
] as const
type NotifyKey = (typeof NOTIFY)[number][0]

export default function OwnerAccountRows() {
  const { notice, show } = useNotOpen()
  const [docsOpen, setDocsOpen] = useState(false)
  const [helpersOpen, setHelpersOpen] = useState(false)
  const [notify, setNotify] = useOwnerMemory<Record<NotifyKey, boolean>>('notify', { requests: true, messages: true, payouts: true, tips: false })
  const ad = getSpace('corniche-rooftop')?.regaAdLicence
  const navigate = useNavigate()
  const { all } = useHost()
  // Earnings left the tab bar for Chat (5 Dec 2026): this row and the Today card lead to it.
  const months = hostMonths(all)
  const month = months.find((m) => m.month === HOST_MONTH) ?? months[months.length - 1]

  return (
    <>
      <h2 className="label mx-5 mt-7">Hosting</h2>
      <div className="mx-4 mt-2 rounded-card border border-line bg-white px-4">
        <RowButton first onClick={() => navigate('/owner/earnings')} value={month ? formatSAR(month.earned) : undefined}>
          Earnings
        </RowButton>
        <RowButton onClick={() => show('Payout account', 'Changing the bank account isn’t open in the preview yet.')} value={`••${HOST_BANK_LAST4}`}>
          Payout account
        </RowButton>
        <RowButton onClick={() => show('Verification', 'You’re verified with Nafath. Nothing else is needed.')} value={<Done>Verified</Done>}>
          Identity
        </RowButton>
        <RowButton onClick={() => setDocsOpen(true)} value={<Done>3 of 3</Done>}>
          Documents
        </RowButton>
        <RowButton onClick={() => setHelpersOpen(true)} value={String(HELPERS.length)}>
          People who can let vendors in
        </RowButton>
      </div>

      <h2 className="label mx-5 mt-7">Notifications</h2>
      <div className="mx-4 mt-2 rounded-card border border-line bg-white px-4">
        {NOTIFY.map(([key, label, description], k) => (
          <Switch
            key={key}
            className={`py-2 ${k > 0 ? 'border-t border-line' : ''}`}
            checked={notify[key]}
            onChange={(on) => setNotify({ [key]: on })}
            description={description}
          >
            <span className="text-[17px] font-normal">{label}</span>
          </Switch>
        ))}
      </div>

      <h2 className="label mx-5 mt-7">Help</h2>
      <div className="mx-4 mt-2 rounded-card border border-line bg-white px-4">
        <RowButton first onClick={() => show('Hosting guide', 'The hosting guide isn’t open in the preview yet.')}>
          Hosting guide
        </RowButton>
        <RowButton onClick={() => show('Contact the Masa7a team', 'Chat with the team isn’t open in the preview yet. They answer within the hour, 9:00 to 23:00.')}>
          Contact the Masa7a team
        </RowButton>
      </div>

      <Sheet
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        title="Documents"
        footer={
          <Button variant="secondary" block onClick={() => { setDocsOpen(false); show('Upload a document', 'Uploading isn’t open in the preview yet.') }}>
            Upload a new document
          </Button>
        }
      >
        <ul className="divide-y divide-line">
          {DOCS.map(([name, status]) => (
            <li key={name} className="flex items-center gap-3 py-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-mint text-deep" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-6.5" />
                </svg>
              </span>
              <span>
                <span className="block text-[17px] font-semibold leading-6 text-ink">{name}</span>
                <span className="block text-[15px] leading-5 text-slate">{status}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="pb-2 pt-2 text-[13px] leading-[18px] text-slate">Checked by the Masa7a team. REGA ad licence {ad ?? 'pending'} on your listing.</p>
      </Sheet>
      <Sheet
        open={helpersOpen}
        onClose={() => setHelpersOpen(false)}
        title="People who can let vendors in"
        footer={
          <Button variant="secondary" block onClick={() => { setHelpersOpen(false); show('Invite someone', 'Inviting a helper isn’t open in the preview yet.') }}>
            Invite (not open in the preview)
          </Button>
        }
      >
        <p className="pb-1 text-[15px] leading-5 text-slate">They can open the space on event day. You stay the only one who answers requests and gets paid.</p>
        <ul className="divide-y divide-line">
          {HELPERS.map((h) => (
            <li key={h.name} className="flex items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-[15px] font-semibold text-deep" aria-hidden="true">
                {h.initials}
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold leading-6 text-ink">{h.name}</span>
                <span className="block text-[15px] leading-5 text-slate">{h.role}</span>
                <span className="block text-[15px] leading-5 text-slate">Sees bookings and vendor times · never money</span>
              </span>
            </li>
          ))}
        </ul>
      </Sheet>
      {notice}
    </>
  )
}

function Done({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-accent">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-6.5" />
      </svg>
      {children}
    </span>
  )
}

function RowButton({ children, value, onClick, first = false }: { children: string; value?: ReactNode; onClick: () => void; first?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`focus-ring flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-[17px] text-ink ${first ? '' : 'border-t border-line'}`}>
      <span>{children}</span>
      <span className="flex items-center gap-2 text-[17px] text-slate">
        {value}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="text-slate" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </span>
    </button>
  )
}
