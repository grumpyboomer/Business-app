# Discover track notes (`iphone/discover`)

Explore (`/`), Describe (`/find`) and Matches (`/matches`) for the iPhone showcase. P0, P1 and P2 are built.

## What each screen does

**Explore (`/`)** replaces the old website Home inside the shell (`src/pages/Home.tsx` is deleted; `src/styles/home.css` is now the discover stylesheet, imported by all three screens).
- Large title, then the "Describe your event" entry card. The card opens `/find`; its mic opens `/find` with the sample voice request playing.
- An AI tag caption ("Rule-based matching over example spaces"), and a "Your matches" link once a brief exists.
- "Start with" chips (Event Playbook): each opens `/find` with that event already picked.
- Example spaces: four licensed spaces with photo carousels (`SpaceCarousel`), pill dots capped at 5, Example badge, a sample rating, and the "360°" chip (`TourChip`) linking to `/space/:id/tour`.
- The AI set-up preview teaser (`PreviewTeaser`): Empty | Set up control; it switches to Set up once, 2 s after it scrolls into view (not under Reduce Motion). It keeps the Example badge and the AI preview label.
- The owner card links to `/host`.
- P2 map (`ExploreMap`): our own SVG drawing of the coast, so it works offline. Price pins are buttons with a 44 pt hit area. The list panel drags between peek and open; the "Show list / Show map" button does the same without dragging. Only licensed spaces appear. The page footer is turned off in map view.

**Describe (`/find`)**
- Composer (17 px, so iOS does not zoom) with live chips: found chips are filled and tappable; missing ones are dashed ghost chips that open a picker sheet (`BriefPicker`). A chip set by hand shows a pencil dot and later typing does not overwrite it.
- "Play a sample voice request": CSS waveform bars and words typed in at 180 ms each. It is labelled "Sample voice request · voice input is simulated in this demo" and never asks for the microphone.
- "Prefer step by step?" walks through the missing pickers. "How matching works" opens a sheet.
- `parseBrief` now reads Arabic-Indic and Persian digits, a weekday and evening (`parseBriefExtras`), must-have words, and "for 40" as guests. A weekday sets the brief date with `nextWeekday`.
- The tab bar is hidden; the pinned "Find my spaces" button is the screen's one Aurora button.

**Matches (`/matches`)**
- Thinking steps with real counts from `matchStats` ("Checked 11 example spaces · 8 licensed", "Left out 4 …", "Ranked 3"). About 500 ms a step; a repeat brief or Reduce Motion gives a 400 ms pass; Skip or a tap ends it. Going Back to Matches with the same brief skips it.
- A paged deck (scroll snap, ‹ › buttons, arrow keys, dots capped at 5): it pages, never rejects.
- Each card: the "360°" chip (`TourChip`) under the ring, a 4-segment ring with the met count over "of N" (never a percentage), "Fits n of m", price against the budget, top reason, the AI set-up preview after 2 s on the card in view, Why this space · Shortlist heart · Book (Aurora only on the card in view).
- WhySheet rows come from per-criterion results (`Match.criteria`), plus extras and must-haves.
- Must-have sheet with a live count and a "Show all N matches instead" fallback at zero. Refine chips (cheaper, bigger, only Al Khobar, evening). Shortlist sheet with Open, Remove and Share.
- The card photo is `layoutId="space-photo-<id>"`; opening pushes with `{ state: { morph: true } }` (the Explore carousel does the same).
- The tab bar is hidden here too (part of the Describe funnel), so Book clears the bottom at 390×844.

## Autopilot steps

| Step | What it does | Time |
|---|---|---|
| `describe.sample` | Plays the sample voice request; resolves when the sentence is in | about 3.7 s |
| `describe.submit` | Submits and goes to `/matches` | 2.8 s |
| `matches.next` | Ends thinking if needed, pages to card 2 | 1.6 s |
| `matches.open` | Pages back to card 1 and opens it with the morph | 1.6 s |

The sample sentence ("Product launch for 80 guests in Khobar on Thursday evening, budget 4,000 SAR") ranks the Rakah Warehouse first, so `matches.open` lands on `/space/rakah-warehouse`.

## Entry state `/find` accepts

`navigate('/find', { state: { voice: true } })` starts the sample voice request; `{ event: EventType }` pre-picks the event chip.

## Checked

375×667, 390×844 and 430×932 with `?frame=0`; the laptop frame; dark mode; Reduce Motion (the /demo switch); all four autopilot steps. `npm run build` and `npm test` (130 tests) pass.

