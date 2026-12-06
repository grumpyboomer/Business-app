# Owner track (Host tab): notes

Branch `iphone/owner`, cut from `iphone/shell` (dc2cb55). Spec: DECISION-BRIEF §3 "(Owner) AI price", §6 "Parallel session 3", top-10 #10 and the confetti rule. Only files OWNERSHIP.md gives to `owner` were edited.

## What was built

| Route | What it does |
|---|---|
| `/host` | Large title. An example earnings card (December payouts, a NumberFlow count-up and a mini bar chart) that opens Earnings. Before a listing exists: a "List a space" card with a sample photo. While setting up: the listing with its step progress and "Continue: …". Once `ownerLive`: the live listing card with licence chips, and **Requests** (3 examples). Each request opens a sheet to accept or decline, with Undo. |
| `/owner/list` | Six questions, one per screen, sliding left and right with a pinned Back and Continue: type, where, size and guests, events (`EVENT_GROUPS`, with the "coming later" events greyed out), photos, then check and send with the PDPL consent. "Add" opens an action sheet: **Take a photo** (`<input capture="environment">` opens the iPhone camera), **Choose from library**, or **Use the sample photos** (the fallback; labelled Sample, AI-made concept images). "Fill in an example" fills every question. |
| `/owner/price` | The AI price on a **draggable example demand curve**. Drag or tap the chart (Robinhood scrub). The price rolls with NumberFlow. − / + buttons are the tap alternative and carry the **haptic tick**. The AI "Suggested" mark sits where the example payout peaks. Busy/Summer season switch. "Why this price" opens the shared `WhySheet`: the `priceSuggestion` reasons are rows, plus "your price vs the suggestion" (met when within 10%). Also an example hour-of-day demand strip, the day rate, and "Use this price" pinned at the bottom. |
| `/owner/availability` | iOS month calendar. Swipe or ‹ › changes the month. Tap a day to open its sheet: a native switch closes or reopens it; booked example days are read-only. "Hours renters can book" opens a sheet with presets and two **wheel pickers** (`@ncdai/react-wheel-picker`). Bookings end by 24:00, with at least the minimum hours. Open, closed and booked counts use NumberFlow. |
| `/owner/verify` | The 7 legal steps as rows: Nafath (+ CR/VAT for a company), right to rent, licences, team visit, house rules, IBAN, OTP-signed agreement. Each row opens its sheet and turns **mint-green with a check** when done, under a progress ring ("n of 7 ready"). The sheet footer moves to the next open step. "Fill every step with examples (demo)" fills them all. **Go live** fires the app's only confetti (`GoLiveCelebration`, brand Mint/Cyan/Light Mint/Cloud from the tokens, off under Reduce Motion) and sets journey `ownerLive`. After 1.6 s a demo `Banner` "New booking request · Birthday party · 40 guests" opens `/host`. The live view shows the licence chips and the REGA ad number placeholder. |
| `/owner/earnings` | The selected month's payout as a NumberFlow headline. A 6-month bar chart grows in with a stagger; tap a bar to pick a month. Totals cards, then a payout list where each row opens a sheet with value, the 10% commission and the payout. "What you pay" states that the 5% renter fee is paid by the renter, never taken from the payout. |

**Autopilot:**
- `owner.price.drag` scrubs the price up and down, opens and closes "Why this price", then accepts the suggestion. If there is no listing yet, it uses the example warehouse.
- `owner.golive` makes sure a listing and price exist, fills every verify step, then presses Go live (confetti and banner).
- Both were checked by playing the whole autopilot from `/demo`: `ownerLive` ends `true` with price SAR 400.

## Logic and data
- `lib/priceSuggestion.ts` adds the **example demand curve**. It is a logistic curve of booked hours a month against price, with its midpoint set so the example payout (price × hours × (1 − commission)) **peaks exactly at the suggested price**, which makes the "Suggested" mark honest. Helpers: `demandCurve`, `bookedHoursAt`, `monthlyPayoutAt`, `clampToCurve` (SAR 10 grid, 0.5–1.8 × the suggestion), `demandBand`. The base hours (64 busy, 40 quiet) and the steepness are TEST values. Tests are in `priceSuggestion.test.ts`.
- `lib/owner.ts`: `payoutHistory` (example past months at the owner's rate, plus December from the sample bookings) and `requestPayout`.
- `data/owner.ts`: `SAMPLE_REQUESTS`, `DEMAND_BY_HOUR`, `SAMPLE_LISTING_PHOTOS` (the rakah-warehouse empty photos), `EXAMPLE_PAST_MONTHS`. All fictional.
- `components/owner/ownerStore.ts`: request answers, bookable hours and verify progress live in sessionStorage under `masa7a-owner-*`. The shared journey shape is unchanged. "Reset demo" clears `ownerLive`; request answers are cleared on each Go live. The keys themselves survive a reset until the tab closes.
- `components/owner/OwnerUi.tsx`: `OwnerPage`, `BottomBar` (sticky, glass-flat, clears `--safe-bottom`), `Group`/`Row` (iOS inset list), `StepDot`, `StepButton`, `chipClass`.
- `components/OwnerSteps.tsx` is now a compact "Step n of 5" bar; the nav bar carries the title.

## Checks
- `npm test` and `npm run build` pass.
- The whole owner flow was walked in Playwright with real taps at 390×844 light, 375×667 light + Reduce Motion, 430×932 dark, 390×844 dark + Reduce Motion, and inside the laptop frame (1440×900). No console errors.
  - Confetti appears only in the normal-motion runs.
  - In dark mode, booked days use the ink/cloud pair, so they show on the dark card.

## For the parent session
- **Not checked on a real iPhone:** the camera capture input, haptics on − / +, the wheel pickers by touch, and swiping the calendar.
- **Haptics:** only the price − / + buttons are armed, which is the brief's "price tick" moment. The curve drag cannot fire haptics, because WebKit needs a tap.
- **Bookable hours** are one range for every open day. Per-date hours were left out.
- **REGA ad licence and the example IBAN** are placeholders, as before.
- **Commission:** 10% and the 5% renter fee are read from `config/business.ts`.
- **README "Real vs mocked":** worth one line each for the demand curve (rule-based example) and the camera photo picker (on-device preview only).
