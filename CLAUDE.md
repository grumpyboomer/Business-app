# Masa7a — alpha prototype

Clickable web prototype for **Masa7a** (مساحة, "space"; formerly Space Revival), a BUS 200 (KFUPM, Term 261) entrepreneurship project by Team T4, Section 11.
The prototype feeds the pitch deck and the live demo at the BUS 200 Expo.

**Read before any feature work:**
1. `docs/handoff/masa7a/README.md`: the handoff from Baraa, **the source of truth**. Where it disagrees with this file, `PLAN.md`, `docs/DESIGN.md` or the old handoff, the handoff README wins.
2. `docs/handoff/masa7a/04_Journeys/masa7a-journeys.html`: every screen and step of the three journeys (it still labels the Personal track "Traditional").
3. `docs/handoff/masa7a/05_Research/`: `masa7a-legal-check.html`, `Masa7a_Event_Playbook.pdf`, `Masa7a_Brainstorm_2026-11-30.pdf`.
4. `PLAN.md`: the gap table (what exists vs the handoff) and what to build next.

The old Space Revival handoff lives in `docs/handoff/archive/` for reference only; it is superseded.

## The business in one paragraph

A marketplace that turns idle properties in the Eastern Province (warehouses, empty shops, rooftops, cafés) into event venues people book **by the hour or by the day**. More than a listings site: we check each space's licences, help set it up, give **permit guidance**, and coordinate add-ons (furniture, lighting, AV, cleaning, security). Owners list for free and pay commission only. Story: **idle spaces and idle hours, revived.** Launch cities: Dammam, Al Khobar, Dhahran. Currency: SAR.

## Who uses it: three tracks

