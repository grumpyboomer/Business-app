import { Link, useNavigate } from 'react-router-dom'
import OwnerAccountRows from '../../components/account/OwnerAccountRows'
import RenterAccountRows from '../../components/account/RenterAccountRows'
import VendorAccountRows from '../../components/account/VendorAccountRows'
import Avatar from '../../components/Avatar'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import Icon from '../../components/ui/Icon'
import Switch from '../../components/ui/Switch'
import { useTheme } from '../../components/ThemeToggle'
import { ROLE_EMOJI } from '../../lib/emoji'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { homeFor, type Role } from '../../lib/tabs'
import { useJourney } from '../../state/JourneyContext'

const ROLE_LABEL: Record<Role, string> = { renter: 'Renter', owner: 'Host / Owner', vendor: 'Vendor' }


/**
 * Account tab, one per kind of account (/account, /owner/account, /vendor/account):
 * who is signed in, then "Switch account" (the other demo accounts, one tap each, right under
 * the profile card like Airbnb's "Switch to hosting"; 6 Dec, UI-7), the role's own rows,
 * Settings, and Sign out (back to /welcome) at the bottom.
 */
export default function Account({ role }: { role: Role }) {
  usePageChrome({ title: 'Account' })
  const navigate = useNavigate()
  const { state, dispatch } = useJourney()
  const [theme, setTheme] = useTheme()
  const account = state.account ?? DEMO_ACCOUNTS[role]
  const others = (['renter', 'owner', 'vendor'] as const).filter((r) => r !== role)

  const switchTo = (other: Role) => {
    dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS[other] })
    navigate(homeFor(other), { replace: true, state: { tab: true } })
  }
  const signOut = () => {
    dispatch({ type: 'setAccount', account: null })
    navigate('/welcome', { replace: true, state: { tab: true } })
  }

  return (
    <div className="pb-8">
      <LargeTitle>Account</LargeTitle>
      <section className="mx-4 mt-2 flex items-center gap-4 rounded-card border border-line bg-white p-4">
        <Avatar seed={account.name} gender={role === 'renter' ? 'female' : 'male'} name={account.name} size={64} kind={role === 'vendor' ? 'initials' : undefined} />
        <div className="min-w-0">
          <p className="truncate font-display text-[20px] font-bold text-ink">{account.name}</p>
          <p className="text-[15px] text-slate">
            <Emoji char={ROLE_EMOJI[role]} />
            {ROLE_LABEL[role]} account
          </p>
        </div>
      </section>

      <h2 id="switch-account" className="label mx-5 mt-6">
        Switch account
      </h2>
      <div role="group" aria-labelledby="switch-account" className="mx-4 mt-2 divide-y divide-line rounded-card border border-line bg-white px-4">
        {others.map((other) => (
          <button key={other} type="button" onClick={() => switchTo(other)} className="focus-ring flex min-h-[52px] w-full items-center gap-3 py-2 text-left text-[17px] text-ink">
            <span className="flex-1">
              <Emoji char={ROLE_EMOJI[other]} />
              {ROLE_LABEL[other]} demo
            </span>
            <Icon name="chevron-right" size={16} flipRtl className="text-slate" />
          </button>
        ))}
      </div>

      {role === 'owner' ? <OwnerAccountRows /> : role === 'vendor' ? <VendorAccountRows /> : <RenterAccountRows />}

      <h2 className="label mx-5 mt-7">Settings</h2>
      <div className="mx-4 mt-2 rounded-card border border-line bg-white px-4">
        <Switch checked={theme === 'dark'} onChange={(on) => setTheme(on ? 'dark' : 'light')}>
          <span className="text-[17px] text-ink">Dark appearance</span>
        </Switch>
        <Row to="/privacy">Privacy notice</Row>
        <Row to="/demo">Demo settings</Row>
      </div>

      <div className="mx-4 mt-7">
        <Button variant="danger" block onClick={signOut}>
          Sign out
        </Button>
      </div>
    </div>
  )
}

function Row({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="focus-ring flex min-h-11 items-center justify-between border-t border-line py-3 text-[17px] text-ink">
      {children}
      <Icon name="chevron-right" size={16} flipRtl className="text-slate" />
    </Link>
  )
}
