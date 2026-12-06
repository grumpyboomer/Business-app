# iPhone showcase: who owns what

Branch `iphone/shell` (Session 0) built the shell, installed every library and stubbed every file a track owns. After it, **each file has exactly one owner**. Edit only your own files; if you need a change in someone else's file or in a shared contract, ask the parent session.

Spec: `DECISION-BRIEF.md` (research notes folder), §6 and §9. Brand v2 "Aurora" and the honesty, AI and legal rules in `CLAUDE.md` hold everywhere.

## Tracks, branches and dev ports

| Track | Branch (suggested) | Dev server | Autopilot steps it registers |
|---|---|---|---|
| shell (done) | `iphone/shell` | `npm run dev -- --port 5180` | none |
| discover | `iphone/discover` | `npm run dev -- --port 5181 --strictPort` | `describe.sample`, `describe.submit`, `matches.next`, `matches.open` |
| space-booking | `iphone/space-booking` | `npm run dev -- --port 5182 --strictPort` | `space.preview`, `book.start`, `book.next`, `book.pay`, `pass.show` |
| tour360 | `iphone/tour360` | `npm run dev -- --port 5183 --strictPort` | `space.tour` |
| owner | `iphone/owner` | `npm run dev -- --port 5184 --strictPort` | `owner.price.drag`, `owner.golive` |
| assistant-demo | `iphone/assistant-demo` | `npm run dev -- --port 5185 --strictPort` | none (it plays them) |

`.claude/launch.json` has one entry per track with these ports (`preview_start` by name).
Every track writes its notes to `docs/iphone/<track>.md` (its own file only).
`README.md`, `PLAN.md`, `CLAUDE.md` and `docs/DESIGN.md` are updated by the parent session at the end.
**Nobody but the parent session edits `package.json` or `package-lock.json`.** Everything is installed (below).

## File ownership

### shell (frozen after Session 0; changes go through the parent session)

| Path | What |
|---|---|
| `index.html`, `vite.config.ts` (PWA), `package.json`, `package-lock.json` | Meta tags, service worker, libraries |
| `public/apple-touch-icon-180x180.png`, `public/pwa-*.png`, `scripts/make-icons.mjs` | App icons from the brand-kit icon |
| `src/main.tsx`, `src/App.tsx` | Frame host vs app, route map |
| `src/components/shell/*` | `AppShell`, `StackOutlet` (+ edge swipe), `TabBar`, `NavBar`, `LargeTitle`, `PageChrome`, `Sheet`, `Banner`, `ReduceMotion`, `StatusBar`, `PhoneFrame`, `ShellFooter`, `ShellContext`, `routeMeta` |
| `src/components/ui/*` | `Button`, `IconButton`, `Chip`, `GhostChip`, `SegmentedControl`, `Switch`, `GlassSurface` |
| `src/components/ai/*` | `AiOrb`, `StreamingText`, `WhySheet`, `AiTag`, `ExampleBadge` (old paths `components/AiTag.tsx` and `components/ExampleBadge.tsx` re-export them) |
| `src/components/Splash.tsx`, `src/components/ThemeToggle.tsx` | Splash; theme store (`useTheme`, `setTheme`) and toggle |
| `src/styles/index.css`, `src/styles/motion.css`, `src/styles/tokens.css` | Theme, motion tokens, glass, shell layout (tokens.css stays unchanged from the brand kit) |
| `src/lib/motion.ts`, `src/lib/haptics.ts`, `src/lib/device.ts`, `src/lib/tabs.ts` | Springs and tokens, haptics, run mode, tab model |
| `src/lib/journey.ts` + `journey.test.ts`, `src/state/JourneyContext.tsx` | Shared state (fields below) |
| `src/lib/demo/bus.ts`, `src/lib/demo/useDemoStep.ts` | Autopilot contract |
| `.claude/launch.json` | Dev servers per track |
| `docs/iphone/OWNERSHIP.md` | This file |

