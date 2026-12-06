# Track notes: assistant-demo

Branch `iphone/assistant-demo` (from `iphone/shell` dc2cb55). Owns `/assistant`, `/demo`, `/privacy`, `lib/assistant.ts`, `lib/demo/autopilot.ts`, `components/assistant/*`, `components/demo/*` and `scripts/*` (rehearse, screenshots, lab-shots, plus a shared `scripts/demo-seed.mjs`).

## Update 4 Dec: live Claude replies

- **Endpoint:** `POST /api/assistant` (`server/assistant.ts`), served by the Vite dev and preview servers (`assistantApi()` in `vite.config.ts`, key from `.env.local`) and on Cloudflare Pages by `functions/api/assistant.ts` (secret `ANTHROPIC_API_KEY`). The key never reaches the browser. `GET` returns `{ live, model }` only.
- **Model:** `claude-opus-5-5`, effort low, streamed, with the server-side fallback beta. The system prompt is built from `data/spaces.ts`, add-ons, cancellation terms, fees, VAT and `PERMIT_DISCLAIMER`, has no date in it, and is cached; today's date and the space being booked go in a short context note at the end.
- **Reply format:** plain text. The model ends with `[[spaces: ids]]` (up to 3, checked against the real list) and `[[ask: q1 | q2]]` (follow-up chips); the server strips them and sends NDJSON: `{t:'d',text}` while streaming, then `{t:'done',spaces,followUps}`, or `{t:'error',reason}`.
- **Client:** `lib/aiAssistant.ts` (`assistantLive()`, `askLive()`) fails soft. Offline, no key, no first words within 15 s, or an error: the prepared reply follows instead. `chatStore.ts` streams into a growing bubble (`streaming`), and the input and chips wait until it ends.
- **Which replies go live:** permits, prices, spaces and anything unmatched. Starting a booking, changing its date, asking the owner and the two hand-offs (`SCRIPTED_ONLY`) stay prepared, because they act in the app.
- **Screen:** the header reads "AI replies can be wrong. The team confirms bookings and permits." when live. "Why this answer" on a live reply says it was written by Claude, an AI model, and that permits and bookings are confirmed by the team.
- **Safety limits:** same-origin only (403 otherwise), body up to 32 KB, the last 12 turns, 1,500 characters a message.
- The rehearsal answers the status check "not live", so it tests the prepared replies and never spends money.

## What was built (3 Dec)

### Assistant (`/assistant`)
- **Chat in Aurora brand colours**, not iMessage blue: the visitor's bubbles use the Aurora gradient with Deep Ink text (right); the assistant's are white cards (dark surface in dark mode) with ink text (left). Bubbles spring up from the bottom (`spring.snappy`); under Reduce motion only the fade stays.
- **3-dot typing indicator** (Aurora dots, about a second, static under Reduce motion). The header orb "works" only while typing.
- **Quick-reply chips** in one sideways row above the field; a reply's follow-up questions come first.
- **Example-space cards** in the chat (`SpaceCardInChat`): photo with `layoutId="space-photo-<id>"`, Example badge, details. Tap → `/space/:id` with `{ state: { morph: true } }`, so it morphs into the space-page hero once space-booking sets the same `layoutId` there.
- **It can act in the demo**, only when the visitor taps the offered button:
  - "Book the Rakah Warehouse on Thursday" → *Start booking for Thu 10 Dec* → `selectSpace` + `updateDraft({ date })` → `/book/:id`.
  - "Move my booking to Friday" → *Change to Fri 4 Dec* → `updateDraft({ date })` (with no booking in progress it offers to start one).
  - "Ask the owner for early set-up" → *Send request to the owner* → 3.5 s later the **"Owner accepted your request"** demo notification plus a sample reply in the chat.
- **First message says it is AI and scripted.** Copy has no first-person "I", no exclamation marks, no promises (checked by tests).
- **"Why this answer"** under every reply (except the greeting) opens the shared `WhySheet`: which scripted rule answered and the words that triggered it, "Live AI model ○", "Final permit advice ○" on permit answers.
- The chat lives in `components/assistant/chatStore.ts` (module store + sessionStorage), so it survives opening a space and coming back, a tab switch and a refresh. Reset demo and Start autopilot clear it. The nav bar has a "New chat" button.
- `lib/assistant.ts` rules, in order: big events (80+ guests) and "person" → coordinator; owner requests; date changes; booking with a named space or day; permits (always ends with `PERMIT_DISCLAIMER`); prices; spaces; greeting; fallback. New helpers: `parseDay` (tomorrow, weekdays and "10 Dec", English and Arabic), `formatDay`, `spaceNamedIn`, `RULE_LABEL`. 18 tests in `assistant.test.ts`.

