# Masa7a build plan

Work top to bottom. Each milestone ends in a demo-able state; commit after each task.
Tick a box (`- [x]`) when the task is merged and `npm run build && npm test` pass.
Priority comes from the handoff: renter journey = **Must**, owner journey = **Should**, WhatsApp assistant = **Supporting**.

## Masa7a gap audit (30 Nov 2026)

The app as it stands (updated after the legal and AI labels work), checked against `docs/handoff/masa7a/README.md`, the journeys demo (`04_Journeys/masa7a-journeys.html`) and the research (`05_Research/`). **Done** = the handoff's step works as described. **Partial** = something exists but is missing pieces or says it differently. **Missing** = not built. Rows marked Partial or Missing are the to-do list. The milestones further down (M0–M7) are the Space Revival history.

Summary (3 Dec 2026, after the v2 rebrand and expo features): 47 done, 6 partial, 0 missing (53 items).

### Personal renter

| # | Step (handoff) | Status | What exists now / what's missing |
|---|---|---|---|
| 1 | Describe the event in plain words, or pick filters (city, date, guests) | Done | `/find`: four steps or one sentence, parsed by `lib/match.ts`. Missing only the AI tag and the new event list (see Events). |
| 2 | Pick a space; only spaces with verified licences | Done | `/matches` slider with "why it fits", price, AI tag with match score; only licensed spaces are matched. |
| 3 | Space details: licence chips, capacity, house rules, AI set-up preview | Partial | `/space/:id`: licence chips, capacity, AI set-up preview gallery (watermarked, AI tag), "Not allowed" line, REGA ad licence number (placeholder), likely permit steps; unlicensed spaces not bookable. Missing: house rules. |
| 4 | Date, hours, add-ons; calendar and lead-time check | Partial | `/book/:id`: date, hour or day, minimum hours, add-ons, live price, lead-time check (24 h private / 30 working days public). Missing: clash check against the owner's calendar, allowed-hours check. |
| 5 | Individual or business? (the tracks split) | Done | `/book/:id` Step 1: Personal vs. Professional selector; auto-switches to Professional with explanation if public, ticketed, or > 150 guests (`lib/bookingTrack.ts`, tested). |
| 6 | Sign in with Nafath (consent screen first) | Done | `/book/:id` Step 2 shows required PDPL consent screen before Step 3 mocked 2-digit Nafath approval (`Sara Al-Qahtani`, 18+ & private confirmations). |
| 7 | Tell us about the event: type, guests, public or private | Done | Brief has type and guests; `/book/:id` Step 1 checks guests, public/private, and ticketed status, auto-switching to Professional when needed. |
| 8 | House rules: tick each one | Done | `/book/:id` Step 4 requires ticking each house rule (including "No overnight stays", noise/curfew, capacity, leave tidy) with a "Tick all rules (demo)" helper. |
| 9 | Pay: breakdown, service fee, VAT, refundable deposit hold | Done | `/book/:id` Step 5 shows `PriceSummary` (5% service fee, 15% VAT on fee only, SAR 500/2,000 refundable deposit hold as hold not charge), SAMA split-payout & cancellation terms, and mocked mada / Apple Pay / Credit or Debit card picker (`"Demo payment — no real charge"`). |
| 10 | Agreement and waiver: clause cards, signed with an OTP | Done | `/book/:id` Step 6 shows 4 concise clause cards (no overnight stays, deposit & damage, cancellation, permit responsibility) and mocked 4-digit OTP e-sign (`4821`). |
| 11 | Confirmed: QR access pass; then check-out photos and a review | Done | `/confirmation`: offline local inline SVG QR access pass (`MS7-XXXX`, venue, date/window, guests, 24 h address rule), AI assistant greeting card with `AI` tag, and interactive `"After your event (demo)"` check-out photos (simulated deposit hold release) & demo review. |

### Professional renter