## For the parent session

- **No package changes.**
- **360° chip → `TourChip` (TODO(merge)):** both spots use a local placeholder, `src/components/discover/TourChip.tsx` (same contract: `<TourChip space={space} />`, nothing without a tour). After tour360 merges, delete that file and change the two marked imports to `import { TourChip } from '../LookAround'`:
  - `src/components/discover/SpaceCarousel.tsx`: Explore example spaces, top-right of the photo.
  - `src/components/discover/MatchCard.tsx`: match cards, under the ring (top-right, `top-[76px]`).
  The placeholder shows the chip on every space with photos while `TOURS` is empty, otherwise follows `tourForSpace`. It has a 44 px hit area; check the real `TourChip` has one too.
- **Shell, not mine:** with `?frame=0` the compact nav title shows at the same time as the large title (Explore, Describe). It looks like the `LargeTitle` observer's `-100px` rootMargin.
- **Data, not mine:** some spaces (Al Shati Studio Shop, Aqrabiyah Corner Shop, Second Industrial Loft) still show the "Placeholder · empty space" image.
- Some matches files use LF line endings (git warns and converts on checkout).

## Map fixes (5 Dec)

- **Attribution:** our own compact `AttributionControl`, kept folded behind its "i" by `keepAttributionFolded` (MapCanvas). MapLibre opens it by itself when the credit text arrives and after a style swap; only a tap on the "i" opens it now. The controls sit above the pins but stay in the map's isolated layer, so always under the sheet and cards. In dark mode the credit uses card colours with a white "i". The full credit ("Map credits": OpenFreeMap, OpenMapTiles, OpenStreetMap contributors, with links) is the last row of the map's list sheet.
- **Scroll glitch:** the shell's page body pads `--tabbar-space` under the full-height map, so the page could scroll about 91 px behind it. A wheel or swipe over the sheet header (`touch-none`) then moved the whole map up, leaving a gap under the sheet. Now the map cancels that padding with a negative margin, Explore locks the page scroller while the map is open (`overflow-y: hidden`, `overscroll-behavior: none`, scrollTop pinned to 0), and the two clipped boxes undo focus scrolls.
- **Controls follow the sheet:** `--map-ctrl-bottom` follows the sheet's top edge every frame (never above "half"; above it the sheet covers them), or sits above the cards.
- Repro and shots: `scripts/map-glitch-shots.mjs <label>` against `vite preview --port 4318` (PW_CHROMIUM may point at an installed Chromium). Shots in `screenshots/map-fix/`. Neither is committed.

## Space page asks (6 Dec)

Baraa's five asks on Explore and the space page:
- **Logo top left:** `NavBar` shows the Masa7a lockup on the role roots with no Back button (Explore, owner Today `/host`, vendor Today `/vendor`), large title or not. On those screens it replaces the compact centred title. On Today it links to the screen itself.
- **No photo caption:** the "AI preview for …, not a photo" line under the hero is gone. The photo now carries `PreviewBadge` ("✦ Set-up preview, not a photo") above the 360° chip, only while a set-up preview is on screen, so the honesty label stays.
- **"Choose date and time"** on the price card is `btn-primary`. The sticky book bar hides while the price card is in view, so the screen still has only one Aurora button.
- **Event chips** ("✦ Set-up preview for" plus one chip per event) moved under the licence chips in the title block, for spaces with more than one event. A tap picks the event and turns the preview on.
- **Set-up toggle:** `SetUpToggle` in `SpacePage.tsx` is a 44 pt ✦ circle beside Share and Save (only on spaces with a preview).
  - Off: a slowly turning Aurora ring (`src/styles/setup-toggle.css`, transform only) around a still Aurora tint. On: full Aurora fill with a Deep Ink icon.
  - A tap flips it (rotateY, about 0.4 s; the face swaps edge-on) while the photo changes.
  - Reduce Motion: no ring turn and no flip.
  - `aria-label` "Show set-up preview" / "Show empty space", plus `aria-pressed`.
- Shots: `scripts/space-page-shots.mjs <label> [port]` against `vite preview --port 4322`; before and after in `screenshots/space-page-setup/` (not committed). The after-shots are copied to `Research/Full app benchmark (6 Dec)/after/space-page-setup/`.

## CH-B: Chat inbox, tabs and routes (5 Dec)

