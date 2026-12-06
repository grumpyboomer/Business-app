// Masa7a emoji vocabulary, from Research/Full app benchmark (6 Dec)/05 UI system & emoji/EMOJI-SYSTEM.md.
//
// Every emoji here is a Unicode character, not an image. On the expo iPhone it renders as
// Apple Color Emoji, the same art as Baraa's library (G:\My Drive\Emojis\Emojis). The PNGs are
// for previewing only and are never shipped: Apple licenses that art for its own platforms.
//
// Rules (EMOJI-SYSTEM.md §3):
// - An emoji sits BESIDE a text label, never instead of one.
// - Decorative emoji are aria-hidden (use <Emoji> from components/ui/Emoji.tsx, which does it).
// - Never next to a price or amount, in legal or licence text, in an error message, on a button
//   that already has an icon, or as the AI mark (AI keeps the brand AI tag and its ✦ glyph).
// - One meaning per emoji. Change this file, not page code, to change an emoji.
// - Every character is in Unicode 13.0 or earlier, so it renders on iOS 14.2+ (iPhone 12 on
//   iOS 15–18 is safe). Checked against Python 3.10's unicodedata (Unicode 13.0.0).

/** The three kinds of account (lib/tabs.ts Role). */
export const ROLE_EMOJI = {
  renter: '🎈', // U+1F388 · Balloon · #2917
  owner: '🔑', // U+1F511 · Key · #3357
  vendor: '🧰', // U+1F9F0 · Toolbox · #3382
} as const
export type RoleEmojiKey = keyof typeof ROLE_EMOJI

/** Event types (config/business.ts EventType). One emoji per event type. */
export const EVENT_EMOJI = {
  'business-meeting': '💼', // U+1F4BC · Briefcase · #3330
  workshop: '🛠️', // U+1F6E0 U+FE0F · Hammer And Wrench · #3363
  hackathon: '💻', // U+1F4BB · Laptop · #3255
  conference: '🎤', // U+1F3A4 · Microphone · #3230
  'company-gathering': '🤝', // U+1F91D · Handshake · #360
  'pop-up': '🛍️', // U+1F6CD U+FE0F · Shopping Bags · #3192
  'product-launch': '🚀', // U+1F680 · Rocket · #3124
  'brand-activation': '📣', // U+1F4E3 · Megaphone · #3220
  exhibition: '🖼️', // U+1F5BC U+FE0F · Framed Picture · #2987
  'birthday-party': '🎂', // U+1F382 · Birthday Cake · #2875
  'new-baby': '🍼', // U+1F37C · Baby Bottle · #2884
  'friends-gathering': '🫂', // U+1FAC2 · People Hugging · #2553
  'family-gathering': '🏡', // U+1F3E1 · House With Garden · #3014
  'private-gathering': '🛋️', // U+1F6CB U+FE0F · Couch And Lamp · #3402
  'eid-gathering': '🌙', // U+1F319 · Crescent Moon · #2742
  engagement: '💍', // U+1F48D · Ring · #3213
  wedding: '💞', // U+1F49E · Revolving Hearts · #3436
  graduation: '🎓', // U+1F393 · Graduation Cap · #3207
  'cafe-quiet-hours': '☕', // U+2615 · Hot Beverage · #2886
  'team-movie-night': '🍿', // U+1F37F · Popcorn · #2849
  'year-end-celebration': '🎊', // U+1F38A · Confetti Ball · #2919
  'team-day': '🏆', // U+1F3C6 · Trophy · #2931
  'corporate-offsite': '🧭', // U+1F9ED · Compass · #2995
  'team-retreat': '🏕️', // U+1F3D5 U+FE0F · Camping · #3001
  'sunset-dinner': '🌅', // U+1F305 · Sunrise · #3043
  'photo-shoot': '📸', // U+1F4F8 · Camera With Flash · #3272
  shoot: '📸', // U+1F4F8 · Camera With Flash · #3272
  'video-shoot': '🎬', // U+1F3AC · Clapper Board · #3269
  podcast: '🎙️', // U+1F399 U+FE0F · Studio Microphone · #3227
  'pool-party': '🏊', // U+1F3CA · Person Swimming · #1893
  football: '⚽', // U+26BD · Soccer Ball · #2936
} as const
export type EventEmojiKey = keyof typeof EVENT_EMOJI

/**
 * The three category doors at the top of Explore (config/exploreCategories.ts, 6 Dec, Baraa).
 * Production shares 🎬 with its video shoot; Events shares 🎉 with the moments.
 */
export const CATEGORY_EMOJI = {
  events: '🎉', // U+1F389 · Party Popper · #2918
  personal: '🙂', // U+1F642 · Slightly Smiling Face · #8
  production: '🎬', // U+1F3AC · Clapper Board · #3269
} as const
export type CategoryEmojiKey = keyof typeof CATEGORY_EMOJI

