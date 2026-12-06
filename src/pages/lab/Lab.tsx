import type { ComponentType, CSSProperties } from 'react'
import { Link, NavLink, Navigate, useParams } from 'react-router-dom'

/**
 * Hidden design lab (#/lab). Not linked anywhere in the app. Holds 2–3 options per
 * screen until the user picks one (see CLAUDE.md "Design ownership" and docs/DESIGN.md).
 */

interface Option {
  key: string
  name: string
  idea: string
  Component: ComponentType
}

/**
 * Register open options here: { <screen>: { title, options: [{ key: 'a', name, idea, Component }] } }.
 * Empty when nothing is waiting for a pick. Decided screens are removed (decisions live in docs/DESIGN.md).
 */
const SCREENS: Record<string, { title: string; options: Option[] }> = {}

export function LabIndex() {
  return (
    <section className="mx-auto max-w-4xl px-4 md:px-6 py-12">
      <p className="label">Design lab · not linked in the app</p>
      <h2 className="mt-2">Design options</h2>
      <p className="mt-2 text-slate">Pick one option per screen (or mix parts). Nothing real is built until you choose.</p>
      {Object.keys(SCREENS).length === 0 && (
        <p className="card mt-6 p-5 text-slate">No options waiting for a pick. Decisions so far are in docs/DESIGN.md.</p>
      )}
      {Object.entries(SCREENS).map(([screen, s]) => (
        <div key={screen} className="card mt-6 p-5">
          <h3>{s.title}</h3>
          <ul className="mt-3 space-y-3">
            {s.options.map((o) => (
              <li key={o.key}>
                <Link to={`/lab/${screen}/${o.key}`} className="btn-ghost -mx-3 font-semibold">
                  {o.key.toUpperCase()} · {o.name}
                </Link>
                <p className="caption">{o.idea}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

export function LabOption() {
  const { screen = '', option = '' } = useParams()
  const s = SCREENS[screen]
  const o = s?.options.find((x) => x.key === option)
  if (!s || !o) return <Navigate to="/lab" replace />
  return (
    <>
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 md:px-6 py-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to="/lab" className="label hover:text-ink">Design lab</Link>
          <span className="caption">
            {s.title} · Option {o.key.toUpperCase()} of {s.options.length}: <strong className="text-ink">{o.name}</strong>
          </span>
          <nav aria-label="Options" className="flex gap-1 ml-auto">
            {s.options.map((x) => (
              <NavLink key={x.key} to={`/lab/${screen}/${x.key}`} className={({ isActive }) => `btn-ghost px-3 py-1 ${isActive ? 'text-accent' : ''}`}>
                {x.key.toUpperCase()}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
      {/* Full-screen pages size themselves below the banner and header; the lab bar adds ~49px. */}
      <div style={{ '--e-chrome': '153px' } as CSSProperties}>
        <o.Component />
      </div>
    </>
  )
}
