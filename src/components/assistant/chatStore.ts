import { useSyncExternalStore } from 'react'
import { getSpace } from '../../data/spaces'
import { askLive, localToday, type LiveTurn } from '../../lib/aiAssistant'
import { assistantReply, cardFor, SCRIPTED_ONLY, welcome, type AssistantContext, type AssistantReply } from '../../lib/assistant'

/**
 * The assistant chat, kept outside React so it survives leaving the Assistant tab (a space card
 * opens the space page; the stack unmounts the chat) and a refresh (sessionStorage). Reset demo
 * on /demo clears it with resetChat().
 */

export type ChatMessage =
  | { id: number; from: 'you'; text: string }
  /** `nudge`: worth a badge on the pinned row in Chat (e.g. "Majed approved your request"). */
  | { id: number; from: 'bot'; reply: AssistantReply; actionDone?: boolean; nudge?: boolean }
  /** A small centred note: "Date changed", "Request sent", "Passed to a person". */
  | { id: number; from: 'note'; text: string }

export interface ChatState {
  messages: ChatMessage[]
  typing: boolean
  /** A live reply is still arriving (its bubble grows as the words come in). */
  streaming: boolean
  /** The last example space the chat showed, so "book it" knows which one. */
  lastSpaceId: string | null
  /** The newest message id the visitor has seen on the assistant page (for the pinned row's badge). */
  seenUpTo?: number
}

const KEY = 'masa7a-chat-v1'

function fresh(): ChatState {
  return { messages: [{ id: 0, from: 'bot', reply: welcome() }], typing: false, streaming: false, lastSpaceId: null }
}

function load(): ChatState {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return fresh()
    const saved = JSON.parse(raw) as ChatState
    if (!Array.isArray(saved.messages) || saved.messages.length === 0) return fresh()
    return { ...saved, typing: false, streaming: false }
  } catch {
    return fresh()
  }
}

let state: ChatState = typeof window === 'undefined' ? fresh() : load()
const listeners = new Set<() => void>()
let typingTimer: ReturnType<typeof setTimeout> | undefined

function set(next: ChatState) {
  state = next
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...state, typing: false, streaming: false }))
  } catch {
    // Storage blocked: the chat still works, it just won't survive a refresh.
  }
  listeners.forEach((l) => l())
}

const nextId = () => state.messages.reduce((max, m) => Math.max(max, m.id), 0) + 1

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const snapshot = () => state

export function useChat(): ChatState {
  return useSyncExternalStore(subscribe, snapshot)
}

/** Typing time grows a little with the reply's length: 650–1300 ms. */
export function typingMs(reply: AssistantReply): number {
  const chars = reply.text.join(' ').length
  return Math.min(1300, 650 + chars * 2)
}

/** The conversation so far, as the live model sees it (notes and the welcome are left out). */
function liveTurns(): LiveTurn[] {
  return state.messages.flatMap((m): LiveTurn[] =>
    m.from === 'you' ? [{ role: 'user', text: m.text }] : m.from === 'bot' && m.reply.rule !== 'welcome' ? [{ role: 'assistant', text: m.reply.text.join('\n\n') }] : [],
  )
}

const paragraphs = (text: string) => text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)

/**
 * Sends the visitor's message. Replies that act in the app (start a booking, change its date, ask
 * the owner) or pass to a person stay scripted. Everything else goes to Claude when live replies
 * are on, streaming into a growing bubble; offline or on any failure the scripted reply follows
 * after the typing dots, as before.
 */