/** Space types (config/business.ts SpaceType). */
export const SPACE_EMOJI = {
  warehouse: '🏭', // U+1F3ED · Factory · #3025
  shop: '🏪', // U+1F3EA · Convenience Store · #3022
  rooftop: '🌆', // U+1F306 · Cityscape At Dusk · #3044
  cafe: '☕', // U+2615 · Hot Beverage · #2886
  farm: '🌴', // U+1F334 · Palm Tree · #2719
  heritage: '🧱', // U+1F9F1 · Brick · #3009
  office: '🏢', // U+1F3E2 · Office Building · #3015
  'beach-house': '🏖️', // U+1F3D6 U+FE0F · Beach With Umbrella · #3002
  studio: '🎞️', // U+1F39E U+FE0F · Film Frames · #3267
} as const
export type SpaceEmojiKey = keyof typeof SPACE_EMOJI

/** Amenities. Space data stores free text, so use amenityEmoji(label) below. */
export const AMENITY_EMOJI = {
  parking: '🅿️', // U+1F17F U+FE0F · P Button · #3633
  ac: '❄️', // U+2744 U+FE0F · Snowflake · #2773
  wifi: '📶', // U+1F4F6 · Antenna Bars · #3561
  kitchen: '🍳', // U+1F373 · Cooking · #2843
  coffee: '☕', // U+2615 · Hot Beverage · #2886
  stage: '🎭', // U+1F3AD · Performing Arts · #2986
  sound: '🔊', // U+1F50A · Speaker High Volume · #3218
  screen: '📽️', // U+1F4FD U+FE0F · Film Projector · #3268
  lift: '🛗', // U+1F6D7 · Elevator · #3470
  washroom: '🚻', // U+1F6BB · Restroom · #3477
  accessible: '♿', // U+267F · Wheelchair Symbol · #3474
  power: '🔌', // U+1F50C · Electric Plug · #3254
  majlis: '🛋️', // U+1F6CB U+FE0F · Couch And Lamp · #3402
  seating: '🪑', // U+1FA91 · Chair · #3403
  pool: '🏊', // U+1F3CA · Person Swimming · #1893
  sea: '🌊', // U+1F30A · Water Wave · #2779
  garden: '🌳', // U+1F333 · Deciduous Tree · #2718
  outdoor: '⛱️', // U+26F1 U+FE0F · Umbrella On Ground · #2771
  firepit: '🔥', // U+1F525 · Fire · #2777
  prayer: '🕌', // U+1F54C · Mosque · #3032
  family: '👪', // U+1F46A · Family · #2554
  evening: '🌃', // U+1F303 · Night With Stars · #3040
  loadin: '🚛', // U+1F69B · Articulated Lorry · #3081
  windows: '🪟', // U+1FA9F · Window · #3400
} as const
export type AmenityEmojiKey = keyof typeof AMENITY_EMOJI

/** Vendor categories (data/vendorTypes.ts VendorType). */
export const VENDOR_EMOJI = {
  printing: '🖨️', // U+1F5A8 U+FE0F · Printer · #3257
  signage: '🪧', // U+1FAA7 · Placard · #3428
  branding: '🏷️', // U+1F3F7 U+FE0F · Label · #3298
  decor: '🎀', // U+1F380 · Ribbon · #3161
  flowers: '💐', // U+1F490 · Bouquet · #2703
  catering: '🍽️', // U+1F37D U+FE0F · Fork And Knife With Plate · #2905
  coffee: '☕', // U+2615 · Hot Beverage · #2886
  av: '🔊', // U+1F50A · Speaker High Volume · #3218
  lighting: '💡', // U+1F4A1 · Light Bulb · #3278
  'photo-video': '📸', // U+1F4F8 · Camera With Flash · #3272
  furniture: '🪑', // U+1FA91 · Chair · #3403
  cleaning: '🧹', // U+1F9F9 · Broom · #3412
  security: '🛡️', // U+1F6E1 U+FE0F · Shield · #3369
  entertainment: '🎭', // U+1F3AD · Performing Arts · #2986
} as const
export type VendorEmojiKey = keyof typeof VENDOR_EMOJI

