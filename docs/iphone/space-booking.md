# Space-booking track: notes

Branch `iphone/space-booking`, cut from `iphone/shell` at dc2cb55. Dev server: `npm run dev -- --port 5182 --strictPort` (launch entry `space-booking`).
Only files that `OWNERSHIP.md` gives to space-booking were edited.

## What is built

### Space page (`/space/:id`)

- **Hero:** the hero is the morph target (`layoutId="space-photo-<id>"`). It holds:
  - a scroll-snap carousel with pill dots (at most 5) and a "1 / 4" counter
  - a glass 360° chip that goes to `/space/:id/tour`
  - an Example badge at the top centre
  - floating glass Back, Share and Shortlist buttons (the page hides the shell nav bar because Deep Mint text is unreadable on photos)
- **Section bar:** "Set up · Details · Rules · Reviews" slides in once the hero leaves the screen. It has a scroll spy and a sliding underline.
- **Trust and needs:**
  - the trust row (rating, review count, capacity) with an Example note
  - licence chips
  - the Saudi-needs chips
  - the inline price block
  - "Why it fits", with the AI tag and a WhySheet
- **Hero photos with the set-up inside (4 Dec redesign, option B)** (`components/HeroCompare.tsx`). The old separate "See it set up" gallery and the 360° card further down are gone, so nothing repeats:
  - with Set-up on, each photo that has an AI set-up preview for the chosen event shows empty on the left and the set-up on the right of a white handle
  - only the 44 pt handle strip moves the divider, so swiping the photos still works; the split stays the same across photos
  - "Set up for" event chips under the hero (only for spaces with more than one event); picking an event jumps to a photo that has it
  - the "✦ Set-up" chip on the photo is a toggle: off by default (plain empty photo), on fades the drag line in (the knob grows in from the right edge; turning it off fades it out) and glides the knob from the right edge to the middle in one smooth ease-in-out move, about 1 s (a real drag stops it; none under Reduce Motion); picking an event chip also turns it on
  - no caption under the photo (removed 4 Dec so nothing below it changes when Set-up is toggled); no "Empty" or "✦ preview" labels on the hero photo either (removed 4 Dec; the "✦ Set-up" toggle says what is shown, and previews elsewhere keep their mark)
  - a screen-reader range input on every compare photo
- **Share of the set-up image:** `preview/sharePreview.ts` (watermark burned in by a canvas) is kept but has no button on the space page since 4 Dec; the top-right share button shares the listing.
- **360° tour entry:** the glass 360° chip at the bottom-left of the hero. The page calls `useSpaceTourDemo(space)` from `components/LookAround` to register `space.tour`.
- **Anchor:** the hero wrapper has `id="setup-preview"`, for the tour's "Set-up idea" hotspot. The section bar's first tab is now "Photos" and scrolls back to it.
- **Sticky booking bar:** the price, the refund line and **Reserve**. It hides while the inline price block is on screen.

### Booking

- **Plan sheet** (`booking/PlanSheet.tsx`):
  - a 14-day date strip plus "More dates"
  - free start-time chips; a long-press or "Other time" opens an inline wheel picker
  - length by the hour or by the day, and guests
  - Personal/Professional, with the automatic switch explained
  - public and ticketed switches with the GEA guidance and the permit disclaimer
  - add-ons
  - a live NumberFlow total
  - It fills `draft.startTime`; the hard-coded 14:00 is gone, and `QrAccessPass.tsx` and `PriceSummary.tsx` are deleted (nothing used them any more).
- **Review & sign** (`/book/:id`):
  - rows for booking, price, Nafath + PDPL, house rules, waiver, payment and cancellation; each turns mint-green when done
  - the pinned button reads "n rows left" and jumps to the first open row
  - row state survives a refresh (sessionStorage, keys `sr-book-<id>-*`)
- **Masa7a Pay (demo)** sheet:
  - demo OTP **4821** (wrong code → shake and a "Use 4821" fix)
  - press-and-hold confirm: 1.2 s ring, then processing, then a drawn check
  - no Apple Pay wording or mark anywhere
- **Success:** a soft Aurora wash with a drawn check and "Booking confirmed" plus the ref; the pass then springs up. No confetti.

### Pass and bookings

- **`/bookings/:ref`:** the Demo access pass (`pass/PassCard.tsx`) has:
  - an Aurora band and "Demo access pass" always visible
  - a real lean-qr QR whose text ends `NOT VALID FOR ENTRY`
  - a 15 s live-code ring that cross-fades the QR
  - a sheen and a touch-drag tilt (both off under Reduce Motion)
  - DEMO micro-text
  - an ⓘ flip to the back: address countdown, rules, cancellation, deposit, host, PDPL, how entry works
  - tapping the QR opens **scan mode**: true white, 80% width, Wake Lock, the brightness hint, Close / Esc / swipe down
- **Pass actions:**
  - Add to calendar: an `ics` file through the share sheet; it downloads where there is no share sheet
  - Directions sheet: the exact address appears 24 h before
  - Message host: goes to `/assistant`
  - Receipt sheet and Share
  - "Saved in Bookings"
  - "After your event": check-out photos and review
  - No Apple Wallet badge.