### discover

| Path | What |
|---|---|
| `src/pages/explore/Explore.tsx` | Explore tab root (stub wraps today's Home) |
| `src/pages/Home.tsx`, `src/styles/home.css` | Today's Home; may be deleted once Explore replaces it |
| `src/pages/renter/DescribeEvent.tsx`, `src/pages/renter/Matches.tsx` | `/find`, `/matches` |
| `src/components/discover/*` | `Composer`, `LiveChips`, `SampleVoice`, `Waveform`, `ThinkingSteps`, `MatchDeck`, `MatchCard`, `MatchRing`, `MustHaveSheet`, `RefineChips` (stubs) |
| `src/lib/match.ts` + `match.test.ts`, `src/lib/briefChips.ts` (stub) | Matcher, live chips |
| `src/data/demo.ts`, `src/styles/editorial.css` | Demo briefs; editorial styles (also imported by `main.tsx`; check other users before removing classes) |

### space-booking

| Path | What |
|---|---|
| `src/pages/renter/SpacePage.tsx`, `Book.tsx`, `Confirmation.tsx` | `/space/:id` (links to `/space/:id/tour`), `/book/:id` (Review & sign), `/confirmation` (should become a redirect to `/bookings/:ref`) |
| `src/pages/bookings/Bookings.tsx`, `src/pages/bookings/Pass.tsx` | `/bookings`, `/bookings/:ref` (stubs) |
| `src/components/SpaceGallery.tsx`, `SpaceImage.tsx`, `QrAccessPass.tsx`, `PriceSummary.tsx` | Existing parts |
| `src/components/preview/*`, `src/components/booking/*`, `src/components/pass/*` | Stubs listed in each file header |
| `src/lib/photos.ts`, `bookingTrack.ts` (+test), `checkout.ts`, `pricing.ts` (+test), `permits.ts` (+test), `licences.ts` | Booking logic |
| `src/data/spaces.ts` (+test), `src/data/types.ts`, `src/data/addons.ts` | Sample spaces and add-ons |
| `public/spaces/**`, `public/previews/**` | Photos and AI previews |

### tour360

| Path | What |
|---|---|
| `src/pages/tour/TourPage.tsx` | `/space/:id/tour`, full screen, no tab bar (stub shows today's viewer) |
| `src/components/tour/*` | `TourViewer`, `MiniMap`, `HotspotSheet`, `GyroButton`, `TourAutoplay`, `ModeBar` (stubs) |
| `src/components/LookAround.tsx` | Today's single-image Pannellum viewer |
| `src/data/tours.ts` (stub types), `public/tours/**` | Tours and panoramas (precached, up to 30 MiB a file) |
| `public/models/**` | P2 dollhouse (`@google/model-viewer` is **not** installed yet; ask the parent session) |

### owner

| Path | What |
|---|---|
| `src/pages/host/HostHome.tsx` | `/host` (stub) |
| `src/pages/owner/*` | `/owner/list`, `/owner/price`, `/owner/availability`, `/owner/verify`, `/owner/earnings` |
| `src/components/OwnerSteps.tsx`, `src/components/owner/*` | `DemandCurve`, `GoLiveCelebration` (stubs) |
| `src/lib/priceSuggestion.ts` (+test), `src/lib/owner.ts` (+test), `src/data/owner.ts` | Price suggestion, owner logic and samples |

### assistant-demo

| Path | What |
|---|---|
| `src/pages/Assistant.tsx`, `src/components/assistant/*` | `/assistant`; `ChatThread`, `Bubble`, `TypingDots`, `SpaceCardInChat`, `QuickReplies` (stubs) |
| `src/lib/assistant.ts` (+test) | Scripted replies |
| `src/pages/demo/DemoSettings.tsx` | `/demo` (built by the shell; this track takes it over) |
| `src/lib/demo/autopilot.ts`, `src/components/demo/AutopilotPill.tsx` | The script over the bus; the pill (working stubs) |
| `src/pages/Privacy.tsx` | `/privacy` |
| `scripts/rehearse.mjs`, `scripts/screenshots.mjs`, `scripts/lab-shots.mjs` | Rehearsal (now at 390 × 844 with `?frame=0`), screenshots |

### Parent session only

`README.md`, `PLAN.md`, `CLAUDE.md`, `docs/DESIGN.md`, `src/config/business.ts`, `src/pages/lab/*`, `src/components/StubPage.tsx`, `docs/handoff/**`.

## Shared contracts

### Routes (App.tsx)

Since 4 Dec there are two kinds of account, each with its own tab bar. The app opens on `/welcome` (log in or sign up, neither live, plus **Try a demo account** → Renter or Host / Owner). The choice is `state.account`; with no account every screen except `/welcome`, `/demo`, `/privacy` and `/lab/*` sends you to `/welcome`.

| Menu | Tab | Routes |
|---|---|---|
| Renter | Explore | `/` · `/find` · `/matches` · `/space/:id` · `/space/:id/tour` (full screen) · `/book/:id` · `/owners/:id` |
| Renter | Bookings | `/bookings` · `/bookings/:ref` · `/confirmation` |
| Renter | Assistant | `/assistant` |
| Renter | Account | `/account` |
| Owner | Today | `/host` |
| Owner | Spaces | `/owner/spaces` · `/owner/spaces/*` · `/owner/list` · `/owner/price` · `/owner/availability` · `/owner/verify` |
| Owner | Requests | `/owner/requests` · `/owner/requests/:id` |
| Owner | Earnings | `/owner/earnings` |
| Owner | Account | `/owner/account` |
| — | No tab bar | `/welcome` · `/demo` · `/privacy` · `/lab/*` |

Back pops to the screen you came from, unless you reached the current screen with a tab tap; then it goes to the screen's parent (`parentPath`) and replaces the entry instead of adding one.

`lib/tabs.ts` maps routes to tabs (`tabForPath`), roots (`isTabRoot`), default tab-bar visibility (`hidesTabBar`: hidden on `/book/:id`, the tour, and the no-tab screens) and the Back target after a deep link (`parentPath`). To add a route, ask the parent session.

### Page frame (components/shell/PageChrome.tsx)

Every routed screen renders inside its own page frame: its own scroller, a sticky glass nav bar (Back chevron, title, the global **Examples** pill) and a small legal footer. From your screen's file:

```tsx
usePageChrome({ title: 'The Rakah Warehouse', tabBar: false, navTone: 'clear', hideNavBar: false, footer: true })
<NavBarAction><IconButton label="Share">…</IconButton></NavBarAction>   // right end of the nav bar
<LargeTitle>Bookings</LargeTitle>                                       // iOS large title; compact title appears on scroll
const scroller = usePageScroller()                                      // this screen's scroll element
```

- The body never scrolls. `window.scrollTo` is redirected to the active screen's scroller, so old code keeps working; new code should use `usePageScroller()`.
- Leave room at the bottom: screens with the tab bar get `padding-bottom: var(--tabbar-space)` automatically. A pinned bottom bar of your own should sit at `bottom: 0` with `padding-bottom: max(var(--safe-bottom), 12px)`.
- Safe areas: use `var(--safe-top)` / `var(--safe-bottom)` (not raw `env()`), so the laptop frame fakes the iPhone 12 notch (47 px) and home indicator (34 px). Never hard-code a phone size; use `dvh`/`svh`.
- `hideNavBar: true` screens (full-screen photo, 360° tour) must draw their own Back button below `var(--safe-top)`.

### Navigation and transitions (StackOutlet)

- `navigate(to)` slides in from the right; Back and `navigate(-1)` slide out. Tab switches are instant.
- `navigate(to, { state: { tab: true } })` instant · `{ back: true }` animates as Back · `{ morph: true }` quick cross-fade.
- **Shared-photo morph:** the match card photo and the space-page hero both set `layoutId={\`space-photo-${space.id}\`}` on a `motion` element. Push with `{ state: { morph: true } }` so the stack cross-fades while the photo morphs. For a morphing Back, call `setNextStackTransition('morph')` (exported from `components/shell/StackOutlet`) before `navigate(-1)`. Discover owns the card side, space-booking the hero side.
- Edge swipe back (20 px strip on the left) runs in the installed app and the laptop frame only; in a Safari tab, Safari's own swipe applies. The Back chevron is always there.

### Sheet (components/shell/Sheet.tsx)

```tsx
<Sheet open={open} onClose={close} title="Must have"                    // title = accessible name
  detents="content" | DETENTS.half | DETENTS.peek | [0.4, 1]             // default 'content'
  initialSnap={0} footer={<Button variant="primary" block>…</Button>}
  accessory={<AiTag />} hideTitle disableDrag disableClose onSnap={(i) => …}>
  …
</Sheet>
```

Always use this wrapper, never `react-modal-sheet` directly. Close button, drag down and backdrop tap all close it (unless `disableClose`, e.g. while paying).

### Banner (components/shell/Banner.tsx)

```ts
const banner = useBanner()
banner.show({ title: 'Booking confirmed', body: 'The Rakah Warehouse · Thu 10 Dec', to: '/bookings', icon: 'check' | 'bell' | 'ai' | 'calendar', duration: 4000 })
banner.hide()
```

Always labelled "Demo notification". Swipe up to dismiss; tap opens `to`.

### WhySheet (components/ai/WhySheet.tsx)

```tsx
<WhySheet open onClose={close} title="Why this space" summary="Fits 3 of 4 of your details."
  rows={[{ label: 'Holds 80 guests', met: true }, { label: 'Within SAR 4,000', met: false, detail: 'Over by SAR 450' }]}
  note="Rule-based in this alpha. It can be wrong." />
```

Carries the AI tag and "Met n of m". Use it for every AI output's "Why?".

### Other shared components

- `ui/Button` (`variant="primary"` = Aurora, at most one per screen; `"ink"` on Aurora backgrounds; `block` = 52 px full width; `haptic`), `ui/IconButton` (`label` required), `ui/Chip` (`selected` → aria-pressed), `ui/GhostChip`, `ui/SegmentedControl`, `ui/Switch` (native iOS switch), `ui/GlassSurface` (max two glass layers on screen).
- `ai/AiOrb` (`working`, `size="rest"|"listening"|px`; stops breathing by itself after 4.5 s), `ai/StreamingText` (summaries and "Why" sentences only, never prices or counts), `ai/AiTag`, `ai/ExampleBadge`.
- `lib/motion.ts`: `spring.smooth | snappy | bouncy | drag`, `duration`, `ease`, `fade`, `press`, `enterFrom`, `dragElastic`, `flingVelocity`, `stagger`, `stackTransition`. CSS twins in `styles/motion.css` (`--dur-*`, `--ease-*`, `glass`, `pressable`).
- `useReduceMotion()` (OS setting **or** the /demo switch). `<MotionConfig reducedMotion>` already turns Motion transforms off; check the hook for anything else (auto-rotate, autoplay, confetti, tilt, sheen).
- `lib/haptics.ts`: `ref={hapticRef}` on a real tap target (or `<Button haptic>`). iPhone only, real taps only, never during the autopilot; always pair with a visual cue. About six moments in the whole app.
- `useTheme()` / `setTheme()` from `components/ThemeToggle`.

### Journey state (lib/journey.ts, sessionStorage key `sr-journey-v2`)

| Field | Type | Notes |
|---|---|---|
| `brief` | `EventBrief \| null` | unchanged |
| `draft` | `BookingDraft \| null` | **new field `startTime: string \| null`** (`'HH:MM'`, 24 h); set with `updateDraft` |
| `confirmed` | `ConfirmedBooking \| null` | latest booking; **new field `example: boolean`** |
| `listing` | `OwnerListing \| null` | unchanged |
| `shortlist` | `string[]` | space ids; action `{ type: 'toggleShortlist', spaceId }` |
| `tabStacks` | `Record<TabId, string>` | last path per tab; the shell keeps it (`setTabPath`) |
| `bookings` | `ConfirmedBooking[]` | newest first; starts with `EXAMPLE_BOOKING` (`MS7-2048`, Corniche View Rooftop, `example: true`); `confirm` adds to the top |
| `ownerLive` | `boolean` | action `{ type: 'setOwnerLive', live }` (owner track sets it on Go live) |
| `demo` | `{ autopilot: boolean; reduceMotion: boolean }` | action `{ type: 'setDemo', patch }`; the shell mirrors `autopilot`; `reset` keeps `reduceMotion` |

### Autopilot bus (lib/demo/bus.ts)

Step ids, in play order: `describe.sample`, `describe.submit`, `matches.next`, `matches.open`, `space.preview`, `space.tour`, `book.start`, `book.next`, `book.pay`, `pass.show`, `owner.price.drag`, `owner.golive`.

```ts
// In your screen (registered while it is mounted):
useDemoStep('matches.next', async ({ signal }) => { next(); await demoWait(900, signal) })
```

- `DEMO_STEP_ROUTES` says where each step registers. The autopilot navigates there first; `route: null` steps expect the previous step to have opened their screen (with a `fallback`).
- `runDemoStep(id)` resolves `false` for a missing step (skipped with a console note). Steps never throw.
- Any real tap stops the autopilot (`interruptAutopilot`); listen with `onAutopilotInterrupt`. Check `signal.aborted` between waits; use `demoWait(ms, signal)`.
- The autopilot cannot fire haptics (WebKit needs a real tap); show visual feedback instead.

## Libraries installed (verified on npm, 3 Dec 2026)

| Package | Version | For |
|---|---|---|
| `motion` | ^14.14.0 | Everything that moves (import from `motion/react`) |
| `react-modal-sheet` | ^5.7.1 | Behind `shell/Sheet` only |
| `@number-flow/react` | ^0.6.2 | Animated prices and counts |
| `canvas-confetti` (+ `@types/canvas-confetti`) | ^1.9.4 | Owner Go live only |
| `lean-qr` | ^2.7.4 | Real offline QR on the pass |
| `ics` | ^3.12.1 | Calendar event for the pass |
| `react-compare-slider` | ^4.0.0 | AI set-up preview compare |
| `@ncdai/react-wheel-picker` | ^1.2.3 | Custom start time (long-press on slot chips) |
| `ios-haptics` | ^3.3.0 | Behind `lib/haptics.ts` only |
| `sonner` | ^2.0.8 | Optional plain toasts (prefer `useBanner`) |
| `vite-plugin-pwa` (dev) | ^2.0.0 | Service worker and manifest |
| `pannellum` | 2.5.7 | 360° (already there) |

Not installed: `@google/model-viewer` (P2 dollhouse; the tour360 track asks the parent session).

`npm audit` reports 4 moderate advisories in `minimatch` under `workbox-build` (build time only, through `vite-plugin-pwa`); the suggested fix downgrades the plugin, so it was left as is.

## Laptop frame and devices

- Wider than 700 px and not the installed app: the page draws a generic CSS phone (iPhone 12 size, 390 × 844, notch) and runs the app inside it in an iframe. Add `?frame=0` before the hash to turn it off (`http://localhost:5180/?frame=0#/find`).
- Phones and narrow windows: full screen, no frame. Test at 375 × 667, 390 × 844 and 430 × 932.
- Offline: the build precaches js, css, html, images, fonts, json, `tours/**`, `glb`/`usdz` (files up to 30 MiB). Nothing is deployed from a track branch.
