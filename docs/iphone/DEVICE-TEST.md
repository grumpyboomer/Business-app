# Real-iPhone test: the day before the expo

**When:** Tue 8 Dec 2026, the day before the BUS 200 Expo (Wed 9 Dec).
**Phone:** Baraa's **iPhone 12** (390 × 844 pt, notch, no Dynamic Island), iOS up to date, charged, **Low Power Mode off**.
**Why:** nothing in the iPhone build has been tested on a real iPhone yet. Chromium checks (`npm run rehearse`) cover layout, the journeys and offline mode, but not what only iOS does: standalone launch, its gestures, haptics, the gyroscope, Wake Lock and real GPU cost of the glass. Source: `iphone-research/agents/F-ios-web-patterns.md` §D and §E.

Tick each row. If one fails, use the fallback in the last column and tell the parent session.

## 0. Before you start (5 min)

1. The latest build is deployed to the Cloudflare Pages URL (the parent session deploys only with Baraa's OK).
2. On the iPhone, open the URL **in Safari while online**. Wait about 30 s on the home screen of the app.
3. Share → **Add to Home Screen** → Add. Name it "Masa7a".
4. Open the **installed app** from the Home Screen once, **still online**. Go to `Demo settings` (the sliders icon in the header) and wait until **Offline** shows **Ready** ("… files saved on this phone"). The Home Screen app has its own cache: a Safari-tab visit does not fill it.
5. In Demo settings: Theme **Light**, Reduce motion **off**, then **Reset demo**.

## 1. The nine must-test items

| # | Test | How | Pass when | If it fails |
|---|---|---|---|---|
| 1 | **Standalone launch** | Close the app fully (swipe it away in the app switcher), then tap the Home Screen icon. | Opens full screen, no Safari bars. Status bar (time, battery) sits over the app with readable text. Nothing hides under the notch; the tab bar clears the home indicator. No white flash between the splash and the app. | Note the screen. If content sits under the notch, the shell's `--safe-top` needs a fix (parent session). Fallback: present in a Safari tab. |
| 2 | **Edge swipe back** | Explore → open a space. Put a thumb on the **left edge** and swipe right slowly, then let go halfway; repeat with a quick flick. | The screen follows the finger; a slow half swipe springs back, a flick goes back. No system gesture fights it (no double back, no blank page). The Back chevron always works too. | Use the Back chevron in the demo. Report whether iOS fired its own gesture. |
| 3 | **Airplane-mode cold start** | Turn on **Airplane Mode** (Wi-Fi off too). Swipe the app away, then open it from the Home Screen. Walk, as Renter: Explore → Describe → Matches → space page → **360° tour** → Book → Bookings → pass → Assistant → Account → Switch to the Host / Owner demo; then Today → Spaces → Requests → Earnings → Demo settings. | Every screen opens; every photo, AI preview and **360° panorama** loads; fonts look right (Lexend headings, DM Sans body); Demo settings still says Offline **Ready**. | Reconnect, open the installed app online for a minute, retry. If a panorama is missing, report its room (it may be over the precache size limit). Fallback: the laptop with `npm run preview`. |
| 4 | **Haptics** | Tap a tab, snap a sheet to a detent, commit a match swipe, drag the owner price, confirm the demo payment, add the pass. Once in Safari and once in the installed app. | A light tick on each, and the matching visual cue (press scale, tick, bounce) every time. The **autopilot never buzzes** (that is expected: iOS needs a real tap). | Expected risk: the switch trick was patched in iOS 26.5. If nothing buzzes, say so in the pitch; the visual cues carry it. |
| 5 | **Glass performance** | Scroll Explore and a long space page fast; open and close the tab-bar screens; run the **Full** autopilot once. | Scrolling stays smooth under the glass nav bar and tab bar; no stutter when a sheet or banner slides over glass; the phone does not get hot. | Turn on **Reduce motion** in Demo settings for the expo (fades instead of slides). Report the screen that stutters. |
| 6 | **Sheet plus keyboard** | Book → Review & sign → the **Masa7a Pay (demo)** sheet → tap the OTP field. Also: Assistant → tap the message field and type. | The keyboard pushes the sheet up and the OTP field stays visible; Done/Return closes it; the sheet does not jump or leave a gap. In the Assistant, the message field stays above the keyboard and the newest message stays in view. | Use the demo OTP button instead of typing. In the Assistant, use the quick-reply chips. |
| 7 | **Gyroscope in the Home Screen app** | Space page → 360° tour → **Move phone to look**. Allow motion access when iOS asks. Turn around slowly. | iOS asks for permission once; the view follows the phone; dragging still works; the "AI-made 360° view" label stays visible. | Use drag only. If the permission prompt never appears in the installed app, try once in Safari and report. |
| 8 | **QR scan** | Bookings → your pass. Scan its QR with **another phone's camera**. | It scans first time and shows the demo text that says it is **not valid for entry**. Tapping the QR ripples; flipping the pass shows its details. | Turn the brightness up. If it never scans, report it (space-booking track). |
| 9 | **Wake Lock** | Demo settings → **Keep the screen on** → on. Put the phone down for longer than its Auto-Lock time (Settings → Display & Brightness). | The screen stays on. After switching to another app and back, it still stays on. | Set Auto-Lock to **Never** for the expo day instead (and back afterwards). |

## 2. Also check (2 min each)

| Test | Pass when |
|---|---|
| **Shared-photo morph** | Matches → tap a match: its photo grows into the space page hero. From the Assistant, tap a space card: same morph. Back does not glitch (no flash, no double photo). |
| **Autopilot** | Demo settings → **Full** → Start autopilot. The "Autopilot" pill shows the step and "n of 12"; banners "Booking confirmed" and "Owner accepted your request" drop from under the notch, each labelled **Demo notification**. Tap anywhere: it stops and says "Stopped · over to you". |
| **Reduce motion** | iPhone Settings → Accessibility → Motion → Reduce Motion **on**, then open the app: slides become short fades, the AI orb does not pulse, no confetti on Go live. Turn it back off. The in-app switch in Demo settings does the same. |
| **Dark mode** | Demo settings → Theme → Dark (or the moon icon on Explore): dark theme everywhere, mint text only on dark, no unreadable text. Switch back to Light for the expo. |
| **Safari bottom edge** (4 Dec fix) | In a **Safari tab** (not the Home Screen app), scroll Explore up and down so Safari's bottom bar shrinks and grows. No white strip between the app's tab bar and Safari's bar; the tab bar sits just above Safari's bar. |
| **Photo swipe** (4 Dec fix) | On Explore, put a thumb on a card's photo and swipe **up**: the page scrolls, the photo does not move. Swipe sideways: the photos change. |
| **Log in and menus** | A fresh visit opens on Log in. Log in and Create account only show "not open yet". Try a demo account → Renter shows Explore · Bookings · Assistant · Account; Host / Owner shows Today · Spaces · Requests · Earnings · Account. Account → Sign out returns to Log in. |
| **Back** | Explore → space → owner → Back → Back lands on Explore. Switch tabs, come back, Back still goes to the right screen and never leaves the app. |
| **Theme switch** | Tap the sun/moon: a circle grows from the button into the new theme; with Reduce Motion it switches at once. |
| **Rotate** | Turn the phone sideways: "Turn your phone back to portrait" (the 360° tour may stay usable). |
| **Honesty labels** | AI tag on matches, previews, owner price and the Assistant; "AI preview" watermark on every set-up preview; "Demo payment", "Demo access pass", "Demo notification", "Sample voice request". |

## 3. Expo morning (Wed 9 Dec)

1. Charge to 100 %. Low Power Mode **off** (it slows animations). Do Not Disturb **on**.
2. Open the installed app **online** once (picks up the latest build), check Demo settings → Offline **Ready**.
3. Demo settings: **Keep the screen on** on, Theme Light, **Reset demo**.
4. If the booth Wi-Fi is bad, turn on Airplane Mode: the app runs fully offline.
5. Between visitors: Demo settings → **Reset demo**.

## Results

| # | Pass / fail | Notes |
|---|---|---|
| 1 Standalone launch | | |
| 2 Edge swipe back | | |
| 3 Airplane-mode cold start | | |
| 4 Haptics | | |
| 5 Glass performance | | |
| 6 Sheet plus keyboard | | |
| 7 Gyroscope (Home Screen app) | | |
| 8 QR scan | | |
| 9 Wake Lock | | |
