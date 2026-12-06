import { translateLive } from '../aiAssistant'
import { demoWait, isAutopilotRunning } from '../demo/bus'
import { langOf } from './rules'
import type { ChatRole, Message } from './types'

/**
 * Translate in person-to-person chats (CH-I, 5 Dec 2026). PM-HANDOFF §2.5 and decision 6:
 * translation is a tap on a "Translate" link under a bubble, never automatic.
 *
 * Live translations come from Claude through /api/assistant (mode 'translate'). Offline, or when the
 * live call fails, the canned translations below cover every line of the demo inbox and its canned
 * replies, so the expo phone can show it in Airplane Mode. Anything else gets null ("needs a connection").
 * The Arabic wording needs a native speaker's check before launch.
 */

export type ChatLang = 'en' | 'ar'

/** English ↔ Arabic pairs for the demo lines (lib/chat/demo.ts, demoReplies.ts and the Arabic mock). */
const PAIRS: [en: string, ar: string][] = [
  // Seeded messages
  ['Hi Majed, can our printer and coffee cart start setting up at 3 pm?', 'مرحبًا ماجد، هل يمكن للمطبعة وعربة القهوة البدء بالتجهيز الساعة ٣ عصرًا؟'],
  ['Approved. I’ve told Dana Print House too.', 'تمت الموافقة. وأبلغت دانة للطباعة أيضًا.'],
  ['Yes, the lift opens at 3 pm for set-up. Use Gate B, the loading bay.', 'نعم، المصعد متاح من الساعة ٣ عصرًا للتجهيز. استخدموا البوابة B، منطقة التحميل.'],
  ['Proof of the welcome sign is ready for you to check. We print tomorrow morning.', 'نموذج لوحة الترحيب جاهز لتراجعه. نطبع صباح الغد.'],
  ['Could you start serving at 5:30?', 'هل يمكنكم بدء التقديم الساعة 5:30؟'],
  ['Salam Majed, we arrive with a van at 3:15. Which gate is the loading bay?', 'السلام عليكم ماجد، نصل بسيارة النقل الساعة 3:15. أي بوابة هي منطقة التحميل؟'],
  ['And is there a power socket near the entrance for a lit sign?', 'وهل يوجد مقبس كهرباء قرب المدخل للوحة المضيئة؟'],
  ['Can we set up at 2 pm? We want balloons and a flower wall ready by 4. Is the pool area private on 26 Dec?', 'هل يمكننا التجهيز الساعة ٢ ظهرًا؟ نريد البالونات وجدار الورد جاهزين قبل الساعة ٤. هل منطقة المسبح خاصة يوم ٢٦ ديسمبر؟'],
  ['Hi Sara, yes. 2 pm is fine at no extra cost. The pool area is private for your group. If you need anything, call me on ⟦hidden⟧', 'مرحبًا سارة، نعم. الساعة ٢ ظهرًا مناسبة دون تكلفة إضافية. منطقة المسبح خاصة بمجموعتكم. إن احتجتم أي شيء، اتصلوا بي على ⟦hidden⟧'],
  ['Is the rooftop shaded in the afternoon? We are 30 for a birthday and want to start at 4.', 'هل السطح مظلل بعد الظهر؟ نحن ٣٠ شخصًا لحفل عيد ميلاد ونريد البدء الساعة ٤.'],
  ['Can the catering use the service lift from 16:30?', 'هل يمكن لفريق الضيافة استخدام مصعد الخدمة من الساعة 16:30؟'],
  ['Yes, the service lift is yours from 16:30. See you on Saturday.', 'نعم، مصعد الخدمة متاح لكم من الساعة 16:30. نراكم يوم السبت.'],
  ['Can you print 4 roll-up banners for a launch of 80 people? We would also like 80 name badges.', 'هل يمكنكم طباعة ٤ لافتات رول أب لحفل إطلاق يحضره ٨٠ شخصًا؟ ونود أيضًا ٨٠ بطاقة اسم.'],
  // Canned replies (demoReplies.ts)
  ['Parking is free for up to 15 cars, right by the entrance.', 'المواقف مجانية لما يصل إلى ١٥ سيارة، بجوار المدخل مباشرة.'],
  ['Yes, any licensed caterer is welcome. They use the service door.', 'نعم، نرحب بأي مزود ضيافة مرخص. يستخدمون باب الخدمة.'],
  ['The shade covers about half the space until sunset. After 5 pm it is all in the shade.', 'الظل يغطي نحو نصف المساحة حتى الغروب. بعد الساعة ٥ مساءً يصبح كله في الظل.'],
  ['Yes, you can set up 2 hours before at no extra cost.', 'نعم، يمكنكم التجهيز قبل ساعتين دون تكلفة إضافية.'],
  ['Yes, it is private for your group the whole time.', 'نعم، المكان خاص بمجموعتكم طوال الوقت.'],
  ['Thanks for asking. That works. Send a request when you are ready and I will confirm within 24 hours.', 'شكرًا على سؤالك. هذا مناسب. أرسل طلبًا عندما تكون جاهزًا وسأؤكد خلال ٢٤ ساعة.'],
  ['That works. Gate B is open for you, and the lift is free.', 'مناسب. البوابة B مفتوحة لكم، والمصعد متاح.'],
  ['Thanks, noted. Call me through the app if you need anything on the day.', 'شكرًا، تم. اتصل بي عبر التطبيق إن احتجت أي شيء يوم الفعالية.'],
  ['There are 40 extra chairs on site. We set them out before you arrive.', 'يوجد ٤٠ كرسيًا إضافيًا في المكان. نرتبها قبل وصولكم.'],
  ['Parking is free under the building for 20 cars. Tell your guests to say "Masa7a" at the barrier.', 'المواقف مجانية تحت المبنى لعشرين سيارة. اطلب من ضيوفك ذكر «Masa7a» عند الحاجز.'],
  ['Use Gate B on the Corniche side. The pin is on your pass.', 'استخدموا البوابة B من جهة الكورنيش. الموقع على تذكرتك.'],
  ['You are welcome. See you on the day.', 'العفو. نراكم يوم الفعالية.'],
  ['Noted, thank you. I will make sure it is ready.', 'تم، شكرًا. سأتأكد من تجهيزه.'],
  ['Perfect, thank you. See you at 3:15.', 'ممتاز، شكرًا. نراكم الساعة 3:15.'],
  ['That works for us. We will be there on time.', 'هذا يناسبنا. سنكون هناك في الموعد.'],
  ['Thanks, noted.', 'شكرًا، تم.'],
  ['Yes, we can. We will send you a quote here within the hour.', 'نعم، نستطيع. سنرسل لك عرض سعر هنا خلال ساعة.'],
  ['We arrive at 3:15 with the van and finish by 5.', 'نصل الساعة 3:15 بسيارة النقل وننتهي قبل الساعة ٥.'],
  ['Sure. Proof 2 with a bigger logo comes this afternoon.', 'بالتأكيد. النموذج الثاني بشعار أكبر يصلك بعد الظهر.'],
  ['Thank you. We print it tomorrow morning.', 'شكرًا. نطبعه صباح الغد.'],
  ['Noted, thank you.', 'تم، شكرًا.'],
  ['That helps, thank you. I will send a request tonight.', 'هذا مفيد، شكرًا. سأرسل طلبًا الليلة.'],
  ['Got it, thank you.', 'وصلت، شكرًا.'],
  ['Thank you.', 'شكرًا.'],
  ['Approved, no extra charge. See you then.', 'تمت الموافقة دون رسوم إضافية. نراكم حينها.'],
  ['Thanks, I got your message. I will reply with the details soon.', 'شكرًا، وصلت رسالتك. سأرد بالتفاصيل قريبًا.'],
  // The Arabic thread mock (14-arabic-rtl-thread)
  ['Can set-up start at 3 pm?', 'هل يمكن أن يبدأ التجهيز الساعة ٣ عصرًا؟'],
  ['Yes, the lift is open from 3 for set-up. Use Gate B.', 'نعم، المصعد متاح من الساعة ٣ للتجهيز. استخدموا البوابة B.'],
  ['The coffee cart can park next to Gate B too.', 'يمكن لعربة القهوة الوقوف بجوار البوابة B أيضًا.'],
]

