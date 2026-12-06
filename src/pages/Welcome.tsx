import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePageChrome } from '../components/shell/PageChrome'
import { useReduceMotion } from '../components/shell/ReduceMotion'
import ThemeToggle from '../components/ThemeToggle'
import Button from '../components/ui/Button'
import Emoji from '../components/ui/Emoji'
import Icon from '../components/ui/Icon'
import { ROLE_EMOJI } from '../lib/emoji'
import { DEMO_ACCOUNTS } from '../lib/journey'
import { spring } from '../lib/motion'
import { homeFor, type Role } from '../lib/tabs'
import { useJourney } from '../state/JourneyContext'

/**
 * /welcome: the first screen. Demo-first (6 Dec, R1 + UI-7): three full-width role cards a
 * visitor can tap straight away, each with its role emoji, and the log-in form folded behind
 * "Log in or create an account". Neither log-in nor sign-up is live in this prototype: pressing
 * them explains that and points back to the role cards. Nothing typed here is stored or sent.
 */
const ROLE_CARDS: { role: Role; title: string; body: string }[] = [
  { role: 'renter', title: 'Renter', body: 'I need a space for an event' },
  { role: 'owner', title: 'Host / Owner', body: 'I have a space to rent out' },
  { role: 'vendor', title: 'Vendor', body: 'I serve events: print, coffee, decor' },
]

export default function Welcome() {
  usePageChrome({ title: 'Welcome', hideNavBar: true, tabBar: false, footer: false })
  const navigate = useNavigate()
  const { dispatch } = useJourney()
  const reduced = useReduceMotion()
  const [formOpen, setFormOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [notice, setNotice] = useState(false)
  const [nudge, setNudge] = useState(0)
  const formId = useId()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setNotice(true)
    setNudge((n) => n + 1)
  }

  const enter = (role: Role) => {
    dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS[role] })
    navigate(homeFor(role), { replace: true, state: { tab: true } })
  }

  const signup = mode === 'signup'
  return (
    <div className="flex min-h-full flex-col px-5" style={{ paddingTop: 'calc(var(--safe-top) + 12px)', paddingBottom: 'calc(var(--safe-bottom) + 20px)' }}>
      <div className="flex items-center justify-between">
        <img src="./logos/masa7a-lockup-horizontal.svg" alt="Masa7a" className="h-9 dark:hidden" />
        <img src="./logos/masa7a-lockup-horizontal-white.svg" alt="Masa7a" className="hidden h-9 dark:block" />
        <ThemeToggle />
      </div>

      <header className="mt-5">
        <h1 className="font-display text-[30px] font-bold leading-9 tracking-[-0.02em] text-ink">Welcome to Masa7a</h1>
        <p className="mt-1.5 text-[16px] leading-[22px] text-slate">Event venues by the hour in Dammam, Al Khobar and Dhahran.</p>
      </header>

      <section aria-labelledby="demo-title" className="mt-6">
        <h2 id="demo-title" className="text-[17px] font-semibold text-ink">
          How do you want to try it?
        </h2>
        <div className="mt-3 space-y-3">
          {ROLE_CARDS.map((c) => (
            <RoleCard key={c.role} emoji={ROLE_EMOJI[c.role]} title={c.title} body={c.body} onClick={() => enter(c.role)} />
          ))}
        </div>
      </section>

      <div className="mt-5">
        {!formOpen ? (
          <Button variant="secondary" block aria-expanded={false} aria-controls={formId} onClick={() => setFormOpen(true)}>
            Log in or create an account
          </Button>
        ) : (
          <motion.section
            id={formId}
            aria-labelledby={`${formId}-title`}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: 0 } : spring.smooth}
            className="rounded-card border border-line bg-white p-4"
          >
            <h2 id={`${formId}-title`} className="font-display text-[20px] font-bold text-ink">
              {signup ? 'Create your account' : 'Log in'}
            </h2>
            <motion.form
              key={nudge}
              onSubmit={submit}
              noValidate
              className="mt-3 space-y-3"
              animate={nudge && !reduced ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
              transition={{ duration: 0.4 }}
            >
              <AnimatePresence initial={false}>
                {signup && (
                  <motion.div key="name" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={reduced ? { duration: 0 } : spring.smooth} className="overflow-hidden">
                    <Field label="Full name" type="text" autoComplete="name" />
                  </motion.div>
                )}
              </AnimatePresence>
              <Field label="Email or phone" type="email" autoComplete="username" inputMode="email" autoFocus />
              <Field label="Password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} />
              {!signup && (
                <div className="-mt-1 flex justify-end">
                  <button type="button" onClick={() => setNotice(true)} className="focus-ring min-h-11 rounded-chip px-1 text-[15px] font-semibold text-accent">
                    Forgot password?
                  </button>
                </div>
              )}
              <Button type="submit" variant="ink" block className="dark:bg-paper dark:text-deep">
                {signup ? 'Create account' : 'Log in'}
              </Button>
              <AnimatePresence>
                {notice && (
                  <motion.p
                    role="status"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="rounded-card bg-sky-tint px-4 py-3 text-[15px] leading-5 text-ink"
                  >
                    {signup ? 'Sign up' : 'Log in'} is not open yet in this preview. Try one of the accounts above.
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.form>
            <p className="mt-2 text-center text-[15px] text-slate">
              {signup ? 'Already have an account?' : 'New to Masa7a?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(signup ? 'login' : 'signup')
                  setNotice(false)
                }}
                className="focus-ring min-h-11 rounded-chip px-1 font-semibold text-accent"
              >
                {signup ? 'Log in' : 'Create an account'}
              </button>
            </p>
          </motion.section>
        )}
      </div>
    </div>
  )
}

function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-ink">
        {label}
      </label>
      {/* 17 px text: iOS Safari zooms into inputs under 16 px. */}
      <input
        id={id}
        {...input}
        className="focus-ring block h-[52px] w-full rounded-chip border border-line bg-white px-4 text-[17px] text-ink placeholder:text-slate/70"
      />
    </div>
  )
}

/** A whole-card button: the role emoji in a mint circle, the title and one line. */
function RoleCard({ emoji, title, body, onClick }: { emoji: string; title: string; body: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={spring.snappy}
      className="focus-ring flex min-h-[76px] w-full items-center gap-3.5 rounded-card border border-line bg-white px-4 py-3 text-left shadow-1"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint-tint text-[20px]" aria-hidden="true">
        <Emoji char={emoji} className="!me-0" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold leading-[22px] text-ink">{title}</span>
        <span className="mt-0.5 block text-[15px] leading-5 text-slate">{body}</span>
      </span>
      <Icon name="chevron-right" size={20} flipRtl className="text-slate" />
    </motion.button>
  )
}