| # | Step (handoff) | Status | What exists now / what's missing |
|---|---|---|---|
| 1–4 | Describe, pick, space details, date/hours/add-ons | Partial | Shared with Personal (see above). For public/ticketed events, Step 1 warns about the GEA lead time and blocks too-soon dates. |
| 5 | Individual or business? | Done | `/book/:id` Step 1 selector + auto-switch from Personal when public, ticketed, or > 150 guests. |
| 6 | Verify the business: CR number, VAT number, signatory through Nafath | Done | `/book/:id` Step 3: mocked Nafath signatory approval + mocked Wathq 10-digit CR & VAT lookup ("Fill example company"). |
| 7 | Event and permits: public? GEA steps, who applies | Partial | `/book/:id` asks public and ticketed status, blocks too-soon dates (~30 working days), and offers permit route choice (registered organiser, existing permit, Masa7a guidance). Missing: Civil Defense items for stages and food trucks. |
| 8 | Upload documents: insurance, operating plan, vendor list; some by a deadline | Done | `/book/:id` Step 4: mocked upload checklist for insurance, operating plan, and vendor list with example files and "Submit before deadline" option. |
| 9 | Quote and payment: tax invoice, deposit or bank guarantee | Done | `/book/:id` Step 5 includes mada / Apple Pay / Credit or Debit card / Bank transfer & invoice picker plus ZATCA-style tax invoice preview (fee-only VAT, SAR 2,000 deposit hold / bank guarantee note, PO field). |
| 10 | Contract and waiver, signed by the signatory; booking depends on the permit | Done | `/book/:id` Step 6 shows clause cards (including permit responsibility & refund if permit does not clear), authorised signatory name/title confirmation, and mocked OTP e-sign (`4821`). |
| 11 | Event coordination with a named coordinator; check-out and review | Partial | Confirmation shows offline QR access pass, AI greeting card, company billing & permit condition summary, sample coordinator for 80+ guests, and `"After your event (demo)"` check-out photos / deposit release & demo review. Missing: crew passes and live event schedule. |

### Space owner

| # | Step (handoff) | Status | What exists now / what's missing |
|---|---|---|---|
| 1 | List your space: type, location, size | Done | `/owner/list`: type (now incl. Café), city, district, size, guests, events, photos, PDPL consent. Owner type (I own it / a company / I manage it) is asked on `/owner/verify`. |
| 2 | Identity and company: Nafath, CR if a company | Done | `/owner/verify` section 01: mocked Nafath approval; mocked Wathq CR + VAT when a company owns it. |
| 3 | Right to rent: title deed, or Ejar lease + landlord's written consent | Done | `/owner/verify` section 02: example title deed, or Ejar lease + landlord's consent when the owner manages it. |
| 4 | Space licences: municipal licence and Civil Defense approval | Done | `/owner/verify` section 03: example Balady licence and Civil Defense approval files. |
| 5 | Visit and photos by our team | Done | `/owner/verify` section 04: pick a visit slot; photos free. |
| 6 | Price and calendar: AI price suggestion, open dates, allowed event types, house rules | Done | `/owner/price` (AI-tagged suggestion with reasons, accept or adjust), `/owner/availability` (calendar, close dates), allowed event types on List, house rules on `/owner/verify`. |
| 7 | Payouts: IBAN and VAT number, through the payment partner | Done | `/owner/verify` section 06: example IBAN, split payout through the payment partner (VAT number with the company CR). |
| 8 | Owner agreement and waiver: commission 10% (locked) | Done | `/owner/verify` section 07: clause cards + mocked OTP (`4821`). |
| 9 | Listing goes live, with its REGA ad licence number; first request to review | Done | `/owner/verify` → "Your listing is live": REGA ad licence placeholder, example first request to accept or decline. |

`/owner/earnings` is not one of the nine steps but stays useful for the deck (price suggestion → earnings).

### The four AI features and the AI tag