export function sendMessage(text: string, ctx: AssistantContext): void {
  const t = text.trim()
  if (!t || state.typing || state.streaming) return
  const reply = assistantReply(t, { ...ctx, lastSpaceId: ctx.lastSpaceId ?? state.lastSpaceId })
  set({ ...state, typing: true, messages: [...state.messages, { id: nextId(), from: 'you', text: t }] })
  clearTimeout(typingTimer)
  const scripted = () => {
    typingTimer = setTimeout(() => addBotReply(reply), typingMs(reply))
  }
  if (SCRIPTED_ONLY.includes(reply.rule)) return scripted()

  const started = state.messages.length
  let liveId: number | null = null
  const show = (soFar: string, done: Partial<AssistantReply> = {}) => {
    const live: AssistantReply = { lang: reply.lang, rule: 'live', text: paragraphs(soFar), ...done }
    if (liveId === null) {
      liveId = nextId()
      set({ ...state, typing: false, streaming: true, messages: [...state.messages, { id: liveId, from: 'bot', reply: live }] })
    } else {
      set({ ...state, messages: state.messages.map((m) => (m.id === liveId && m.from === 'bot' ? { ...m, reply: live } : m)) })
    }
  }
  void askLive(liveTurns(), { today: localToday(), draftSpaceId: ctx.draftSpaceId ?? null }, (soFar) => {
    // A reset during the reply leaves the old answer out of the new chat.
    if (state.messages.length >= started) show(soFar)
  }).then((result) => {
    if (state.messages.length < started) return
    if (!result) {
      set({ ...state, streaming: false })
      return scripted()
    }
    const spaces = result.spaces.flatMap((id) => {
      const s = getSpace(id)
      return s ? [cardFor(s)] : []
    })
    show(result.text, { spaces: spaces.length ? spaces : undefined, followUps: result.followUps.length ? result.followUps : undefined })
    set({ ...state, typing: false, streaming: false, lastSpaceId: spaces[0]?.id ?? state.lastSpaceId })
  })
}

export function addBotReply(reply: AssistantReply, opts: { nudge?: boolean } = {}): void {
  const lastSpaceId = reply.spaces?.[0]?.id ?? (reply.action && 'spaceId' in reply.action ? reply.action.spaceId : null) ?? state.lastSpaceId
  const msg: ChatMessage = { id: nextId(), from: 'bot', reply, ...(opts.nudge && { nudge: true }) }
  set({ ...state, typing: false, streaming: false, lastSpaceId, messages: [...state.messages, msg] })
}

/** The visitor has seen every message so far (the assistant page calls this while open). */
export function markAssistantSeen(): void {
  const top = state.messages.at(-1)?.id ?? 0
  if ((state.seenUpTo ?? 0) < top) set({ ...state, seenUpTo: top })
}

export interface AssistantPreview {
  /** The last line of the chat, for the pinned row ("You: …" for the visitor's own). */
  text: string
  /** Unseen nudges. The assistant never counts as a person: it is unread only with a nudge. */
  unread: number
}

function preview(s: ChatState): AssistantPreview {
  const last = [...s.messages].reverse().find((m) => m.from !== 'note') ?? s.messages.at(-1)
  const text = !last ? '' : last.from === 'bot' ? last.reply.text.join(' ') : last.from === 'you' ? `You: ${last.text}` : last.text
  const unread = s.messages.filter((m) => m.from === 'bot' && m.nudge && m.id > (s.seenUpTo ?? 0)).length
  return { text, unread }
}

let previewCache: { from: ChatState; value: AssistantPreview } | null = null
const previewSnapshot = () => {
  if (previewCache?.from !== state) previewCache = { from: state, value: preview(state) }
  return previewCache.value
}

/** For the pinned "Masa7a assistant" row in Chat (CH-B). */
export function useAssistantPreview(): AssistantPreview {
  return useSyncExternalStore(subscribe, previewSnapshot)
}

export function addNote(text: string): void {
  set({ ...state, messages: [...state.messages, { id: nextId(), from: 'note', text }] })
}

export function markActionDone(id: number): void {
  set({ ...state, messages: state.messages.map((m) => (m.id === id && m.from === 'bot' ? { ...m, actionDone: true } : m)) })
}

export function resetChat(): void {
  clearTimeout(typingTimer)
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
  set(fresh())
}