- **`/bookings`:** the passes are stacked; the newest sits fully visible at the bottom and the older ones peek out as Aurora bands. The seeded example booking MS7-2048 is always there.
- **`/confirmation`:** redirects to `/bookings/<latest ref>`.

### Autopilot steps

| Step | Where | What it does |
|---|---|---|
| `space.preview` | Space page | Scrolls to the hero, goes to the first photo with a set-up, and the handle sweeps |
| `book.start` | Space page | Opens the plan, picks the first free date from today + 4 and 16:00, sets 40 guests, Continue → `/book/:id` |
| `book.next` | Review & sign | Nafath consent and number match; CR lookup (Professional) or the private-gathering switch (Personal); ticks the rules and the waiver |
| `book.pay` | Review & sign | Opens Pay, types 4821, press-and-hold → `/bookings/<ref>` with the success header |
| `pass.show` | Pass (flip and flip back) · Bookings (opens the newest pass) | |

## Edge states and how to show them

| State | Trigger |
|---|---|
| Slot just taken | Choose **19:30** and press Continue: "19:30 was booked a moment ago" and 3 nearby free times |
| Too soon for a permit | Turn on Public or Ticketed: dates before the GEA earliest date are blocked, with "Move to {date}" |
| Too soon (private) | Dates inside 24 h are disabled |
| Nafath timeout | In the number-match screen, "Demo: let it expire", then "Try again" |
| Wrong OTP | Type anything but 4821: the boxes shake and "Use 4821" appears |
| Over capacity / switch to Professional | Guests above the space capacity, or above 150 on Personal |
| Offline | Everything is local; the share and calendar fallbacks show a banner |
| Reduce Motion | The sweep, tilt, sheen, flip (it becomes a cross-fade) and the springs are off; the OTP shake becomes an opacity blink |

## Checked

- `npm run build` and `npm test` (116 tests) pass.
- Looked at with `?frame=0` at 375×667, 390×844 and 430×932, in the laptop frame, in dark mode and with Reduce Motion.
- Ran the full autopilot chain from `space.preview` to `pass.show`.
- No console errors.

## For the parent session

1. **`apple-pay` legacy id.** `lib/journey.test.ts` (shell-owned) still uses `paymentMethod: 'apple-pay'`. I kept `'apple-pay'` as a hidden legacy id in `checkout.ts`, so that test and saved drafts still load, but it is never offered or shown. When convenient, change that test to `'mada'` and drop the id.
2. **Move constants to `config/business.ts`.** The opening hours (`OPEN_FROM` 08:00, `LATEST_END` 23:00), `SLOT_STEP_MINUTES` and the demo `JUST_TAKEN_SLOT` (19:30) live in `lib/checkout.ts` because `business.ts` is not mine.
3. **Device tilt is not done.** The pass sheen and tilt follow touch-drag only. DeviceOrientation would need an iOS permission prompt, so I left it out.
4. **README "Real vs mocked" needs these rows:**
   - Masa7a Pay (demo) with OTP 4821
   - the demo QR: scannable, not valid for entry
   - the `.ics` calendar file
   - Wake Lock in scan mode
5. **AI previews.** No new images were made; the existing 15 are used.
   - Spaces without previews fall back to a placeholder.
   - If more are wanted, in order of demo value:
     1. `rakah-warehouse` angle 4 (product launch)
     2. `beach-villa` angles for the other event types
     3. any of the 7 spaces with no photos yet (e.g. `khobar-quiet-cafe` quiet-hour set-up, `dhahran-rooftop-studio` birthday)

## 4 Dec: 5-hour minimum

- Every space has a 5-hour minimum that includes the renter's set-up time (`MIN_RENTAL_HOURS` in `config/business.ts`; details to be agreed later). The price card says "Minimum 5 hours, including your set-up time".
- The example booking is now 17:00 to 22:00, and the owner sample bookings were moved to 5 and 6 hours.
- Removed: the REGA ad licence placeholder line.

## 4 Dec: folds, reviewer pictures and owners

- **Folds.** Each house rule, "Likely permit steps" and "Cancellation" open and close (`components/Fold.tsx`, with `aria-expanded` and no animation under Reduce Motion), so the Rules section is short.
- **Reviews.** Each review shows a profile picture: an illustration drawn in code (`components/Avatar.tsx`), men in a ghutra or red shemagh with an agal, women in a hijab. No photos and no AI. The look comes from the name, so a person always looks the same. One of the three reviews per space has initials only. Reviewers stay marked Example.
- **Owner card.** Under the price card: "Hosted by" with the owner's picture, made-up name, "Owner since" and the number of spaces. It opens `/owners/:id` (`pages/renter/OwnerProfile.tsx`): picture, name, stats (spaces, example rating, years hosting), a line from the owner, reply time, and every space they list.
- **Owner data.** One JSON per space in `scripts/space-owners/` (written by each place session); `node scripts/build-owners.mjs` writes `src/data/owners.generated.ts`. There are 10 owners for 11 spaces: Turki Al-Dossary owns the industrial loft and the Rakah warehouse, to show an owner with two spaces. All are made up and marked Example.
