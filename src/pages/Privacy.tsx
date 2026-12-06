import AiTag from '../components/ai/AiTag'
import LargeTitle from '../components/shell/LargeTitle'
import { usePageChrome } from '../components/shell/PageChrome'
import { SparkleText } from '../components/ai/Sparkle'

/**
 * /privacy: the privacy notice (legal check: PDPL consent screens link to a privacy notice).
 * A short, plain-language PLACEHOLDER for the prototype; the real notice needs a lawyer's review.
 * Inside the shell: nav bar with Back, iOS large title, grouped cards.
 */

const SECTIONS: { title: string; text: string; ai?: boolean }[] = [
  {
    title: 'What we collect',
    text: 'Your name, mobile number and ID details from Nafath when you sign in; your event details and booking; for businesses, the Commercial Registration and VAT number; for owners, the space, its licences and where to send payouts.',
  },
  { title: 'Why', text: 'To arrange your booking or listing, check that spaces and renters meet the rules, send receipts and tax invoices, and keep everyone safe on the day.' },
  { title: 'Your consent', text: 'We ask before collecting anything, and separately for anything beyond running the booking. You can withdraw consent at any time.' },
  {
    title: 'Who sees it',
    text: 'The owner sees what they need for your booking. Payments go through a SAMA-licensed payment provider; we never store card details. We do not sell your data.',
  },
  { title: 'Where it is kept', text: 'In Saudi Arabia where possible. If a service outside the Kingdom is used, we tell you and ask first, as the PDPL requires.' },
  {
    title: 'AI features',
    text: 'Matching, set-up previews, price suggestions and the assistant use your event details. Each AI feature is labelled with the ✦ tag, and in this alpha they are rule-based.',
    ai: true,
  },
  { title: 'How long', text: 'As long as the law requires for bookings and invoices, then deleted.' },
  { title: 'Your rights', text: 'Ask to see, correct or delete your data, or to get a copy, by contacting the Masa7a team.' },
]

export default function Privacy() {
  usePageChrome({ title: 'Privacy notice' })
  return (
    <article className="pb-6">
      <LargeTitle>Privacy notice</LargeTitle>
      <p className="px-4 text-[16px] leading-[23px] text-slate">How Masa7a uses your data, under Saudi Arabia's Personal Data Protection Law (PDPL).</p>

      <div className="mx-4 mt-4 rounded-[16px] border border-line bg-mint-tint p-4">
        <p className="label text-ink">Prototype placeholder</p>
        <p className="mt-1 text-[15px] leading-[21px] text-ink">
          This short notice shows where the real one goes. It is not legal text, and this prototype stores nothing on a server: your answers stay on this
          device, in this browser session.
        </p>
      </div>

      <dl className="card mx-4 mt-5 divide-y divide-line overflow-hidden p-0">
        {SECTIONS.map((s) => (
          <div key={s.title} className="px-4 py-3.5">
            <dt className="flex items-center gap-2 font-display text-[17px] font-semibold leading-6 text-ink">
              <SparkleText text={s.title} />
              {s.ai && <AiTag />}
            </dt>
            <dd className="mt-1 text-[15px] leading-[21px] text-slate"><SparkleText text={s.text} /></dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