/** One status vocabulary for bookings, owner requests and vendor orders. Use statusEmoji(). */
export const STATUS_EMOJI = {
  'needs-answer': '🔔', // U+1F514 · Bell · #3222
  requested: '⏳', // U+23F3 · Hourglass Not Done · #3130
  'quote-needed': '✏️', // U+270F U+FE0F · Pencil · #3323
  'time-suggested': '⏰', // U+23F0 · Alarm Clock · #3132
  confirmed: '✅', // U+2705 · Check Mark Button · #3587
  'access-approved': '🔑', // U+1F511 · Key · #3357
  'on-the-way': '🚚', // U+1F69A · Delivery Truck · #3080
  'in-progress': '🚧', // U+1F6A7 · Construction · #3103
  'packed-down': '📦', // U+1F4E6 · Package · #3316
  done: '🏁', // U+1F3C1 · Chequered Flag · #3688
  'paid-out': '🧾', // U+1F9FE · Receipt · #3308
  upcoming: '📅', // U+1F4C5 · Calendar · #3334
  listed: '🟢', // U+1F7E2 · Large Green Circle · #3657
  paused: '⏸️', // U+23F8 U+FE0F · Pause Button · #3554
  draft: '🗒️', // U+1F5D2 U+FE0F · Spiral Notepad · #3336
  issue: '⚠️', // U+26A0 U+FE0F · Warning · #3484
  'coming-later': '🔜', // U+1F51C · Soon Arrow · #3512
} as const
export type StatusEmojiKey = keyof typeof STATUS_EMOJI

/** Flow steps: renter booking, owner listing, vendor order. */
export const STEP_EMOJI = {
  describe: '💬', // U+1F4AC · Speech Balloon · #3464
  match: '🎯', // U+1F3AF · Direct Hit · #2963
  preview: '👀', // U+1F440 · Eyes · #453
  plan: '🧩', // U+1F9E9 · Puzzle Piece · #2974
  sign: '✍️', // U+270D U+FE0F · Writing Hand · #392
  pay: '💳', // U+1F4B3 · Credit Card · #3307
  pass: '🎫', // U+1F3AB · Ticket · #2929
  list: '📝', // U+1F4DD · Memo · #3329
  price: '🧮', // U+1F9EE · Abacus · #3265
  availability: '📆', // U+1F4C6 · Tear Off Calendar · #3335
  verify: '📋', // U+1F4CB · Clipboard · #3342
  'go-live': '🟢', // U+1F7E2 · Large Green Circle · #3657
  'order-in': '📥', // U+1F4E5 · Inbox Tray · #3315
} as const
export type StepEmojiKey = keyof typeof STEP_EMOJI

/** Empty states: the big emoji above the title (decorative, aria-hidden). */
export const EMPTY_EMOJI = {
  saved: '🤍', // U+1F90D · White Heart · #3454
  bookings: '🗓️', // U+1F5D3 U+FE0F · Spiral Calendar · #3337
  requests: '📭', // U+1F4ED · Open Mailbox With Lowered Flag · #3320
  'all-answered': '🙌', // U+1F64C · Raising Hands · #336
  orders: '📭', // U+1F4ED · Open Mailbox With Lowered Flag · #3320
  search: '🔍', // U+1F50D · Magnifying Glass Tilted Left · #3275
  chat: '👋', // U+1F44B · Waving Hand · #132
  earnings: '🌱', // U+1F331 · Seedling · #2715
  catalogue: '🧺', // U+1F9FA · Basket · #3413
  offline: '📡', // U+1F4E1 · Satellite Antenna · #3391
  past: '🧾', // U+1F9FE · Receipt · #3308
} as const
export type EmptyEmojiKey = keyof typeof EMPTY_EMOJI

/** Getting in and event-day rows (order detail, Space vendors, event-day card). */
export const ACCESS_EMOJI = {
  entrance: '🚪', // U+1F6AA · Door · #3398
  'loading-bay': '🚛', // U+1F69B · Articulated Lorry · #3081
  'van-parking': '🅿️', // U+1F17F U+FE0F · P Button · #3633
  signs: '🪧', // U+1FAA7 · Placard · #3428
  power: '🔌', // U+1F50C · Electric Plug · #3254
  directions: '📍', // U+1F4CD · Round Pushpin · #3344
  call: '📞', // U+1F4DE · Telephone Receiver · #3249
  message: '💬', // U+1F4AC · Speech Balloon · #3464
  details: '🔑', // U+1F511 · Key · #3357
} as const
export type AccessEmojiKey = keyof typeof ACCESS_EMOJI

/** One-off moments. */
export const MOMENT_EMOJI = {
  success: '🎉', // U+1F389 · Party Popper · #2918
  tip: '📌', // U+1F4CC · Pushpin · #3343
  'event-starts': '🎉', // U+1F389 · Party Popper · #2918
} as const
export type MomentEmojiKey = keyof typeof MOMENT_EMOJI