/** Lines with a changing part (a time); `$1` is put back in. */
const PATTERNS: [en: RegExp, toAr: string, ar: RegExp, toEn: string][] = [
  [/^Could you come at (\S+) instead\? The lift is booked until then\.$/, 'هل يمكنكم الحضور الساعة $1 بدلًا من ذلك؟ المصعد محجوز حتى ذلك الوقت.',
    /^هل يمكنكم الحضور الساعة (\S+) بدلًا من ذلك؟ المصعد محجوز حتى ذلك الوقت\.$/, 'Could you come at $1 instead? The lift is booked until then.'],
]

/** Same line, whatever the quotes and spaces. */
const norm = (s: string) => s.trim().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ')

const TO_AR = new Map(PAIRS.map(([en, ar]) => [norm(en), ar]))
const TO_EN = new Map(PAIRS.map(([en, ar]) => [norm(ar), en]))

/** The canned translation of `text` into `to`, or null if this line has none. */
export function cannedTranslation(text: string, to: ChatLang): string | null {
  const key = norm(text)
  const hit = (to === 'ar' ? TO_AR : TO_EN).get(key)
  if (hit) return hit
  for (const [en, toAr, ar, toEn] of PATTERNS) {
    if (to === 'ar' && en.test(key)) return key.replace(en, toAr)
    if (to === 'en' && ar.test(key)) return key.replace(ar, toEn)
  }
  return null
}

/** The viewer's language: the language of their own latest text in the thread, English if none. */
export function viewerLang(msgs: Message[], viewer: ChatRole): ChatLang {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i]
    if (m.from === viewer && m.text?.trim()) return m.lang ?? langOf(m.text)
  }
  return 'en'
}

/** Show a Translate link under this bubble: someone else's text in another language than the viewer's. */
export function needsTranslate(m: Message, viewer: ChatRole, lang: ChatLang): boolean {
  if (m.from === 'system' || m.from === viewer || !m.text?.trim()) return false
  return (m.lang ?? langOf(m.text)) !== lang
}

export interface Translation {
  text: string
  /** From Claude (true) or the canned list (false). */
  live: boolean
}

/**
 * Translates one message when the person taps Translate. Live first, canned if that fails.
 * Null when neither has it (offline and not a demo line): the link says it needs a connection.
 */
export async function translateMessage(text: string, to: ChatLang, signal?: AbortSignal): Promise<Translation | null> {
  // The autopilot always shows the canned translation, so it plays the same offline and online.
  const autopilot = isAutopilotRunning()
  if (autopilot) await demoWait(600, signal)
  const live = autopilot ? null : await translateLive(text, to, signal)
  if (live) return { text: live, live: true }
  const canned = cannedTranslation(text, to)
  return canned ? { text: canned, live: false } : null
}

/** "Translated from English" / "مترجمة من الإنجليزية", in the language of the translation. */
export function translatedFromLabel(from: ChatLang): string {
  return from === 'en' ? 'مترجمة من الإنجليزية' : 'Translated from Arabic'
}