| Feature | Status | What exists now / what's missing |
|---|---|---|
| Venue matching | Done | Rule-based scorer with "why it fits" and a match score, AI tag on Describe, Matches and the Space page; tested. |
| Set-up previews | Done | Prepared AI images with a visible "AI preview" watermark and the "AI · Set-up preview, not a photo" label, same angle as the empty photo, event chips for the villa. |
| Owner price suggestions | Done | Rule-based (similar spaces, season, demand), with reasons and the AI tag. |
| WhatsApp assistant | Done | Scripted chat in English and Arabic with the AI tag; says it is AI in its first message; hands 80+ guests or "person" to a coordinator; never gives final permit advice; also appears after booking on Confirmation. |
| AI tag (Aurora pill, Deep Ink "AI"; brand v2) | Done | `components/AiTag.tsx` on all four AI features. |

### Legal rules

| Rule | Status | What exists now / what's missing |
|---|---|---|
| REGA FAL licence: "Licensed by REGA (FAL)" + ad licence number per listing | Done | Footer line and an ad licence number on each listing, both placeholders. |
| SAMA-licensed payment partner; Masa7a invoices only its fee; deposit is a hold | Done | Book, PriceSummary, Quote preview, and Confirmation state payment goes through a SAMA-licensed provider with split payouts; Masa7a invoices only its 5% fee with VAT; deposit is a hold (SAR 500/2,000), not a charge. |
| No overnight stays at launch | Partial | Book says "Daytime and evening only: no overnight stays" and requires ticking "No overnight stays" in Step 4 house rules and Step 6 waiver clauses; the Space page lists overnight stays under "Not allowed". Still partial: multi-day bookings remain allowed. |
| Only licensed spaces (municipal licence + Civil Defense; chips on listings) | Done | Licence data per space, "Municipal licence ✓" and "Civil Defense ✓" chips, matches and bookings only for licensed spaces; owners attach both licences on `/owner/verify` before going live. |
| Permit guidance, not guarantees ("public or private?", GEA lead time, block too-soon dates) | Done | Book asks public or private; public shows the GEA steps and lead time and blocks too-soon dates; likely steps always say "not final advice"; no "guaranteed" wording (tested). |
| AI labels (watermark, assistant disclosure, AI tag) | Done | "AI preview" watermark on every preview, the assistant says it is AI, AI tags on all AI features. |
| PDPL consent screen before sign-in or data collection, with a privacy notice link | Done | Dedicated Step 2 PDPL consent screen before Nafath sign-in on `/book/:id`, plus consent before owner listing, both linking to `/privacy` (also in the footer). |
| Vacancy fee: no savings promises | Done | List and Earnings now say "new income from idle space, with no long lease"; no vacancy-fee claims. |
| Cancellation and refund terms on each booking | Done | On Book and Confirmation (`CANCELLATION_TERMS`, test values). |
| VAT shown on the service fee | Done | `lib/pricing.ts` and `PriceSummary` show the 5% service fee and 15% VAT on the service fee. |

### Events

| Item | Status | What exists now / what's missing |
|---|---|---|
| Start with: meetings and workshops | Done | Business meeting and Workshop. |
| Start with: hackathons and conferences | Done | Hackathon added (office floor, warehouses); conference unchanged. |
| Start with: birthdays, new-baby receptions, friends' get-togethers | Done | All three are choices, matched to sample spaces. |
| Start with: café quiet-hour bookings | Done | Café space type and the sample Prince Turki Street Café (quiet hours 9:00–15:00 weekdays). |
| Start with: Eid and Ramadan gatherings | Done | "Eid or Ramadan gathering" choice; the matcher reads eid, ramadan, iftar, suhoor, ghabga. |
| Professional: company gathering; brand pop-up and launch | Done | "Company gathering", "Brand pop-up" and "Product launch" are choices; brand activation and corporate offsite stay only in the data. |
| Hold for later: weddings, pool days, football, overnight | Done | Full wedding, pool day and football show greyed out as "Coming later"; the villa pool-day preview chip is hidden. Engagement or milka stays (allowed). No overnight. |
| Old types not in the handoff list | Done | Dropped from the choices (Baraa, 3 Dec); kept in the data only for existing sample images. Coming later (full wedding, pool day, football) shows greyed out. |
| Saudi needs in listings and filters: prayer space, parking, separate or women-only areas, evening timing, noise limits | Done | `saudiNeeds` per space; chips + sound line on the Space page; "Must have" filter on Matches (`meetsNeeds`, tested). |
| Personal track cap: private, no tickets, up to 150 guests | Done | Enforced in `lib/bookingTrack.ts` (`resolveTrack`) and `/book/:id` Step 1; auto-switches to Professional if exceeded. |