| Track | Who | What's different |
|---|---|---|
| **Personal** | One person, 18+, booking a private gathering (birthday, new-baby reception, family or Eid gathering, friends' get-together) | Nafath sign-in only. No tickets, not open to the public, up to 150 guests, no permit. Short agreement signed with an OTP. Bookable from 24 hours ahead. |
| **Professional** | A company with an active Commercial Registration (CR): meeting, workshop, hackathon, conference, company gathering, brand pop-up | Nafath for the signatory + CR lookup + VAT number. Public events allowed with a GEA permit (lead time 2 to 6+ weeks). Documents upload (insurance, operating plan, vendor list). Tax invoice. Full contract. |
| **Space owner** | Owner or manager of an idle shop, hall, rooftop, warehouse or café | Lists the space, proves the right to rent it, uploads its licences, sets price and calendar, gets payouts. |

- Use the names **Personal** and **Professional** (never "Traditional").
- A Personal booking that turns out public, ticketed or over 150 guests moves to the Professional track.
- Every journey ends with a signed agreement and waiver. Steps per track: handoff README "The user journeys" and the gap table in `PLAN.md`.
- Nafath, CR lookup (Wathq), payment and OTP signing are mocked in the prototype.

## Deadlines

| Date | What |
|---|---|
| 30 Nov 2026 | Pitch deck due: screenshots (1920×1080) and a short demo must exist before this. Agree the exact handover with Baraa. |
| 5 Dec 2026 | BUS 200 Expo: live demo on a laptop or phone. It may need to run **offline**. |

Time is short. Prefer the smallest change that makes a journey step demo well over anything clever.

## Alpha priorities

- **Happy path first.** Build the demo journeys end to end before anything else.
- **Edge cases: only those a live demo could hit** (a refresh mid-journey, the back button, a tap below the minimum hours, an empty brief). Skip the rest.
- **Unit tests only for pricing, matching and price suggestion** (`lib/pricing.ts`, `lib/match.ts`, `lib/priceSuggestion.ts`), plus the guardrail tests that already exist. No tests for other code.
- The honesty, AI and legal rules below hold everywhere.

## Commands

```bash
npm install          # first time
npm run dev          # dev server with hot reload (http://localhost:5173)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ on http://localhost:4173 (also the offline expo demo)
npm test             # vitest unit tests
npm run screenshots  # 1920×1080 PNGs into screenshots/ (needs `npm run preview` running; first time: npx playwright install chromium)
npm run rehearse     # offline rehearsal: both journeys with external requests blocked (needs `npm run preview` running)
```

Before calling any task done: `npm run build` and `npm test` both pass, and you have looked at the screen (screenshot or browser).

## Stack and structure

Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 + React Router (HashRouter, so the static build works anywhere, including offline). No backend, no real accounts, no real payments.

```
src/
  config/business.ts   # ALL business numbers (commission, margin, VAT, cities, types). Single source.
  data/                # sample spaces + add-ons + owner samples (fictional examples) and types
  lib/                 # pure logic: pricing, match, priceSuggestion, photos, permits, assistant, owner, journey
  components/          # Layout, SpaceImage, SpaceGallery, ExampleBadge, OwnerSteps, PriceSummary, LookAround
  pages/renter/        # Describe → Matches → SpacePage → Book → Confirmation
  pages/owner/         # ListSpace → PriceSuggestion → Availability → Earnings
  pages/Assistant.tsx  # WhatsApp assistant mock
  pages/lab/           # hidden #/lab route: design options awaiting the user's pick (see Design ownership)
  state/               # JourneyContext: useJourney() over lib/journey.ts
  styles/tokens.css    # Masa7a v2 tokens, copied unchanged from the brand kit (All Project/02 Brand/Masa7a Brand Kit/tokens). Do not edit values.
  styles/index.css     # Tailwind theme mapped to tokens + brand component utilities
  assets/fonts/        # Lexend and DM Sans variable fonts (bundled for offline) + licences
public/logos/          # Masa7a v2 logo SVGs (from the brand kit, unchanged)
docs/handoff/masa7a/   # current handoff: README, brand kit, canvases, journeys, research, motion
docs/handoff/archive/  # old Space Revival handoff (superseded, reference only)
```

## Rules that must hold on every screen

**Honesty (non-negotiable):**
- Every sample space, owner, price and review carries the `<ExampleBadge />` or sits under the global example banner. Never present sample data as real listings or real owners.
- Set-up previews are AI pictures: each one carries a visible **"AI preview"** watermark and says it is not a photo of the real space.
- The README's "Real vs mocked" table stays accurate. If you add or fake a feature, update it in the same change.

**AI features and the AI tag:**
- The four AI features are venue matching (match score), set-up previews, owner price suggestions and the WhatsApp assistant. Each carries the **AI tag**: the `ai-tag` utility, an Aurora pill with Deep Ink text reading "AI".
- The assistant says it is AI in its first message.
- AI may list likely permit steps but **never gives final permit advice**; always add that the Masa7a team confirms permits.

**Legal rules** (from `05_Research/masa7a-legal-check.html`; a research summary, not legal advice, but the prototype behaves this way):

| Rule | What the prototype does |
|---|---|
| REGA FAL licence | "Licensed by REGA (FAL)" in the footer or about page; an ad licence number on each listing (placeholders). |
| SAMA-licensed payment partner | Checkout says payment is handled by a licensed provider with split payouts to the owner; Masa7a only invoices its fee; the deposit is a hold, not a charge. |
| No overnight stays at launch | Daytime and evening bookings only; "No overnight stays" in the house rules. |
| Only licensed spaces | Owners upload a municipal licence and Civil Defense approval before going live; listings show "Municipal licence ✓" and "Civil Defense ✓" chips; matches only show spaces with verified licences. |
| Permit guidance, not guarantees | Ask every booking "public or private?"; if public, show the GEA steps and lead time (about 30 working days) and block dates that are too soon. Never write "permit guaranteed" or "permits handled for you". "Permit-ready" means only that we verified the space's own licences. |
| AI labels | "AI preview" watermark; assistant discloses it is AI; AI tag on every AI feature. |
| PDPL consent | A consent screen before sign-in or any data collection, linking to a privacy notice. Keep the PDPL consent line before a booking is confirmed and before an owner submits a listing. |
| Vacancy fee | Not confirmed for the Eastern Province. Never promise vacancy-fee savings; say "new income from idle space, with no long lease". |

Also: clear cancellation and refund terms on each booking, and VAT shown on the service fee.

**Events** (from `05_Research/Masa7a_Event_Playbook.pdf`):
- **Event choices in the prototype ("start with"):** meetings and workshops; hackathons and conferences; birthdays, new-baby receptions and friends' get-togethers; café quiet-hour bookings; Eid and Ramadan gatherings (seasonal peaks).
- **Hold for later** (greyed out as "coming later", or left out): full weddings (start with milka and engagements for 50–100 guests), pool days, football and sports, anything overnight.
- Groups: Professional (conference, hackathon, meeting and workshop, company gathering, brand pop-up and launch) · Personal (wedding, birthday party, new-baby celebration, family gathering, Eid gathering, friends' get-together, pool day) · Cafés · Later (football).
- Reflect Saudi event needs in listings and filters: prayer space, parking, separate men's and women's areas or women-only spaces, evening timing, noise limits in residential areas.
- Launch supply: spaces that already hold a valid municipal licence (shops, licensed halls, commercial rooftops, cafés). Farms and heritage houses later, case by case.

**Business rules:** read numbers from `src/config/business.ts`, never hard-code them. Commission (10% from the owner) and the renter service fee (5%) are TEST values until the financial brief sets them; Baraa chose to keep 10% + 5% for the expo demo (3 Dec 2026), although the handoff README still says 12%. Prices in SAR, formatted with `formatSAR`. Booking by the hour (respect `minHours`) or by the day. Add-ons: furniture, lighting, AV, cleaning, security, priced with margin via `lib/pricing.ts`.

**Brand: v2 "Aurora"** (decided 3 Dec 2026; source of truth: `All Project/02 Brand/Identity tracker.md` and the brand kit's `tokens/tokens.css`. The handoff brandbook v1.1 "Fresh Signal" is superseded: no Electric Violet, no Lime Pulse, no Inter, no lowercase wordmark):
- Colours only through Tailwind token classes (`bg-cloud`, `bg-white`, `text-ink`, `text-slate`, `border-line`, `text-accent`, `border-accent`, `bg-accent-tint`, `bg-mint-tint`, `bg-sky-tint`, `text-mint`, `bg-deep`, `text-paper`, `text-on-accent`, `outline-focus`) or `var(--sr-*)`. Gradients: `var(--sr-gradient-aurora)` (fills, main button, AI tag), `var(--sr-gradient-aurora-deep)` (gradient text on light only; `text-aurora` utility), `var(--sr-bg-mint-glow)` (dark backgrounds). No new raw hex values. **No coral, no violet, no lime anywhere.**
- `accent` = Deep Mint `#0A8F6E` on light, Mint `#03F2AA` on dark. `on-accent` = white text on dark photos and Deep Ink surfaces only.
- **Contrast rule:** mint text only on dark; Deep Mint for mint-coloured text on light; Deep Ink text on Mint and Aurora fills. Never white on mint or Aurora.
- **Main buttons use the Aurora gradient with Deep Ink text (`btn-primary`), at most one per screen.** Where the background is itself Aurora (the Home hero), the main button is solid Deep Ink with Cloud text. Secondary actions use `btn-secondary` or `btn-ghost`. Buttons, chips and avatars are pills; cards 16 px (`card`); inputs 12 px with a Deep Mint (Mint on dark) focus ring.
- **Lexend** (600/700) for headings and numbers via `h1–h3`/`font-display`/`e-display`; **DM Sans** (400–600) for body, labels, buttons and forms, set about 1 px larger than Inter was. Both bundled locally. Labels: the `label` utility (DM Sans 600, 13 px caps, +10%). Sentence case for headlines and buttons; all caps only for labels.
- **Light is the main theme** (Cloud and White, Deep Ink text). Dark theme (`data-theme="dark"`, header toggle, remembered in localStorage) uses the Mint Glow background, `#161F5C` cards and `#2A3484` lines; the overall direction is futuristic. Gradients about 10% of a screen.
- Logo "The Opening" on an Aurora tile: `./logos/masa7a-lockup-horizontal.svg` on light, `masa7a-lockup-horizontal-white.svg` on dark, `masa7a-app-icon.svg` as app icon and favicon (`masa7a-app-icon-mint.svg` is the flat mint tile). Never redraw, stretch, recolour, rotate the opening, close the room or add shadows. Header lockup about 160 px wide.
- The wordmark and the name are always **Masa7a** with a capital M (the lowercase `masa7a` is retired). Never MASA7A, Masaha or Masa'a.
- English, left to right, for now. Arabic and right-to-left come later, so keep layouts easy to mirror.

**Voice:** say the number first (price, guests, size, timing); lead with the space; keep it short, verbs on buttons; talk to one side (renters or owners) at a time. **No exclamation marks** and no promises we can't keep ("guaranteed", "the best in Saudi"). Line: *Idle space, revived.*

## Design ownership

**Design decisions belong to the user, not to Claude.**

- **Fixed:** the brand (colours, fonts, logo, contrast rule, type scale and the Brand rules above). **Open, for the user to choose:** layout, spacing, components, hierarchy, flow and motion.
- **For any new screen or visual change**, first run `/design-options`: build 2–3 clearly different options on the hidden `#/lab` route using real sample data, show them, and **wait for the user's pick** before building the real screen (unless the user says to build directly).
- `docs/DESIGN.md` records the user's decisions. Follow it on every screen. Update it **only after the user decides something**, never with Claude's own preferences.
- Never invent visual style. If DESIGN.md doesn't cover a choice, ask or offer options.
- **Honesty labels stay visible in every option and every direction:** the Example badge, the AI preview label, the AI tag, the permit disclaimer and the PDPL consent line.

**Using the unslop plugin** (`unslop@heydamir`, enabled for this project in `.claude/settings.json`):
- **It proposes, the user chooses.** Show its audit and its visual direction(s) as options on `#/lab`, then wait for the user's pick before changing any real screen. Record the pick in `docs/DESIGN.md`.
- Its own "set the direction and stop" step is where the lab options go; never skip that wait, even if unslop would allow it.
- Where unslop's rules clash with the fixed brand, the brand wins: keep the v2 tokens, Lexend and DM Sans, and the official logo files. Its spacing, layout, component, hierarchy and motion fixes are fair game, as options.
- Never let it remove or hide an honesty label, even when it calls a badge or a caption clutter.

## Coding conventions

- TypeScript strict; no `any`. Keep logic in `src/lib/` as pure functions; components stay thin. Tests only where "Alpha priorities" says.
- Shared journey state (event brief, chosen space, booking draft, owner listing) lives in one small React context; persisting to `sessionStorage` is fine. No state libraries.
- Asset paths are relative (`./logos/...`) because `vite.config.ts` uses `base: './'`.
- Accessible by default (WCAG 2.1 AA): real `<button>`/`<label>`, alt text on images, visible Deep Mint focus, touch targets at least 44 px.
- Layouts must look right at **1920×1080** (deck screenshots) and on a phone (~390 px wide) for the expo.
- Git: conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`), one feature per commit. Never commit `.env` files or API keys. Ask before pushing.

## Delegation

The main session runs on Opus (`.claude/settings.json`) and plans, reviews and commits. Subagents in `.claude/agents/` do the legwork:

| Agent | Model | Use for |
|---|---|---|
| `scout` | Haiku | Read-only research: find files, read the handoff or docs, search the web. Returns ≤15 lines with paths. |
| `builder` | Sonnet | Implement one clearly specified task from an approved plan (a screen, or a lib function plus its test). Runs build and tests; never commits. |
| `checker` | Haiku | Run `npm run build`, `npm test` and, if asked, screenshots. Returns ≤10 lines: pass/fail and exact errors. |

Workflow: plan the task → for a new screen or visual change, `/design-options` and wait for the user's pick → delegate research to `scout` → delegate implementation to `builder` → have `checker` verify → review `builder`'s diff yourself against this file and `docs/handoff/masa7a/README.md` → fix anything wrong → commit. Do small edits of a few lines yourself instead of delegating.

## Out of scope for the alpha

Real Nafath, CR lookup, OTP signing, payments, back office, databases, real owner data, overnight stays, Riyadh/Jeddah, Arabic UI. If a task seems to need one of these, fake it in the UI and note it in the README instead.
