import { Link } from 'react-router-dom'

interface StubPageProps {
  journey: 'Renter' | 'Owner' | 'Supporting'
  step?: number
  title: string
  /** Copied from the handoff: what this screen must show. Claude Code replaces the stub with the real screen. */
  mustShow: string[]
  next?: { to: string; label: string }
}

/** Placeholder so the whole journey is clickable from day one. Replace each one with the real screen. */
export default function StubPage({ journey, step, title, mustShow, next }: StubPageProps) {
  return (
    <section className="mx-auto max-w-3xl px-6 py-16">
      <p className="label">{journey} journey{step ? ` · step ${step}` : ''} · to build</p>
      <h2 className="mt-2">{title}</h2>
      <div className="card mt-6 p-6">
        <p className="label mb-3">This screen must show</p>
        <ul className="list-disc pl-5 space-y-1">
          {mustShow.map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
      {next && <Link to={next.to} className="btn-primary mt-8">{next.label}</Link>}
    </section>
  )
}