### Done in the rebrand (for the record)

Tokens, Lexend + Inter (bundled), masa7a logos and favicon, Electric Violet gradient buttons, no coral, contrast rule, sentence-case headlines, "Masa7a" everywhere user-facing, "Idle space, revived." line, booking references `MS7-1234`, CLAUDE.md rules, old handoff archived.

---

## History: Space Revival milestones (M0–M7)

## M0 · Setup (done)

- [x] Vite + React + TS + Tailwind v4, brand tokens, fonts bundled locally (works offline)
- [x] Logos, global example banner, layout, home page
- [x] Routes and clickable stubs for every journey step
- [x] `config/business.ts`, 8 example spaces, add-ons, `lib/pricing.ts` with tests
- [x] Screenshot script (1920×1080)

## M1 · Shared journey state

- [x] `src/lib/journey.ts` (pure reducer + sessionStorage load/save, tested) and `src/state/JourneyContext.tsx` (`useJourney()`): event brief, booking draft (space, unit, quantity, date, add-ons), confirmed booking. Matches are **not stored**: work them out from the brief with `lib/match.ts`, so editing the brief can't leave stale results. Same for prices (`confirmedBreakdown`). "Reset demo" link in the footer.

## M2 · Renter journey (Must) — the core of the demo

- [x] **Describe the event** (`/find`): step by step (event, guests, where and when, budget) or one sentence instead, per `docs/DESIGN.md`. One main button: *Find my spaces*. (Example briefs and an hours question were not in the picked design.)
- [x] **`lib/match.ts` + tests — venue matching (AI feature, Lead).** Alpha = transparent rule-based scorer, honestly described:
  - parse free text: guest count, city (English and Arabic: الخبر، الدمام، الظهران), event keywords (launch, shoot, workshop, exhibition, pop-up, graduation, offsite …), budget, hours
  - score each space: event-type fit (`bestFor`), capacity fit (guests ≤ capacity and not lost in a huge space), city, budget fit (estimated cost via `priceBooking`), indoor/AC bonus for hot months
  - return top 3–5 with a score and a one-line **"why it fits"** built from `highlights` and the matched criteria ("Fits 80 guests with room to move · roller door for load-in · within budget at SAR 3,200/day")
- [x] **Matches** (`/matches`, full-screen photo slider per `docs/DESIGN.md` direction E; earlier version was a ranked list): ranked cards with photo, why-it-fits, price from, capacity, city, Vetted / Permit-ready / Example badges, a small "Smart match" tag. Show the brief at the top with an *Edit* link.
- [x] **Space page** (`/space/:id`, option A layout in direction E style; previews are labelled placeholders until M3 images are added): photo gallery, capacity, size, hourly + daily price, amenities, badges, sample rating labelled as example, **event preview** (see M3) labelled *Concept preview, not a photo*, "Likely permit steps" list with the disclaimer that the team confirms permits. One main button: *Book this space*.
- [x] **Book** (`/book/:id`, direction E style): date, hourly vs full day (respect `minHours`; nudge with `dayRateIsCheaper`), add-on toggles, live breakdown (space, each add-on, subtotal, VAT 15%, total), PDPL consent checkbox required to confirm.
- [x] **Confirmation** (`/confirmation`, direction E style): booking reference (fake), summary + breakdown, next steps (permit check, setup visit, day-of), coordinator contact (`SAMPLE_COORDINATOR`), named coordinator when guests ≥ `COORDINATOR_GUEST_THRESHOLD`.

