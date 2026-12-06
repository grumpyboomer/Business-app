import { COORDINATOR_GUEST_THRESHOLD, RENTER_SERVICE_FEE_RATE, SAMPLE_COORDINATOR, SPACE_TYPE_LABEL } from '../config/business'
import { OCCASIONS, type OccasionId } from '../config/occasions'
import { firstName, ownerOfSpace } from '../data/owners'
import { getSpace, SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import { bookingThreadId } from './chat/rules'
import { EMPTY_BRIEF } from './journey'
import { matchSpaces, parseBrief } from './match'
import { PERMIT_DISCLAIMER } from './permits'
import { formatSAR } from './pricing'

/**
 * The Masa7a assistant (AI feature, alpha version): a SCRIPTED mock, no AI model. Keyword rules
 * pick one of a few prepared replies, in Arabic when the message is in Arabic. It can also offer
 * to act in the demo (start a booking, change the booking date, ask the owner) through journey
 * actions the chat screen runs only when the visitor taps the offered button.
 *
 * Guardrails (handoff + CLAUDE.md):
 * - The first message says it is AI and scripted.
 * - It never gives final permit advice: every permit answer ends with the team-confirms line.
 * - Events of COORDINATOR_GUEST_THRESHOLD+ guests, and requests for a person, go to a coordinator.
 * - Every space it shows is an example (the UI badges each card).
 * - No exclamation marks, no promises, no first-person "I".
 */

export type Lang = 'en' | 'ar'

/** Which scripted rule answered: shown in the "Why this answer" sheet. */
export type AssistantRule =
  | 'welcome'
  | 'handoff-guests'
  | 'handoff-person'
  | 'ask-owner'
  | 'change-date'
  | 'booking-info'
  | 'start-booking'
  | 'permits'
  | 'prices'
  | 'spaces'
  | 'fallback'
  /** Written by Claude (lib/aiAssistant.ts), not a scripted rule. */
  | 'live'

/** Something the chat offers to do in the demo. It runs only when the visitor taps it. */
export type AssistantAction =
  /** Select the space, set the date if known, and open its booking screen. */
  | { kind: 'startBooking'; spaceId: string; date: string | null; label: string }
  /** Change the date of the booking in progress (the draft plan, never a confirmed booking). */
  | { kind: 'setDate'; date: string; label: string }
  /** Open a confirmed booking's pass. */
  | { kind: 'openBooking'; ref: string; label: string }
  /**
   * Send a request to the host (Chat, CH-D). With a booking, it goes into the renter ↔ host thread
   * `threadId` as a change request card the host answers there; without one, it starts a question
   * (enquiry) to the host. The chat never changes a booking itself.
   */
  | { kind: 'askOwner'; spaceId: string; request: string; label: string; threadId: string | null; bookingRef: string | null; host: string }

export interface AssistantReply {
  lang: Lang
  /** Paragraphs of the reply. */
  text: string[]
  /** Example spaces to show as cards (always labelled as examples in the UI). */
  spaces?: { id: string; name: string; detail: string }[]
  /** True when the chat is passed to a person (SAMPLE_COORDINATOR). */
  handoff?: boolean
  /** An in-app link to offer, e.g. to describe the event. */
  link?: { to: string; label: string }
  /** A demo action offered as a button. */
  action?: AssistantAction
  /** Follow-up questions to offer as chips after this reply. */
  followUps?: string[]
  /** The rule that answered, and the words that triggered it (honest "Why this answer"). */
  rule: AssistantRule
  matched?: string
}

/** What the chat knows about the visitor's journey, so replies can refer to it. */
export interface AssistantContext {
  /** Today, for "tomorrow" and weekday names. Defaults to now. */
  today?: Date
  /** The space of the booking in progress, if any (journey draft). */
  draftSpaceId?: string | null
  /** The last example space the chat showed or talked about. */
  lastSpaceId?: string | null
  /** Upcoming confirmed bookings (not cancelled), soonest first. The chat never changes them. */
  bookings?: BookingSummary[]
  /** The booking the chat was opened about ("Message host" on a pass), if any. */
  bookingRef?: string | null
}

/** What the chat knows about one upcoming confirmed booking. */
export interface BookingSummary {
  reference: string
  spaceId: string
  /** 'YYYY-MM-DD' */
  date: string | null
  /** 'HH:MM' */
  startTime: string | null
  endTime?: string | null
  occasion: OccasionId | null
  guests: number | null
  status: 'confirmed'
  /** "Team experience: Coffee roasting class" */
  picks?: string[]
  /** "Saudi coffee and dates · 48 people" */
  addOns?: string[]
  /** Vendors on the booking and where each one stands ("Waiting to confirm"). */
  vendors?: { name: string; state: string }[]
}

/** The booking a booking question is about: the one the chat was opened on, else the soonest. */
export function targetBooking(ctx: AssistantContext): BookingSummary | undefined {
  const list = ctx.bookings ?? []
  return (ctx.bookingRef ? list.find((b) => b.reference === ctx.bookingRef) : undefined) ?? list[0]
}

/** "Team day at The Rakah Warehouse" (or just "booking at …" when the booking has no occasion). */
function bookingTitle(b: BookingSummary, space: Space | undefined): string {
  const where = space?.name ?? 'the space'
  return b.occasion ? `${OCCASIONS[b.occasion].label} at ${where}` : `booking at ${where}`
}

/** The space the demo story is built around (the scripted brief matches it first). */
export const DEMO_SPACE_ID = 'rakah-warehouse'

export const QUICK_REPLIES: string[] = [
  'Spaces in Khobar this weekend?',
  'Book the Rakah Warehouse on Thursday',
  'Move my booking to Friday',
  'Ask the owner for early set-up',
  'Is the space licensed?',
  'How much does it cost?',
  'Event for 150 guests',
  'هل المكان مرخص؟',
  'أماكن في الدمام',
]

export const isArabic = (text: string) => /[؀-ۿ]/.test(text)

const PERMIT = /permit|licen[cs]e|licensed|legal|approv|مرخص|ترخيص|تصريح|تصاريح|رخصة/i
const PRICE = /price|cost|how much|\brates?\b|cheap|budget|سعر|اسعار|أسعار|كم|تكلفة/i
const HUMAN = /human|person|someone|agent|call me|coordinator|talk to|موظف|شخص|اتصل|منسق/i
const SPACES_Q = /space|venue|place|warehouse|rooftop|villa|office|shop|farm|istiraha|available|weekend|مكان|أماكن|اماكن|مساحة|مساحات|متاح/i
const BOOK = /\bbook|reserve|احجز|حجز/i
const OWNER = /\bowner\b|\bhost\b|early (?:set[\s-]?up|access)|set[\s-]?up early|المالك|صاحب المكان|المضيف/i
const BOOKING_INFO = /\b(?:my|the) (?:booking|reservation)\b.*\b(?:include|includes|including|cover|details?)\b|\bwhat(?:'s| is| does)\b.*\b(?:in|on|with)? ?my (?:booking|reservation)\b|ماذا يشمل|ايش يشمل|إيش يشمل|تفاصيل حجزي/i
const DATE_CHANGE = /\b(?:move|change|switch|reschedule|shift)\b|غيّ?ر|انقل|أجل|اجل|بدل/i
const GREETING = /^\s*(hi|hello|hey|salam|good (morning|evening)|السلام|مرحبا|هلا|أهلا|اهلا)/i

/** The whole word(s) around the first match, e.g. "licensed" for /licen[cs]e/ (shown in "Why this answer"). */
function firstMatch(re: RegExp, text: string): string | undefined {
  const m = re.exec(text)
  if (!m) return undefined
  let start = m.index
  let end = m.index + m[0].length
  const word = /[\p{L}\p{N}'-]/u
  while (start > 0 && word.test(text[start - 1])) start--
  while (end < text.length && word.test(text[end])) end++
  return text.slice(start, end).trim()
}

// ---------------------------------------------------------------------------
// Dates: "tomorrow", weekday names (English and Arabic) and "10 Dec"
// ---------------------------------------------------------------------------

const WEEKDAYS: [RegExp, number][] = [
  [/\bsun(?:day)?\b|الأحد|الاحد/i, 0],
  [/\bmon(?:day)?\b|الاثنين|الإثنين/i, 1],
  [/\btue(?:s|sday)?\b|الثلاثاء/i, 2],
  [/\bwed(?:nesday)?\b|الأربعاء|الاربعاء/i, 3],
  [/\bthu(?:rs|rsday)?\b|الخميس/i, 4],
  [/\bfri(?:day)?\b|الجمعة/i, 5],
  [/\bsat(?:urday)?\b|السبت/i, 6],
]
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const pad = (n: number) => String(n).padStart(2, '0')
/** Local 'YYYY-MM-DD' (never toISOString: that would shift the day in UTC+3). */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/**
 * Reads a day out of a message, relative to `today`. Weekdays mean the next one after today
 * (today's weekday means next week). Returns 'YYYY-MM-DD' or null.
 */
export function parseDay(text: string, today: Date = new Date()): string | null {
  if (/\btomorrow\b|بكرة|بكره|غدا|غداً/i.test(text)) return isoDay(addDays(today, 1))
  const dm = text.match(/\b(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i)
  if (dm) {
    const day = Number(dm[1])
    const month = MONTHS.indexOf(dm[2].toLowerCase())
    let d = new Date(today.getFullYear(), month, day)
    if (d.getMonth() !== month) return null
    if (d < addDays(today, 0)) d = new Date(today.getFullYear() + 1, month, day)
    return isoDay(d)
  }
  const wd = WEEKDAYS.find(([re]) => re.test(text))
  if (wd) {
    const diff = (wd[1] - today.getDay() + 7) % 7 || 7
    return isoDay(addDays(today, diff))
  }
  return null
}

/** 'Thu 10 Dec' (English) or '10 ديسمبر' style (Arabic), from 'YYYY-MM-DD'. */
export function formatDay(iso: string, lang: Lang = 'en'): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

// ---------------------------------------------------------------------------
// Spaces named in a message
// ---------------------------------------------------------------------------

const NAME_STOP = new Set(['the', 'second', 'view', 'house', 'studio', 'street', 'corner', 'floor', 'road', 'half', 'moon', 'prince', 'king', 'fahd'])

/** Words that pick out one example space, e.g. "rakah", "corniche", "istiraha". */
function nameWords(space: Space): string[] {
  return space.name
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !NAME_STOP.has(w))
}

/** The example space a message names, if any (first in SPACES order wins). */
export function spaceNamedIn(text: string): Space | undefined {
  const t = text.toLowerCase()
  return SPACES.find((s) => nameWords(s).some((w) => new RegExp(`\\b${w}\\b`).test(t)))
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

/** The first message in the chat: says it is an AI assistant (the header says whether replies are live). */
export function welcome(lang: Lang = 'en'): AssistantReply {
  return lang === 'ar'
    ? {
        lang,
        rule: 'welcome',
        text: [
          'مساعد Masa7a بالذكاء الاصطناعي.',
          'اسأل عن المساحات أو الأسعار أو خطوات التصاريح المحتملة. ويمكنه أيضاً بدء حجز أو تغيير تاريخه أو سؤال المالك.',
        ],
      }
    : {
        lang,
        rule: 'welcome',
        text: [
          "Masa7a's AI assistant here.",
          'Ask about spaces, prices or likely permit steps. It can also start a booking, change its date or ask the owner for you.',
        ],
        followUps: ['Spaces in Khobar this weekend?', 'Book the Rakah Warehouse on Thursday', 'Is the space licensed?'],
      }
}

function handoff(lang: Lang, guests: number | null, matched?: string): AssistantReply {
  const c = SAMPLE_COORDINATOR
  const rule: AssistantRule = guests ? 'handoff-guests' : 'handoff-person'
  if (lang === 'ar') {
    return {
      lang,
      rule,
      matched,
      handoff: true,
      text: [
        guests ? `فعالية لـ ${guests} ضيف تحتاج منسقاً من فريقنا يتابعها معك.` : 'سيتم تحويلك الآن لمنسق من فريقنا.',
        `${c.name} سيتواصل معك هنا (${c.hours}).`,
      ],
    }
  }
  return {
    lang,
    rule,
    matched,
    handoff: true,
    text: [
      guests ? `An event for ${guests} guests gets a named coordinator from our team, so this chat goes to a person.` : 'This chat goes to a person on our team.',
      `${c.name} replies here (${c.hours}).`,
    ],
  }
}

function permits(lang: Lang, matched?: string): AssistantReply {
  if (lang === 'ar') {
    return {
      lang,
      rule: 'permits',
      matched,
      text: [
        'فريقنا يفحص كل مساحة قبل نشرها: الملكية والتراخيص والسلامة. لا نعرض إلا المساحات التي تحققنا من رخصة البلدية وموافقة الدفاع المدني الخاصة بها.',
        'الخطوات المحتملة لفعاليتك: تصريح من الهيئة العامة للترفيه إذا كانت عامة أو بتذاكر (حوالي 30 يوم عمل)، وخطة سلامة عبر وزارة الداخلية.',
        'هذه خطوات محتملة فقط وليست استشارة نهائية. فريق Masa7a يؤكد التصاريح لفعاليتك.',
      ],
    }
  }
  return {
    lang,
    rule: 'permits',
    matched,
    text: [
      'Our team checks every space before it goes live: ownership, licences and safety. Only spaces with a checked municipal licence and Civil Defense approval are listed.',
      'Likely steps for your event: a General Entertainment Authority permit if it is public or ticketed (about 30 working days, applied for by a registered organiser) and a safety plan through the Ministry of Interior. Private events not open to the public usually need no GEA permit.',
      PERMIT_DISCLAIMER,
    ],
    followUps: ['How much does it cost?', 'Book the Rakah Warehouse on Thursday'],
  }
}

function prices(lang: Lang, matched?: string): AssistantReply {
  const hourly = SPACES.map((s) => s.pricePerHour)
  const from = formatSAR(Math.min(...hourly))
  const to = formatSAR(Math.max(...hourly))
  const fee = Math.round(RENTER_SERVICE_FEE_RATE * 100)
  if (lang === 'ar') {
    return {
      lang,
      rule: 'prices',
      matched,
      text: [
        `المساحات من ${from} إلى ${to} للساعة، أو بسعر يومي أوفر لليوم الكامل.`,
        `الأثاث والإضاءة والصوتيات والتنظيف والأمن إضافات اختيارية، مع رسوم خدمة ${fee}٪.`,
      ],
      link: { to: '/find', label: 'اعرض المساحات المناسبة' },
    }
  }
  return {
    lang,
    rule: 'prices',
    matched,
    text: [
      `Spaces run from ${from} to ${to} an hour, or a day rate that is cheaper for a full day.`,
      `Furniture, lighting, AV, cleaning and security are optional add-ons, with a ${fee}% service fee.`,
    ],
    link: { to: '/find', label: 'Find spaces for my event' },
    followUps: ['Spaces in Khobar this weekend?', 'Is the space licensed?'],
  }
}

export function cardFor(space: Space) {
  return {
    id: space.id,
    name: space.name,
    detail: `${SPACE_TYPE_LABEL[space.type]} · ${space.city} · up to ${space.capacity} guests · from ${formatSAR(space.pricePerHour)}/hour`,
  }
}

function spaces(lang: Lang, message: string, matched?: string): AssistantReply {
  const brief = { ...EMPTY_BRIEF, freeText: message }
  const top = matchSpaces(brief).slice(0, 3)
  const city = parseBrief(message).city
  const cards = top.map((m) => cardFor(m.space))
  if (lang === 'ar') {
    return {
      lang,
      rule: 'spaces',
      matched,
      text: [
        city ? `هذه بعض المساحات القريبة من ${city === 'Al Khobar' ? 'الخبر' : city === 'Dammam' ? 'الدمام' : 'الظهران'}:` : 'هذه بعض المساحات:',
        'لا تظهر الحجوزات الفعلية في هذه النسخة التجريبية؛ المنسق يؤكد التواريخ المتاحة.',
      ],
      spaces: cards,
      link: { to: '/find', label: 'صف فعاليتك' },
    }
  }
  return {
    lang,
    rule: 'spaces',
    matched,
    text: [
      city ? `${cards.length} spaces in or near ${city.replace('Al ', '')}:` : `${cards.length} spaces:`,
      'Live availability is not shown in this demo; a coordinator confirms open dates before you book.',
    ],
    spaces: cards,
    link: { to: '/find', label: 'Describe your event' },
    followUps: ['Book the Rakah Warehouse on Thursday', 'How much does it cost?'],
  }
}

function startBooking(lang: Lang, space: Space, date: string | null, matched?: string): AssistantReply {
  const when = date ? formatDay(date, lang) : null
  if (lang === 'ar') {
    return {
      lang,
      rule: 'start-booking',
      matched,
      text: [when ? `جاهز لبدء حجز ${space.name} يوم ${when}.` : `جاهز لبدء حجز ${space.name}.`, 'تختار الوقت والمدة وتوقّع بنفسك في شاشة الحجز. لا يتم الدفع من المحادثة.'],
      spaces: [cardFor(space)],
      action: { kind: 'startBooking', spaceId: space.id, date, label: 'ابدأ الحجز' },
    }
  }
  return {
    lang,
    rule: 'start-booking',
    matched,
    text: [
      when ? `Ready to start a booking at ${space.name} for ${when}.` : `Ready to start a booking at ${space.name}.`,
      'You pick the time and length and sign on the booking screen yourself. Nothing is paid from the chat.',
    ],
    spaces: [cardFor(space)],
    action: { kind: 'startBooking', spaceId: space.id, date, label: when ? `Start booking for ${when}` : 'Start booking' },
  }
}

function changeDate(lang: Lang, date: string | null, ctx: AssistantContext, matched?: string): AssistantReply {
  // A confirmed booking is never changed from the chat (R1 #4): the change goes to the host as a request.
  const booked = targetBooking(ctx)
  if (booked) {
    const space = getSpace(booked.spaceId)
    const when = booked.date ? `${formatDay(booked.date, lang)}${booked.startTime ? (lang === 'ar' ? ` الساعة ${booked.startTime}` : ` at ${booked.startTime}`) : ''}` : null
    const open = { kind: 'openBooking' as const, ref: booked.reference }
    if (lang === 'ar') {
      // Arabic: needs a native check (BK-B, AC-B4).
      return {
        lang,
        rule: 'change-date',
        matched,
        text: [
          `حجزك ${booked.reference} في ${space?.name ?? 'المكان'}${when ? ` يوم ${when}` : ''}.`,
          'تغيير الموعد يُرسل إلى المضيف كطلب، ويبقى حجزك كما هو حتى يرد.',
        ],
        action: { ...open, label: `افتح الحجز ${booked.reference}` },
      }
    }
    return {
      lang,
      rule: 'change-date',
      matched,
      text: [
        `Your ${bookingTitle(booked, space)} is on ${when ?? 'a date still to be set'} (${booked.reference}).`,
        'Changing it goes to the host as a request; your booking stays as it is until they answer.',
      ],
      action: { ...open, label: `Open booking ${booked.reference}` },
      followUps: ['What does my booking include?', 'Ask the host for early set-up'],
    }
  }
  const draftSpace = ctx.draftSpaceId ? getSpace(ctx.draftSpaceId) : undefined
  if (!date) {
    return lang === 'ar'
      ? { lang, rule: 'change-date', matched, text: ['أي يوم تريد؟ اكتب مثلاً "الجمعة" أو "10 Dec".'] }
      : { lang, rule: 'change-date', matched, text: ['Which day would you like? Try "Friday" or "10 Dec".'], followUps: ['Move my booking to Friday'] }
  }
  const when = formatDay(date, lang)
  if (!draftSpace) {
    // Nothing booked and no plan: say so, and offer to start one at the space talked about (or the demo space).
    const space = getSpace(ctx.lastSpaceId ?? '') ?? getSpace(DEMO_SPACE_ID)!
    const reply = startBooking(lang, space, date, matched)
    return {
      ...reply,
      rule: 'change-date',
      text: [lang === 'ar' ? 'لا يوجد حجز بعد.' : 'There is nothing booked yet.', ...reply.text],
      link: { to: '/', label: lang === 'ar' ? 'ابحث عن مساحة' : 'Find a space' },
    }
  }
  if (lang === 'ar') {
    return {
      lang,
      rule: 'change-date',
      matched,
      text: [`تغيير التاريخ في خطة ${draftSpace.name} إلى ${when}؟`, 'المنسق يؤكد التوفر قبل الحجز.'],
      action: { kind: 'setDate', date, label: `غيّر إلى ${when}` },
    }
  }
  return {
    lang,
    rule: 'change-date',
    matched,
    text: [`Change the date in your plan for ${draftSpace.name} to ${when}?`, 'A coordinator confirms availability before you book.'],
    action: { kind: 'setDate', date, label: `Change to ${when}` },
    followUps: ['Ask the owner for early set-up'],
  }
}

/** "What does my booking include?": the next booking's space, hours, picks, add-ons and vendors (P1-10). */
function bookingInfo(lang: Lang, ctx: AssistantContext, matched?: string): AssistantReply {
  const b = targetBooking(ctx)
  if (!b) {
    const draftSpace = ctx.draftSpaceId ? getSpace(ctx.draftSpaceId) : undefined
    if (lang === 'ar') {
      return { lang, rule: 'booking-info', matched, text: [draftSpace ? `خطتك في ${draftSpace.name} لم تُحجز بعد.` : 'لا يوجد حجز بعد.'], link: draftSpace ? { to: `/book/${draftSpace.id}`, label: 'أكمل الحجز' } : { to: '/', label: 'ابحث عن مساحة' } }
    }
    return {
      lang,
      rule: 'booking-info',
      matched,
      text: [draftSpace ? `Your plan for ${draftSpace.name} is not booked yet.` : 'There is nothing booked yet.'],
      link: draftSpace ? { to: `/book/${draftSpace.id}`, label: 'Finish booking' } : { to: '/', label: 'Find a space' },
    }
  }
  const space = getSpace(b.spaceId)
  const day = b.date ? formatDay(b.date, lang) : null
  const hours = b.startTime ? `${b.startTime}${b.endTime ? `–${b.endTime}` : ''}` : null
  const open = { kind: 'openBooking' as const, ref: b.reference }
  if (lang === 'ar') {
    // Arabic: needs a native check (BK-B, AC-B4).
    const text = [`حجز ${b.reference}: ${space?.name ?? 'المكان'}${day ? `، ${day}` : ''}${hours ? `، ${hours}` : ''}${b.guests ? `، ${b.guests} ضيف` : ''}.`]
    if (b.picks?.length) text.push(`اختياراتك: ${b.picks.join('، ')}.`)
    if (b.addOns?.length) text.push(`الإضافات: ${b.addOns.join('، ')}.`)
    if (b.vendors?.length) text.push(`المزودون: ${b.vendors.map((v) => `${v.name} (${v.state})`).join('، ')}.`)
    if (!b.picks?.length && !b.addOns?.length) text.push('المكان فقط، بدون إضافات.')
    return { lang, rule: 'booking-info', matched, text, action: { ...open, label: `افتح الحجز ${b.reference}` } }
  }
  const text = [`${b.reference} · ${space?.name ?? 'The space'}${day ? `, ${day}` : ''}${hours ? `, ${hours}` : ''}${b.guests ? `, ${b.guests} guests` : ''}.`]
  if (b.picks?.length) text.push(`Your picks: ${b.picks.join('; ')}.`)
  if (b.addOns?.length) text.push(`Add-ons: ${b.addOns.join('; ')}.`)
  if (b.vendors?.length) text.push(`Vendors: ${b.vendors.map((v) => `${v.name} (${v.state.toLowerCase()})`).join('; ')}.`)
  if (!b.picks?.length && !b.addOns?.length) text.push('Just the space, with no add-ons.')
  return { lang, rule: 'booking-info', matched, text, action: { ...open, label: `Open booking ${b.reference}` }, followUps: ['Ask the host for early set-up'] }
}

/** The request a host message is about, from its words. */
function hostRequest(message: string): { en: string; ar: string } {
  const after = /\bhost\s*:\s*(.+)$/i.exec(message)?.[1]?.trim()
  if (after) return { en: after.charAt(0).toUpperCase() + after.slice(1), ar: after }
  if (/early|set[\s-]?up|تجهيز|مبكر/i.test(message)) return { en: 'Set-up access 1 hour early', ar: 'التجهيز قبل ساعة' }
  if (/chairs?|seats?|كراس|كراسي/i.test(message)) return { en: 'Extra chairs', ar: 'كراسي إضافية' }
  if (/parking|مواقف/i.test(message)) return { en: 'Parking for guests', ar: 'مواقف للضيوف' }
  return { en: 'A question about the space', ar: 'سؤال عن المكان' }
}

function askOwner(lang: Lang, ctx: AssistantContext, message: string, matched?: string): AssistantReply {
  // The space: one named in the message, else the booking the chat was opened on, the plan, the next booking, the last space talked about.
  const ref = /MS7-\d+/i.exec(message)?.[0]?.toUpperCase() ?? ctx.bookingRef
  const opened = ref ? (ctx.bookings ?? []).find((b) => b.reference === ref) : undefined
  const named = spaceNamedIn(message)
  const space =
    named ?? getSpace(opened?.spaceId ?? '') ?? getSpace(ctx.draftSpaceId ?? '') ?? getSpace(targetBooking(ctx)?.spaceId ?? '') ?? getSpace(ctx.lastSpaceId ?? '') ?? getSpace(DEMO_SPACE_ID)!
  const booking = (ctx.bookings ?? []).find((b) => b.spaceId === space.id && (!opened || b.reference === opened.reference))
  const request = hostRequest(message)
  const owner = ownerOfSpace(space.id)
  const host = owner ? firstName(owner) : 'the host'
  const threadId = booking && owner ? bookingThreadId(booking.reference, owner.id) : null
  const base = { kind: 'askOwner' as const, spaceId: space.id, threadId, bookingRef: booking?.reference ?? null, host }
  if (lang === 'ar') {
    return {
      lang,
      rule: 'ask-owner',
      matched,
      text: booking
        ? [`يمكن إرسال طلبك إلى ${host} في محادثتك معه عن الحجز ${booking.reference}: "${request.ar}".`, `يرد ${host} هناك، ولا يتغير شيء قبل موافقة المضيف.`]
        : [`يمكن إرسال سؤالك إلى ${host}، مضيف ${space.name}: "${request.ar}".`, 'السؤال مجاني ولا يحجز شيئًا.'],
      action: { ...base, request: request.ar, label: `أرسل إلى ${host}` },
    }
  }
  return {
    lang,
    rule: 'ask-owner',
    matched,
    text: booking
      ? [`This can go to ${host} in your chat about ${booking.reference}: "${request.en}".`, `${host} answers there. Nothing changes until the host approves.`]
      : [`This can go to ${host}, the host of ${space.name}, as a question: "${request.en}".`, 'Asking is free and holds nothing.'],
    action: { ...base, request: request.en, label: booking ? `Send to ${host}` : `Ask ${host}` },
  }
}

function fallback(lang: Lang): AssistantReply {
  return lang === 'ar'
    ? { lang, rule: 'fallback', text: ['هذه نسخة تجريبية بردود جاهزة، فهي تعرف أشياء محدودة: المساحات، والأسعار، وخطوات التصاريح، والحجز.', 'اكتب "موظف" للتحويل إلى منسق من الفريق.'] }
    : {
        lang,
        rule: 'fallback',
        text: ['This is a scripted demo, so it only knows a few things: spaces, prices, likely permit steps and bookings.', 'Type "person" to reach a coordinator.'],
        followUps: ['Spaces in Khobar this weekend?', 'Is the space licensed?'],
      }
}

/**
 * Picks the scripted reply for a message. Order matters: big events and people first, then the
 * demo actions (owner, date change, booking), then permits before prices before spaces.
 */
export function assistantReply(message: string, ctx: AssistantContext = {}): AssistantReply {
  const lang: Lang = isArabic(message) ? 'ar' : 'en'
  const today = ctx.today ?? new Date()
  const guests = parseBrief(message).guests
  if (guests !== null && guests >= COORDINATOR_GUEST_THRESHOLD) return handoff(lang, guests, `${guests} guests`)
  const human = firstMatch(HUMAN, message)
  if (human) return handoff(lang, null, human)
  const owner = firstMatch(OWNER, message)
  if (owner) return askOwner(lang, ctx, message, owner)
  const day = parseDay(message, today)
  const move = firstMatch(DATE_CHANGE, message)
  if (move) return changeDate(lang, day, ctx, move)
  const info = firstMatch(BOOKING_INFO, message)
  if (info) return bookingInfo(lang, ctx, info)
  const book = firstMatch(BOOK, message)
  const named = spaceNamedIn(message)
  if (book && (named || day)) return startBooking(lang, named ?? getSpace(ctx.lastSpaceId ?? '') ?? getSpace(DEMO_SPACE_ID)!, day, book)
  const permit = firstMatch(PERMIT, message)
  if (permit) return permits(lang, permit)
  const price = firstMatch(PRICE, message)
  if (price) return prices(lang, price)
  const spaceWord = firstMatch(SPACES_Q, message) ?? parseBrief(message).city ?? undefined
  if (spaceWord) return spaces(lang, message, spaceWord)
  if (book) {
    const p = prices(lang, book)
    return { ...p, text: p.text.slice(0, 1) }
  }
  if (GREETING.test(message)) return welcome(lang)
  return fallback(lang)
}

/** Plain-language name of each rule, for the "Why this answer" sheet. */
export const RULE_LABEL: Record<AssistantRule, string> = {
  welcome: 'Greeting',
  'handoff-guests': `Events of ${COORDINATOR_GUEST_THRESHOLD}+ guests go to a person`,
  'handoff-person': 'Asked for a person',
  'ask-owner': 'A request for the owner',
  'change-date': 'A date change',
  'booking-info': 'A question about your booking',
  'start-booking': 'A booking request',
  permits: 'A permit or licence question',
  prices: 'A price question',
  spaces: 'A question about spaces',
  fallback: 'No rule matched',
  live: 'Written by Claude, an AI model',
}

/** Scripted rules that act in the app or pass to a person: these never go to the live model. */
export const SCRIPTED_ONLY: readonly AssistantRule[] = ['handoff-guests', 'handoff-person', 'ask-owner', 'change-date', 'booking-info', 'start-booking']
