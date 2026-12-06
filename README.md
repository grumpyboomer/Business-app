# Masa7a · Alpha prototype

**Idle space, revived.** A clickable alpha prototype of Masa7a (مساحة, "space"; formerly Space Revival), the marketplace that turns idle properties in Dammam, Al Khobar and Dhahran into event venues you book by the hour or the day.

BUS 200 · KFUPM Term 261 · Section 11 · Team T4

**iPhone showcase version** (BUS 200 Expo, 9 Dec 2026). On a phone it runs full screen as an installable, offline web app. It opens on a log-in page where "Try a demo account" picks Renter or Host / Owner, and each account has its own tab bar (renter: Explore · Bookings · Assistant · Account; owner: Today · Spaces · Requests · Earnings · Account). On a laptop it shows inside a CSS iPhone 12 frame. It works on every portrait phone size, from iPhone SE to Pro Max. The plan and benchmark evidence behind it are summarised in `docs/iphone/` (OWNERSHIP.md lists every track and contract; DEVICE-TEST.md is the real-iPhone checklist).

> **Sample data.** Every space, owner, price, rating and review in this prototype is a fictional example made for the demo. None of them are real listings or real owners.

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173, hot reload while building
```

Demo / offline build (fonts and assets are bundled, nothing loads from the internet):

```bash
npm run build
npm run preview    # http://localhost:4173
```

Tests: `npm test`. With `npm run preview` running, in a second terminal:

- `npm run screenshots`: phone screenshots at 375×667, 390×844 (iPhone 12) and 430×932, plus the 1920×1080 laptop frame, into `screenshots/iphone/` (kept local)
- `npm run rehearse`: smoke-tests every route at three phone sizes (light, dark, Reduce Motion), the assistant, the full demo autopilot, the laptop frame, and an airplane-mode cold start of the production build with its service worker; prints `REHEARSAL PASSED`. `STRICT_STEPS=1` fails if any autopilot step is missing

First time: `npx playwright install chromium`, or set `CHROME_PATH` to an installed Chrome. The rehearsal always answers the Assistant's status check "not live", so it never calls Claude and costs nothing.

### Live Assistant replies (optional)

The Assistant can answer open questions with Claude (Opus 5.5) through the app's own `/api/assistant` endpoint (`server/assistant.ts`). The API key stays on the server and is never in the app bundle. Without a key, offline, or if Claude is slow or fails, the Assistant uses its prepared replies, so the expo phone also works in Airplane Mode.

- **On this computer:** copy `.env.example` to `.env.local` and put your key after `ANTHROPIC_API_KEY=`. `npm run dev` and `npm run preview` both serve the endpoint. `.env.local` is git-ignored.
- **On Cloudflare Pages:** add a secret named `ANTHROPIC_API_KEY` (Settings → Variables and Secrets, or `npx wrangler pages secret put ANTHROPIC_API_KEY`). Deploy from the repo root so the `functions/` folder (the endpoint) goes up with `dist/`.
- `GET /api/assistant` says whether live replies are on, without revealing the key. Requests from other websites are refused.
- Starting a booking, changing its date, asking the owner and passing to a person always use the prepared replies, because they act in the app.
- Each live reply costs roughly one US cent at Opus 5.5 prices.

## What it shows

| Tab | Screens |
|---|---|
| Explore | Explore (carousels, offline map) → Describe your event (live chips, sample voice request) → Matches (thinking steps, paged deck with fit ring, "Why this space", Must-have sheet) → space page (before/after set-up preview, 360° entry) → 360° tour (Look · Plan · Tour · 3D) → Plan sheet → Review & sign → Masa7a Pay (demo) → success |
| Bookings | Upcoming and Past → pass with a scannable demo QR, live code, flip, scan mode, calendar; cancel a booking (on this device), rate a past one |
| Assistant | Chat in Aurora colours: live Claude replies when a key is set, prepared replies otherwise; can act in the demo |
| Account (renter) | Profile, saved spaces, payment, settings, log out |
| Today (owner) | Requests that need an answer, coming bookings, this month's earnings, quick actions |
| Spaces (owner) | Your spaces → manage a space (taking bookings, price, calendar, photos, stats) → add a space: list → AI price on a demand curve → availability → verify & go live |
| Requests (owner) | Pending, Upcoming, Past → a request: does it fit, money breakdown, approve or decline (with undo) |
| Earnings (owner) | Balance, monthly chart, payouts with breakdown, payout account |
| `/demo` | Demo autopilot (renter, owner or full journey), Reduce Motion, theme, Reset demo |

## Real vs mocked

Keep this table accurate as features land.

| Feature | Status in the alpha |
|---|---|
| Price breakdown (space, add-ons with margin, service fee, VAT on fee, deposit hold, commission, owner payout) | **Real** calculation in `src/lib/pricing.ts`, unit-tested. Locked Financial Brief rates in `src/config/business.ts`: 10% owner commission, 5% renter service fee on venue subtotal, 20% add-on margin, 15% VAT on Masa7a's service fee, and a refundable deposit hold (SAR 500 Personal / SAR 2,000 Professional; hold, not a charge). Renter-facing amounts (add-ons, service fee, VAT) are rounded to whole riyals, so every line adds up to the total. |
| Venue matching ("describe your event") | **Real** rule-based scorer in `src/lib/match.ts`, unit-tested, not an LLM. Reads a one-sentence brief (English; city names also in Arabic), only matches licensed spaces (municipal licence + Civil Defense), leaves out spaces too small for the guests, ranks by event type, city, budget and capacity, drops weak matches far behind the best one, and explains each match. Shows a match score with the AI tag: points scored out of the points the brief makes possible. Only searches the sample spaces. Semi-scripted for the demo: the sample data and tie-breaks are set so these briefs (`src/data/demo.ts`) give a known result, and tests check it. "Product launch, 80 guests, Al Khobar, up to SAR 4,000" returns The Rakah Warehouse, Corniche View Rooftop and King Fahd Road Office Floor, in that order. "Business conference, 60 guests, Al Khobar, weekday" puts the office floor first. "Birthday party, 40 guests, Al Khobar, weekend" puts the beach villa first. Weekday and weekend are not read. Also reads the launch events (hackathon, new-baby, Eid or Ramadan, family, friends, café quiet hours, company gathering). A "Must have" row on Matches filters by prayer space, separate men's and women's areas, a women-only option, evening events and parking for 10+ cars; if no match has them all, it says so and keeps every match. |
| Space photos | **Mocked:** AI-generated example images, not photos of a real place, for 4 spaces (The Rakah Warehouse, Corniche View Rooftop, King Fahd Road Office Floor, Beachfront Villa). Four angles each: `public/spaces/<id>/empty-<n>.jpg` (1 outside, 2 main area, 3 secondary, 4 smaller room or detail). The other 6 sample spaces show a labelled placeholder. |
| Event previews | **Mocked:** AI-generated concept images prepared ahead of time, not generated live: `public/previews/<id>-<event>-<n>.jpg`, the same angle as `empty-<n>` set up for an event. Every preview image carries a visible "AI preview" watermark and the label "AI · Set-up preview, not a photo". Warehouse and rooftop: product launch. Office floor: conference. Beach villa: birthday party, engagement, team retreat (event chips on the space page; its pool-day image is hidden because pool days are "coming later"). A space without a preview of your event shows its first preview and says which event it is. |
| 360° tour (`/space/:id/tour`) | **Mocked:** example panoramas from Poly Haven (CC0), not photos of the listed space, in `public/tours/**`, shown in Pannellum 2.5.7 (MIT, bundled, offline). Every scene says "Example 360° view, not this space" with the Poly Haven credit. Multi-room tours with info and "Set-up idea" (AI) hotspots, an SVG floor plan with "you are here" and a view cone, a scripted guided tour, and "Move phone to look" (gyroscope after a tap; iPhone only). |
| 3D dollhouse and AR | **Mocked:** a low-poly example model generated by a script from the floor plan (`public/models/`, not a scan), shown in `<model-viewer>` (Apache-2.0, loaded only when opened). AR Quick Look uses a USDZ that model-viewer builds on the iPhone. Labelled "Example 3D model, not this space". |
| Likely permit steps | Rule-based checklist in `src/lib/permits.ts` from the Deliverable 2 permit notes (GEA, Ministry of Interior, municipality, typical timing). Always shown with "not final advice, the team confirms permits". The small-event cut-off (100 guests) is a TEST value. |
| Owner price suggestions (`/owner/price`) | **Real** rule-based estimate in `src/lib/priceSuggestion.ts`, unit-tested, not an LLM: median SAR per m² per hour of similar example spaces (same type and city, widening to type, city, all) × the size × a season factor (busy October–April +10%, quiet summer −15%), rounded; Thursday–Saturday evenings +15%; day rate ≈ 7 hours. Every factor is a TEST value in `src/config/business.ts`, and the screen shows the reasons and the spaces compared. The owner can accept or adjust. |
| Owner listing (`/owner/list`) | **Mocked:** nothing is uploaded or sent. Photos stay on the device as previews (only the count is kept). PDPL consent is required to continue. The listing, price and closed dates live in this tab's `sessionStorage` with the rest of the journey. |
| Owner availability and earnings | **Mocked:** 5 example bookings (`src/data/owner.ts`) on a December 2026 calendar; the owner can close or reopen any other date. Earnings price those bookings at the owner's rates with `src/lib/pricing.ts`: booking value, commission (10%), payout. No real bookings or payments. |
| Assistant (`/assistant`) | **Real when a key is set:** open questions (spaces, prices, permits, anything else) are answered live by Claude Opus 5.5, streamed word by word, from the real space list, prices and permit rules in the system prompt; the reply can show up to 3 space cards and follow-up chips. "Why this answer" says the reply was written by Claude. **Mocked otherwise and for actions:** a chat in Aurora brand colours (not iMessage), not connected to WhatsApp. In the demo it can act: start a booking, change the date, send an owner request (journey actions only); these, and hand-offs to a person, always use prepared replies. It carries the AI tag and says it is an AI assistant in its first message. Keyword rules in `src/lib/assistant.ts` (guardrails unit-tested) answer in Arabic (right-to-left) or English: example spaces for a city (using the matcher), prices, likely permit steps always with "not final advice, the team confirms permits". Events of 80+ guests, or asking for a person, hand the chat to the sample coordinator. Anything else gets a polite "I'm a scripted demo" reply. Also greets the renter on `/confirmation` with the AI tag, AI disclosure, and next steps. |
| Chat smart help (CH-I) | **Mocked:** saved replies are canned text per role (`SAVED_REPLIES` in `src/lib/chat/smartHelp.ts`). **Real when a key is set:** ✦ Draft a reply and Translate ask Claude through `/api/assistant`; with no key or offline they fall back to prepared text. Neither ever sends: a draft only fills the composer and the person taps Send. Translate runs only when tapped. The Arabic still needs a check by a native speaker. |
| Offers and quotes in Chat (CH-H) | **Mocked:** demo data kept in this tab's `sessionStorage`; nothing is sent or charged. A host's offer lasts 24 h once sent and a vendor's quote 3 days (`src/lib/chat/offers.ts`). Book opens prefilled from the question. |
| Owner verify and go live (`/owner/verify`) | **Mocked:** owner type (I own it / a company owns it / I manage it), Nafath approval and a Wathq CR + VAT lookup with example values, right-to-rent and licence documents as example file names (title deed, or Ejar lease + landlord's consent; Balady licence and Civil Defense approval), a team-visit slot, house rules ("No overnight stays" always on), an example IBAN for payouts through the payment partner, owner agreement clause cards signed with the demo OTP `4821`, then "Your listing is live" with a placeholder REGA ad licence number and an example first request to accept or decline. "Fill every step with examples (demo)" does it in one tap. Nothing is uploaded, signed or sent; state is not kept after a refresh. |
| Event choices | The handoff's launch list, grouped Professional (meeting, workshop, hackathon, conference, company gathering, brand pop-up, product launch), Personal (birthday, new-baby reception, friends' get-together, family gathering, Eid or Ramadan gathering, engagement or milka) and Cafés (café quiet hours). Full weddings, pool days and football show greyed out as "Coming later". Older event types stay in the data only for the existing sample images. |
| Saudi event needs | **Sample data:** each space has prayer space, separate areas, women-only option, evening events and a sound curfew (`saudiNeeds` in `src/data/spaces.ts`), shown as chips on the space page. |
| Loading splash and dark theme | The splash (`components/Splash.tsx`) shows once per browser session, about 1.6 s, tap to skip; skipped in automated runs. The header toggle switches light (main) and dark (Mint Glow) and remembers the choice in `localStorage`. |
| Accounts, payments, permit filing, back office | Not built (out of scope for the alpha) |
| Spaces, owners, reviews | Fictional sample data in `src/data/`: 11 example spaces, including Prince Turki Street Café (rents its weekday quiet hours; labelled placeholder images). All prices are TEST values, including the two newest: King Fahd Road Office Floor (SAR 300/hour, SAR 2,000/day) and Beachfront Villa, Half Moon Bay (SAR 700/hour, 4-hour minimum, SAR 4,500/day). |
| Journey progress (event brief, booking draft, confirmed booking) | **Real** state in `src/lib/journey.ts`, unit-tested. Kept only in this browser tab's `sessionStorage`, so a refresh keeps it and a new tab starts clean. Nothing is sent anywhere. "Reset demo" in the footer clears it. Matches and prices are worked out from it, never stored. |
| Booking (`/book/:id`) | Now a Plan sheet (date strip, start-time slots with a wheel picker, duration, guests, add-ons, live total) → one Review & sign page whose rows turn green → the **Masa7a Pay (demo)** sheet: demo OTP `4821` signs the waiver and authorises payment, then press-and-hold to confirm. "Demo payment, no real charge". No Apple Pay wording, mark or look-alike sheet. Underneath: **Real** Personal vs. Professional track split (`src/lib/bookingTrack.ts` & `src/lib/checkout.ts`, unit-tested): auto-switches Personal to Professional when an event is public, ticketed, or over 150 guests; enforces lead times (24 hours ahead for private events, ~30 working days `GEA_PERMIT_WORKING_DAYS` for public/ticketed events); live pricing from `src/lib/pricing.ts` (minimum hours, full-day nudge, add-ons, 5% service fee, 15% VAT on fee, refundable deposit hold). Dedicated PDPL consent step before sign-in linking to `/privacy`, required house rules checklist (including "No overnight stays"), and clause-card waiver. **Mocked:** Nafath 2-digit sign-in simulation (`Sara Al-Qahtani` / `Ahmed Al-Harbi`), Wathq CR & VAT lookup (`Bright Lane Marketing Co.`, any 10-digit demo CR), Professional document upload checklist (stays in browser only), payment methods (mada, card, Tabby, Tamara, Professional bank transfer / invoice + ZATCA quote preview; all simulated), and OTP waiver signing (demo code `4821` + Professional signatory confirmation). No real payment is taken and nothing is sent. |
| Space licences and REGA (legal check) | **Mocked:** each sample space has licence flags (`licences` in `src/data/spaces.ts`): listings show "Municipal licence ✓" and "Civil Defense ✓" chips, and only spaces with both can be matched or booked (the farm, the heritage house and the Doha rooftop studio are not yet). REGA ad licence numbers on listings and the FAL licence in the footer are placeholders. |
| AI tag | The Aurora "AI" pill (`ai-tag`, `components/AiTag.tsx`) on every AI feature: matching (Describe, Matches, Space page), set-up previews, owner price suggestion, Confirmation assistant card, and `/assistant`. |
| Privacy notice (`/privacy`) | **Mocked:** a short placeholder PDPL notice, linked from the footer and the consent lines. Not legal text. |
| Access pass (`/bookings/:ref`) | **Mocked:** a Wallet-style in-app pass labelled "Demo access pass" (no Apple Wallet badge; a real .pkpass needs an Apple certificate). The QR (lean-qr, offline) really scans, and its text says `NOT VALID FOR ENTRY`; it redraws every 15 s as a "live code (demo)". Scan mode keeps the screen on with Wake Lock (iOS 18.4+). "Add to calendar" shares an `.ics` file made on the device (ics). One example booking is always in Bookings. |
| Demo autopilot and notifications (`/demo`) | **Mocked:** the autopilot plays the renter, owner or full journey through 12 steps with a visible "Autopilot" pill; any real tap stops it. In-app banners ("Booking confirmed", "Owner accepted your request") look like an iOS notification headed "Masa7a · now"; there is no real push. The autopilot signs in to the renter or owner demo account as each step needs. |
| Log in (`/welcome`) | **Mocked:** log in and sign up are not live ("not open in the preview"). "Try a demo account" signs in as the renter (Sara Al-Otaibi) or the owner (Majed Al-Qahtani); Log out on Account returns here. |
| Renter Bookings and Account | **Mocked:** two past bookings are seeded. Cancelling and ratings are kept on this device only (`sessionStorage`); changing a booking and adding a card show "not open in the preview". |
| Owner Today, Spaces, Requests, Earnings | **Mocked:** demo data in `src/data/ownerDemo.ts`. Approve, decline, price edits, closed days and pausing are kept on this device only. An owner's price edit does not change the price renters see. |
| Installable offline app | **Real:** a web app manifest and service worker (vite-plugin-pwa) precache every screen, image, font, panorama and model, so after one online visit over HTTPS the app installs to the Home Screen and runs in airplane mode. Haptics (ios-haptics) fire on a few real taps on supported iPhones; they are a bonus with a visual cue. |
| Sample voice request (`/find`) | **Mocked:** the mic plays a sample sentence word by word with a waveform; no microphone is used and nothing is recorded ("Sample voice request · voice input is simulated in this demo"). |
| AI price curve (`/owner/price`) | **Mocked** example demand curve by hour and season around the **real** rule-based suggestion; dragging it updates the price. The owner's camera photo is a preview on the device only. |
| Confirmation (`/confirmation`) | Redirects to the latest pass. Earlier version: **Mocked:** a random `MS7-1234`-style reference; 100% offline local inline SVG QR access pass (`src/components/QrAccessPass.tsx`, labelled `Demo access pass`); AI assistant greeting card (carries AI tag and AI disclosure); sample coordinator contact with a placeholder number; and interactive `"After your event (demo)"` section to attach example check-out photos (simulating refundable deposit hold release) and submit a demo-only venue review. No booking is made and nothing is stored remotely. |

## Project structure

```
src/config/business.ts   business rules and test values (commission, margin, VAT, cities, types)
src/data/                sample spaces and add-ons
src/lib/                 pricing, journey state and other pure logic, with tests
src/state/               JourneyContext: connects lib/journey.ts to React and sessionStorage
src/pages/               renter/, owner/, Home, Assistant
src/styles/tokens.css    Masa7a v2 brand tokens, copied unchanged from the brand kit
docs/handoff/masa7a/     the current handoff: README, brand kit, canvases, journeys, legal and event research
docs/handoff/archive/    the old Space Revival handoff (superseded)
CLAUDE.md, PLAN.md       context and build plan for Claude Code
```

## Brand

Brand v2 "Aurora" (decided 3 Dec 2026, replaces Fresh Signal v1.1): the Aurora gradient (`#03F2AA → #00C6FF`) for the main button and the AI tag, with Deep Ink text; Cloud (#F5F7FC), White and Deep Ink (#0B1240), Deep Mint (#0A8F6E) for mint-coloured text on light. Lexend for headings and DM Sans for body, both bundled locally so the demo works offline; the Masa7a logo "The Opening" on an Aurora tile, always with a capital M. Light theme is the main one; a header toggle switches to the dark Mint Glow theme. Tokens are copied unchanged from the brand kit (`All Project/02 Brand/Masa7a Brand Kit/tokens`).

## Working on this with Claude Code

Open a terminal in this folder and run `claude`. It reads `CLAUDE.md` automatically. Project skills:

| Command | What it does |
|---|---|
| `/next-step` | Takes the next unchecked task in `PLAN.md`, builds and verifies it |
| `/brand-check` | Reviews screens against the brand and the handoff guardrails |
| `/screenshots` | Builds and captures the 1920×1080 deck screenshots |
| `/demo-check` | Rehearses both journeys on desktop, phone and offline |