## M3 · Photos and event previews (Lead feature)

- [x] Space photos (4 headline spaces, AI-generated example images, 4 angles each; the other 6 sample spaces keep labelled placeholders): put 2–4 images per space in `public/spaces/<id>/` and list them in `data/spaces.ts`. Use free-licence stock (Unsplash / Pexels) or the team's own photos; record each source in `public/spaces/CREDITS.md`. The `SpacePhoto` placeholder covers any gaps.
- [x] Event previews (done with prepared AI concept images, same angle as the empty photo, event chips for the villa): for 3–4 headline spaces, a "raw → set up for your event" view. Best demo option: before/after concept images made ahead of time with an image generator and saved in `public/previews/<id>-<event>.jpg`; fallback: an illustrated overlay (SVG) on the raw photo. Always labelled *Concept preview, not a photo*. Mocked: say so in the README.

## M4 · Owner journey (Should)

- [x] **List a space** (`/owner/list`, direction E style): type, city + district, size, photo upload (local preview only), available-for event types, "Free photos and listing. Commission only." PDPL consent.
- [x] **`lib/priceSuggestion.ts` + tests — price suggestions (AI feature, Lead):** base = median SAR/m²/hour of similar sample spaces (same type, then same city), × season factor (cooler months Oct–Apr busier, summer quieter), × demand factor (weekend/evening), rounded to friendly numbers; day rate ≈ 7× hourly. Return the reasons as bullet text.
- [x] **Suggested price** (`/owner/price`, direction E style): recommended hourly and daily rate with the reasons and a "similar spaces" comparison; accept or adjust.
- [x] **Availability** (`/owner/availability`, direction E style): month calendar, click to open/block dates, a few sample bookings pre-filled.
- [x] **Earnings** (`/owner/earnings`, direction E style): sample bookings table: gross, commission (`COMMISSION_RATE`, marked test value), payout; month total; a note on offsetting the vacancy fee (up to 5% of rental value).

## M5 · WhatsApp assistant (Supporting)

- [x] `/assistant` (direction E page, built directly): WhatsApp-style chat mock, scripted replies in English and Arabic (RTL bubbles), quick-reply chips ("Spaces in Khobar this weekend?", "هل المكان مرخص؟"), hands large bookings to a human coordinator, refuses to give final permit advice.

## M6 · Polish for the deck and the expo

- [x] Phone layout check (390 px) for every screen; nav collapses on mobile (every route checked empty and with demo data: no sideways scroll, no console errors, one coral button at most)
- [x] Empty/edge states: no matches, below minimum hours, unknown space id (also: no brief, no booking, no owner listing, unknown route → Home)
- [x] Dark theme toggle (brand v2 Mint Glow, 3 Dec 2026)
- [ ] Optional (open question): Arabic UI toggle with `dir="rtl"`

## M7 · Ship

- [x] README: run steps, "Real vs mocked" table accurate, sample-data disclaimer
- [ ] Deploy (GitHub Pages, Netlify or Vercel) and add the live link to the README
- [x] `npm run screenshots` → 1920×1080 (9 shots incl. the gallery set up and owner earnings; PNGs not committed): matching results, space page with preview, booking summary, owner price suggestion (+ home)
- [x] Offline rehearsal: `npm run rehearse` passes (both journeys + assistant, no external requests, fonts bundled). Still do one run on the expo laptop with Wi-Fi off. `npm run build && npm run preview` with Wi-Fi off; both journeys work end to end
- [ ] Push to GitHub, add Baraa as collaborator if private, send the repo + live link + screenshots

## Open questions (ask the team, don't guess)

- Arabic and English from day one, or English first?
- Final commission and fee values (from the financial brief) → update `config/business.ts` only
- Does the expo demo need to run offline? (The build already works offline; just rehearse it.)