/** All groups, for lookups by name. */
export const EMOJI = {
  role: ROLE_EMOJI,
  event: EVENT_EMOJI,
  category: CATEGORY_EMOJI,
  space: SPACE_EMOJI,
  amenity: AMENITY_EMOJI,
  vendor: VENDOR_EMOJI,
  status: STATUS_EMOJI,
  step: STEP_EMOJI,
  empty: EMPTY_EMOJI,
  moment: MOMENT_EMOJI,
} as const
export type EmojiGroup = keyof typeof EMOJI

/** The emoji for a key in a group, or undefined when the key has none (render no emoji then). */
export function emojiFor<G extends EmojiGroup>(group: G, key: string): string | undefined {
  return (EMOJI[group] as Record<string, string>)[key]
}

/** Amenity labels are free text ("Parking for 50", "2 washrooms"). First match wins. */
const AMENITY_MATCH: readonly [AmenityEmojiKey, RegExp][] = [
  ['wifi', /\bwi-?fi\b|\binternet\b/i],
  ['parking', /\bparking\b|\bgarage\b/i],
  ['ac', /\bair-?con|\bac\b|\bcooled\b/i],
  ['kitchen', /\bkitchen/i],
  ['coffee', /\bespresso\b|\bcoffee\b|\bbarista\b/i],
  ['stage', /\bstage\b/i],
  ['sound', /\bspeakers?\b|\bsound\b|\bpa system\b/i],
  ['screen', /\bscreens?\b|\bprojector\b|\btv\b/i],
  ['lift', /\blift\b|\belevator\b/i],
  ['washroom', /\bwashrooms?\b|\btoilets?\b|\brestrooms?\b/i],
  ['accessible', /\bstep-free\b|\bwheelchair\b|\baccessible\b/i],
  ['power', /\bpower\b|\bthree-phase\b|\bsockets?\b/i],
  ['majlis', /\bmajlis\b|\blounge\b|\bliving room\b/i],
  ['seating', /\bchairs?\b|\bseating\b|\btables?\b|\bworktable\b/i],
  ['pool', /\bpool\b/i],
  ['sea', /\bsea\b|\bbeach\b|\bcorniche\b/i],
  ['garden', /\blawn\b|\bgarden\b|\bpalm\b|\btrees?\b/i],
  ['outdoor', /\bshade\b|\bterrace\b|\bdeck\b|\bcourtyard\b|\bopen air\b/i],
  ['firepit', /\bfire pit\b|\bbbq\b|\bbarbecue\b/i],
  ['prayer', /\bprayer\b|\bmusalla\b/i],
  ['family', /\bfamily section\b/i],
  ['evening', /\bevening\b|\bnight\b/i],
  ['loadin', /\btruck\b|\broller door\b|\bload-?in\b|\bloading\b/i],
  ['windows', /\bwindows?\b|\bglass\b|\bdaylight\b/i],
]

/** The emoji for a free-text amenity label, or undefined when none fits (show the label alone). */
export function amenityEmoji(label: string): string | undefined {
  const hit = AMENITY_MATCH.find(([, re]) => re.test(label))
  return hit ? AMENITY_EMOJI[hit[0]] : undefined
}

/**
 * Every status word the app stores, mapped onto the one shared vocabulary:
 * vendor orders (lib/vendorOrders.ts VendorOrderStatus), owner requests and renter bookings.
 */
export const STATUS_ALIAS: Record<string, StatusEmojiKey> = {
  // vendor orders (vendor view: a new order needs the vendor's answer)
  requested: 'needs-answer',
  'quote-needed': 'quote-needed',
  quoted: 'requested',
  accepted: 'confirmed',
  'access-approved': 'access-approved',
  'on-the-way': 'on-the-way',
  'set-up': 'in-progress',
  'packed-down': 'packed-down',
  completed: 'done',
  'paid-out': 'paid-out',
  'issue-reported': 'issue',
  // owner requests and renter bookings: pass 'needs-answer' when the viewer must act
  'needs-answer': 'needs-answer',
  pending: 'requested',
  waiting: 'requested',
  'time-suggested': 'time-suggested',
  issue: 'issue',
  approved: 'confirmed',
  confirmed: 'confirmed',
  upcoming: 'upcoming',
  scheduled: 'upcoming',
  'send-price': 'quote-needed',
  'in-progress': 'in-progress',
  live: 'in-progress',
  past: 'done',
  done: 'done',
  // spaces
  listed: 'listed',
  paused: 'paused',
  draft: 'draft',
  'coming-later': 'coming-later',
}

/** Statuses that deliberately show no emoji (word + neutral tint only). */
export const STATUS_WITHOUT_EMOJI = ['declined', 'cancelled', 'canceled'] as const

/** The emoji for any stored status word; undefined for declined, cancelled or an unknown word. */
export function statusEmoji(status: string): string | undefined {
  const key = STATUS_ALIAS[status]
  return key ? STATUS_EMOJI[key] : undefined
}

