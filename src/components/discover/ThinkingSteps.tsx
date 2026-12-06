import { useEffect, useRef, useState } from 'react'
import { demoWait } from '../../lib/demo/bus'
import AiOrb from '../ai/AiOrb'
import AiTag from '../ai/AiTag'
import StreamingText from '../ai/StreamingText'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * The four thinking steps on Matches (DECISION-BRIEF §3 b4). They mirror what the matcher really
 * does, with its real counts (lib/match.ts matchStats): never "AI is thinking…". Each step ticks
 * from a spinner to a check every ~500 ms (about 2 s in all); "Skip" or a tap anywhere finishes
 * them at once. A repeat search shows the steps already checked for 400 ms. The orb glows only
 * while the steps run. Only the final count is announced.
 */
export interface ThinkingStats {
  details: number
  checked: number
  licensed: number
  tooSmall: number
  ranked: number
  guests: number | null
}

const STEP_MS = [520, 480, 520, 500]
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function stepLines(s: ThinkingStats): string[] {
  return [
    `Read ${plural(s.details, 'detail')} from your brief`,
    `Checked ${plural(s.checked, 'space')} · ${s.licensed} licensed`,
    s.guests === null
      ? 'No guest count, so no space was left out for size'
      : `Left out ${s.tooSmall} that ${s.tooSmall === 1 ? 'is' : 'are'} too small for ${s.guests} guests`,
    `Ranked ${s.ranked} by fit, budget and location`,
  ]
}

export default function ThinkingSteps({
  summary,
  stats,
  repeat,
  onDone,
}: {
  summary: string
  stats: ThinkingStats
  /** Same brief as last time: show the steps already done, briefly. */
  repeat: boolean
  onDone: () => void
}) {
  const reduced = useReduceMotion()
  const fast = repeat || reduced
  const [done, setDone] = useState(fast ? 4 : 0)
  const finished = useRef(false)
  const lines = stepLines(stats)

  const finish = () => {
    if (finished.current) return
    finished.current = true
    setDone(4)
    onDone()
  }

  useEffect(() => {
    const ctrl = new AbortController()
    ;(async () => {
      if (fast) {
        await demoWait(400, ctrl.signal)
      } else {
        for (let i = 0; i < 4; i++) {
          await demoWait(STEP_MS[i], ctrl.signal)
          if (ctrl.signal.aborted) return
          setDone(i + 1)
        }
        await demoWait(260, ctrl.signal)
      }
      if (!ctrl.signal.aborted) finish()
    })()
    return () => ctrl.abort()
    // Runs once per mount; the parent remounts it for a new brief.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const running = done < 4
  return (
    <section
      aria-label="Matching your brief"
      onClick={finish}
      className="card mx-4 mt-2 p-4"
    >
      <div className="flex items-start gap-3">
        <AiOrb working={running} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <AiTag />
            <span className="label">Rule-based</span>
          </div>
          <p className="mt-2 text-[17px] font-semibold leading-6 text-ink">
            <StreamingText text={summary} />
          </p>
        </div>
      </div>
      <ol className="mt-4 space-y-3">
        {lines.map((line, i) => {
          const ok = i < done
          const active = i === done
          return (
            <li key={line} className={`flex items-center gap-3 text-[15px] leading-5 ${ok ? 'text-ink' : active ? 'text-ink' : 'text-slate/70'}`}>
              <span className="grid size-6 shrink-0 place-items-center" aria-hidden="true">
                {ok ? (
                  <span className="grid size-5 place-items-center rounded-full bg-accent text-white dark:text-deep">
                    <svg width="11" height="11" viewBox="0 0 14 14">
                      <path d="M3 7.5l2.5 2.5L11 4.5" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                ) : active ? (
                  <span className="d-spinner" />
                ) : (
                  <span className="size-2 rounded-full bg-slate/40" />
                )}
              </span>
              <span>{line}</span>
            </li>
          )
        })}
      </ol>
      <div className="mt-3 flex items-center justify-between">
        <p role="status" aria-live="polite" className="caption">
          {running ? '' : stats.ranked === 1 ? '1 space fits' : `${stats.ranked} spaces fit`}
        </p>
        {running && (
          <button type="button" onClick={finish} className="focus-ring -mr-2 min-h-11 rounded-full px-4 font-semibold text-accent">
            Skip
          </button>
        )}
      </div>
    </section>
  )
}
