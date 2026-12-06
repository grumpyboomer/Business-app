import { Link } from 'react-router-dom'
import { tabForPath } from '../../lib/tabs'
import { useOptionalPage } from './PageChrome'

/**
 * Small footer at the end of a screen's scroll. The "example" line and the REGA licence
 * placeholder were removed on 4 Dec (Baraa); the made-up data is disclosed on /demo.
 * Never inside a tab's screens (6 Dec, UI-13): a website footer does not belong in the app,
 * and Privacy notice stays one tap away in Account › Settings.
 */
export default function ShellFooter() {
  const page = useOptionalPage()
  if (page && tabForPath(page.pathname) !== null) return null
  return (
    <footer className="mx-4 mt-10 border-t border-line pb-4 pt-4 text-[13px] leading-[18px] text-slate">
      <p>
        © 2026 Masa7a ·{' '}
        <Link to="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-2">
          Privacy notice
        </Link>
      </p>
    </footer>
  )
}
