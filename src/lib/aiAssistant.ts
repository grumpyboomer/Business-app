/**
 * Live Assistant replies from Claude, through the app's own /api/assistant endpoint
 * (server/assistant.ts). The API key lives only on that server, never in this bundle.
 *
 * Everything here fails soft: offline, no key configured, slow network or an error all return
 * null, and the chat uses its scripted reply (lib/assistant.ts) instead. The expo phone can run
 * in Airplane Mode and the Assistant still answers.
 */

export interface LiveTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface LiveContext {
  /** Local date, YYYY-MM-DD. */
  today?: string
  draftSpaceId?: string | null
}

export interface LiveReply {
  text: string
  /** Space ids to show as cards (checked on the server against the real list). */
  spaces: string[]
  followUps: string[]
  /** True when the stream broke off; text is what arrived. */
  partial: boolean
}

const ENDPOINT = 'api/assistant'
/** Give up and use the scripted reply if the first words take longer than this. */
const FIRST_WORDS_MS = 15_000

const endpoint = () => new URL(ENDPOINT, document.baseURI).toString()

let liveCheck: Promise<boolean> | null = null

/** Whether live replies are switched on (a key is configured on the server). Checked once. */
export function assistantLive(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return Promise.resolve(false)
  liveCheck ??= fetch(endpoint(), { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? (r.json() as Promise<{ live?: boolean }>) : { live: false }))
    .then((r) => r.live === true)
    .catch(() => {
      liveCheck = null
      return false
    })
  return liveCheck
}

export const localToday = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * Asks Claude. `onText` gets the reply so far as it streams in. Returns null when the scripted
 * reply should be used instead.
 */
export async function askLive(
  turns: LiveTurn[],
  context: LiveContext,
  onText: (soFar: string) => void,
  signal?: AbortSignal,
): Promise<LiveReply | null> {
  if (!navigator.onLine || !(await assistantLive())) return null

  const abort = new AbortController()
  const stop = () => abort.abort()
  signal?.addEventListener('abort', stop)
  let timer = setTimeout(stop, FIRST_WORDS_MS)
  let text = ''
  try {
    const res = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: turns, context }),
      signal: abort.signal,
    })
    if (!res.ok || !res.body) return null
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += value
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim()
        buffer = buffer.slice(nl + 1)
        if (!line) continue
        const event = JSON.parse(line) as
          | { t: 'd'; text: string }
          | { t: 'done'; spaces: string[]; followUps: string[] }
          | { t: 'error'; reason: string }
        if (event.t === 'd') {
          if (!text) {
            // Words are arriving: no first-words timeout any more, only a generous overall one.
            clearTimeout(timer)
            timer = setTimeout(stop, 60_000)
          }
          text += event.text
          onText(text)
        } else if (event.t === 'done') {
          return text.trim() ? { text: text.trim(), spaces: event.spaces ?? [], followUps: event.followUps ?? [], partial: false } : null
        } else {
          return text.trim() ? { text: text.trim(), spaces: [], followUps: [], partial: true } : null
        }
      }
    }
    return text.trim() ? { text: text.trim(), spaces: [], followUps: [], partial: true } : null
  } catch {
    return text.trim() ? { text: text.trim(), spaces: [], followUps: [], partial: true } : null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

// ---------- Smart help in person-to-person chats (CH-I) ----------
// Same endpoint, `mode: 'draft' | 'translate'`, one short JSON answer. Both return null when the
// canned answer should be used instead (offline, no key, slow, refused); callers never send anything
// themselves: a draft only fills the composer, a translation only shows under the bubble.

/** What the server needs to suggest a reply (server/assistant.ts DraftInput). */
export interface DraftRequest {
  as: { role: string; name: string }
  to: { role: string; name: string }
  about?: string
  messages: { mine: boolean; text: string }[]
  lang?: 'en' | 'ar'
}

/** A one-shot answer is quick or not at all. */
const SMART_HELP_MS = 12_000

async function askSmartHelp(body: Record<string, unknown>, signal?: AbortSignal): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null
  if (!(await assistantLive())) return null
  const abort = new AbortController()
  const stop = () => abort.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(stop, SMART_HELP_MS)
  try {
    const res = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: abort.signal,
    })
    if (!res.ok) return null
    const answer = (await res.json()) as { text?: unknown }
    return typeof answer.text === 'string' && answer.text.trim() ? answer.text.trim() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

/** ✦ Draft a reply, live. Null → use the canned draft (lib/chat/smartHelp.ts). */
export const draftLive = (draft: DraftRequest, signal?: AbortSignal) =>
  askSmartHelp({ mode: 'draft', messages: [], draft }, signal)

/** Translate, live. Null → use the canned translation (lib/chat/translate.ts). */
export const translateLive = (text: string, to: 'en' | 'ar', signal?: AbortSignal) =>
  askSmartHelp({ mode: 'translate', messages: [], text, to }, signal)