### Demo autopilot
- `lib/demo/autopilot.ts`: `AUTOPILOT_SCRIPT` covers **all 12 bus step ids in bus order** with a caption and a hold time each; journeys **Renter** (10 steps), **Owner** (2) and **Full** (12). Estimated length about 43 s for Full once every step exists.
- Navigation: if a step is not registered, it goes to the step's `DEMO_STEP_ROUTES` route (owner steps switch tabs instantly), waits up to 2.5 s, then tries the `fallback`. **Missing steps are skipped** with `[demo] step "…" is not built yet; skipped`, and the run ends with `[demo] autopilot finished: n ran, m skipped (…)`.
- **Banners** after the right steps, only if the state shows it really happened: after `book.pay` **"Booking confirmed"** (space · day · start time, opens `/bookings/:ref`); after `pass.show` **"Owner accepted your request"** (set-up 1 hour early); after `owner.golive` "New booking request" (only when `ownerLive`). All are the shell `Banner`, labelled "Demo notification".
- The runner lives in the always-mounted `AutopilotPill` (shell), so it keeps playing while screens change; `/demo` starts it with `requestAutopilot(journey)` after a fresh reset.
- **The "Autopilot" pill**: glass pill under the nav bar with "n of 12 · caption", an Aurora progress line and "tap to stop". **Any real tap** (AppShell) **or key press** (pill) stops it; the pill then says "Stopped · over to you", or "Autopilot finished", for 2 s. No AI orb on it (the autopilot is not an AI feature).
- `document.documentElement.dataset.autopilot` = `running | done | stopped | idle`, for scripts.
- 6 tests in `lib/demo/autopilot.test.ts` (script covers the bus; skips missing steps; banners only after a real booking; stops on a tap). CLAUDE.md limits unit tests to pricing/matching/suggestion; these guard the merge, since every other track plugs into this script.

### `/demo` (Demo settings)
Journey choice (Renter / Owner / Full), **Start autopilot** (the one Aurora button), the step list with the last run's result (✓ played, – skipped "not built yet"), demo notifications by hand ("Booking confirmed", "Owner accepted your request"), Reduce motion, theme, **Keep the screen on** (Screen Wake Lock, re-taken when the app comes back), **Offline** status (service worker active + number of precached files; also asks `navigator.storage.persist()`), Reset demo (also clears the chat), About.

### `/privacy`
Restyled inside the shell: nav bar with Back, iOS large title, a mint placeholder note, one grouped card of sections, AI tag on "AI features". Same wording, still a placeholder.

### Scripts
- `scripts/demo-seed.mjs` (new, shared): `BASE`, `CHROME_PATH`, the three phone sizes and the laptop, every route, a seeded `sr-journey-v2` journey (brief, draft, confirmed `MS7-4821`, the example booking, owner listing), splash skip, theme.
- `npm run rehearse` (`scripts/rehearse.mjs`), five passes:
  1. **smoke**: all 18 routes at 375×667, 390×844, 430×932 with `?frame=0`, plus 390×844 dark + Reduce motion: no page errors, no horizontal overflow, the screen has content, no request leaves localhost.
  2. **assistant**: AI greeting, quick reply → Start booking action → card opens the space page → Start booking sets the date, Arabic permit answer, ask the owner → "Owner accepted your request" banner, AI tag. (4 Dec: signs in as the renter demo account first; the routes now cover both menus.)
  3. **autopilot**: Full demo plays to the end, lists skipped steps, collects banners; a real tap stops a second run.
  4. **frame**: the laptop frame (1920×1080) runs the app in its phone.
  5. **offline**: against the **production build with its service worker**: first visit online until precache settles, then **airplane mode** (`context.setOffline`), cold start, all 18 screens and their images, fonts, `/demo` says Ready, laptop frame offline. A file that fails online too is reported as *missing from the build* (a warning), not as an offline failure.
  - `STRICT_STEPS=1` makes skipped steps and missing files fail (use after the merge). `ONLY=smoke,assistant,…` runs some passes. `BASE_URL` points at a dev server (then the offline pass is skipped with a warning).
- `npm run screenshots` (`scripts/screenshots.mjs`): 16 shots × 375×667, 390×844, 430×932 (`?frame=0`, 3×) and the laptop frame 1920×1080 (the deck format) into `screenshots/iphone/<size>/`. `SIZES=`, `ONLY=`, `DARK=1`.
- `scripts/lab-shots.mjs`: unchanged (no lab options in this build, per §9).

## Results (3 Dec 2026, against the stubs from the other tracks)
- `npm run build` and `npm test` pass (134 tests).
- Rehearsal on the production build (`vite preview --port 4185`): **REHEARSAL PASSED**. Smoke 18/18 routes at all three sizes plus dark + Reduce motion; assistant pass; autopilot (finished in 50 s, a real tap stops it); laptop frame; offline (47 files precached, cold start in airplane mode, all 18 screens and images, fonts, `/demo` Ready, laptop frame offline). Two warnings: the autopilot skips all 12 steps because no track has registered its steps on this branch (expected until the merge), and `/tours/rakah-warehouse.jpg` is missing from the build.
- Screenshots (`ONLY=assistant,demo,privacy`) at the three sizes and in the laptop frame: no overflow.
- Checked by eye at 375×667, 390×844 and 430×932 (`?frame=0`), in the laptop frame, in dark mode and with Reduce motion.

## For the parent session
- After merging all tracks: `npm run build`, `npx vite preview --port 4173`, then `STRICT_STEPS=1 npm run rehearse` (with `CHROME_PATH=C:/Users/callm/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe` on this machine: the installed Playwright wants chromium-1255, which is not downloaded). Every step should play and the banners "Booking confirmed" and "Owner accepted your request" should be listed.
- `public/tours/rakah-warehouse.jpg` is requested by today's `LookAround` but does not exist; the tour360 track replaces it.
- `.gitignore` covers only `screenshots/lab/`; add `screenshots/iphone/` if the shots should stay local.
- README "Real vs mocked": the assistant now *acts* in the demo (starts a booking, changes the date, sends a demo owner request) and the autopilot plays the journeys; both are mocked.
- `docs/DESIGN.md`: record the Aurora chat bubbles (visitor = Aurora gradient + Deep Ink, assistant = white card) and the glass Autopilot pill.
- Real-iPhone checklist for 8 Dec: `docs/iphone/DEVICE-TEST.md`.