- **Tabs** (`lib/tabs.ts`):
  - Renter: Explore · Bookings · **Chat** · Account. Owner: Today · Spaces · Requests · **Chat** · Account. Vendor: Today · Orders · Catalogue · **Chat** · Account.
  - Earnings lost its tab: `/owner/earnings` and `/vendor/earnings` still work as screens under Today. CH-G adds the Today card and the Account row.
  - Threads and the assistant hide the tab bar.
- **Routes** (`App.tsx`):
  - `/chat`, `/owner/chat`, `/vendor/chat` → `pages/chat/ChatInbox.tsx`.
  - `…/chat/assistant` → the existing `Assistant` page; `/assistant` redirects to `/chat/assistant`.
  - `…/chat/:threadId` → `pages/chat/ThreadPlaceholder.tsx`. **TODO(merge):** swap it for CH-C's `pages/chat/Thread.tsx` and delete the placeholder.
- **Inbox:** large title, search (name, space, ref), the role's filter chips (Unread shows the count), `AiPinnedRow` (Aurora border, AI tag, Pinned, two nudges that open the assistant), sections from `inboxSections`, `ThreadRow`, and the 👋 empty state.
  - Businesses get a rounded-square avatar; initials skip "Al".
  - It calls `syncBookings` so bookings made during the demo get their threads.
- **Tab dot:** `App.tsx` passes `chatUnread = useUnreadTotal(role) > 0`; the shell hides it while Chat is active.
- Shots: `scripts/chat-inbox-shots.mjs <label> [port]` → `screenshots/chat-inbox/` (not committed).

## Explore v2 (6 Dec)

Briefs: `Research/Explore home (6 Dec)/README.md` §4 (Option A top) and `map-entry/README.md` (Option A live map card plus dock, its 3 edits, and the KFUPM list). Approved by Baraa via the PM.

- **Top:** no large title or tagline (one `sr-only` h1 "Explore"). "What's the event?" (or "Your event" plus "Your matches" with a brief). The AI composer is a pill field with an Aurora border: the AI tag sparkle, "Describe your event…" (or the brief's text), and the mic. No orb, no "Matches you…" caption, no `COMPOSER_PLACEHOLDER` here.
- **Category doors (Baraa):** exactly three chips, 🎉 Events · 🙂 Personal · 🎬 Production (`CATEGORY_EMOJI` in `lib/emoji.ts`), on one line at 375 and 390. They are doors by who the renter is and what they want, **not** the occasion worlds: `config/exploreCategories.ts` gives each door its own ordered list of event types, and overlaps are allowed (workshops under Events and Production; birthdays and celebrations under Personal and Events). It is a **pilot version**, to revise after user tests. A space shows behind a door when it suits any event on its list (`spaceInCategory`). A chip filters the list and the map card in place (`ExploreFilters.category`, kept in the journey); a second row shows the door's items that some space suits (`subChipsFor`), and a sub-chip sets `filters.event`. Tap the chip again to clear. In the full map's "Event type" sheet, picking an event clears the door.
- **Events label:** the `business` world of `config/occasions.ts` is only relabelled **Events** (`WORLDS`, `EVENT_GROUPS`: Find, Filters, owner listing, Plan sheet); ids and structure unchanged.
- **Map card and dock:** `components/discover/map/MapPreviewCard.tsx` and `lib/mapPreview.ts` (tested). A pre-rendered snapshot (`public/map/preview-{light,dark}.webp`, precached) with live DOM pins: up to 4 price pills that never overlap, dots for the rest, grey dots for "Soon", edge hints ("↑ 2 more"), "● N free today", "11 spaces · Dammam · Khobar · Dhahran" and "Open map ›". No MapLibre, no tiles and no landmark on Explore. After the card scrolls away, a 56 px dock sits 8 px above the tab bar (hidden over the owner card); it replaces the floating Map pill and the header's Map link. The map chunk is prefetched on idle.
- **First screen:** to put the first space's name and price above the tab bar at 390×844 (price bottom y 781), the space card photo is 3:2 and its text is name · price · place-and-size (3 lines, price second).
- **KFUPM removed from the full map (K1–K4):** no distance unless the renter shares a location inside the area; no fallback dot; banners read "Location is off · showing all spaces" and "You're outside the Eastern Province · showing all spaces", and the map fits all spaces. `driveMinutes` needs an origin (no default). `driveMinFromKfupm` in `data/spaces.ts` is now unused (data track).