# Masa7a — 30–60s Trailer Storyboards & Proof-of-Concept Frames

Grounded in Masa7a's **Fresh Signal** brand (`src/styles/tokens.css`), the motion language in `docs/handoff/masa7a/06_Motion/Masa7a Loading Screen.html`, the web prototype, and the iPhone showcase (`iphone/integration` branch: `ExploreMapView`, `MatchDeck`, 3D `Dollhouse`, `DemandCurve`, `VendorToday`, `Masa7a Pay`, and `PassCard`).

---

## 1. Industry Principles Applied

1. **0–3s Visual Hook:** Open on an unmistakable spatial contrast (an empty, sunlit warehouse or shuttered shopfront) before any logo or explanation.
2. **Tension → Transformation Arc:** Establish real-world friction in under 5 seconds (idle properties, quiet afternoon café hours, permit uncertainty) and resolve it visually into a lit, licensed, booked event.
3. **120-BPM Beat-Synced Pacing:** Cut on every 2-beat (1.0s) or 4-beat (2.0s) downbeat. UI taps, door swings, and light wipes lock to percussive clicks so the trailer works even on mute at an Expo booth.
4. **UI-in-the-World / Portal Transitions:** Project Masa7a's Cloud (`#F5F7FC`) and Deep Ink (`#0B1240`) cards into physical architecture, using **"The Opening"** doorway motif as a match-cut portal.
5. **3-Second Rule per Shot:** No shot lingers past 3 seconds. Every cut advances either a number-first value prop (`SAR/hr`, guest count, lead time) or a spatial transformation.
6. **Single Clear CTA:** End on one clean lockup (`masa7a` · `Idle space, revived.` · `Dammam · Al Khobar · Dhahran`) with zero competing links or exclamation marks.

---

## 2. Storyboard Candidates

### Candidate A: "The Opening" Architectural Portal (45s) — Recommended
- **Best For:** Pitch deck opener and Expo hero screen (works with or without audio).
- **Visual Hook (0–3s):** Fast dolly into an empty Dammam warehouse where a Mint Signal (`#03F2AA → #1A8DF9`) doorway outline traces onto the concrete wall and opens into a live event.

| Timecode | Visual & Camera / Motion | On-Screen Copy / UI | Audio / SFX |
|---|---|---|---|
| **00:00–00:03** | Fast dolly toward an empty concrete warehouse in Dammam; Mint Signal portal lines draw "The Opening" on the wall. | `14,000+ idle hours · Dammam` | Room tone + crisp laser-line synth + sub-bass thump |
| **00:03–00:08** | Camera flies *through* the doorway; match-cuts into an empty Khobar café at 2 PM and a shuttered retail unit. | `Idle space, revived.` / `Shops · Warehouses · Rooftops · Cafés` | 120-BPM minimal percussive pulse starts |
| **00:08–00:14** | iPhone `ExploreMapView` price pins + `MatchDeck` swipe feed into floating Cloud `Matches` cards with Lime Pulse `AI` tag. | `80 guests · Al Khobar` · `AI` · `Municipal licence ✓ · Civil Defense ✓` | Mechanical key clicks + harmonic match chime |
| **00:14–00:22** | Cut from 3D `Dollhouse` + `AI preview` toggle into a diagonal Mint Signal wipe across bare concrete, revealing a lit workshop. | `AI preview` badge · `1,200 SAR / 4 hrs` · `Add-ons: AV · Lighting` | Whoosh sweep + rising synth arpeggio |
| **00:22–00:29** | 1.5s match-cuts: Personal rooftop birthday in Dhahran, then Professional brand pop-up showing GEA permit timeline. | `Personal: 24h notice` / `Professional: Permit guidance (30+ days)` | Snappy percussion + warm crowd murmur |
| **00:29–00:36** | Owner `HostHome` / `DemandCurve` slider (`350 SAR / hr`) + `VendorToday` add-on coordination. | `0 SAR to list · 12% commission` · `AI` Price Suggestion | Modern chime + bass drop |
| **00:36–00:41** | `Masa7a Pay` press-and-hold → rotating QR `PassCard` + iOS banner → lights turn on across all 3 cities. | `Licensed spaces · Clear terms · No overnight stays` | Full 120-BPM climax beat |
| **00:41–00:45** | Pull back through "The Opening" doorway onto a clean Cloud (`#F5F7FC`) end-card. | `masa7a` · `Idle space, revived.` · `Dammam · Al Khobar · Dhahran` | Resolving chord + soft door-latch click |

---

### Candidate B: "Dead Hours to Live Moments" Split-Time-Lapse (40s)
- **Best For:** Continuous Expo booth loop and Space Owner acquisition.
- **Visual Hook (0–3s):** Top-down shot of an empty Khobar café at 1:00 PM; a vertical Mint Signal wipe splits the frame—left side empty, right side a 30-person design workshop.
- **Beats:**
  - `00:00–00:04`: Overhead café split-wipe (`2:00 PM – 6:00 PM · Quiet hours, booked.`).
  - `00:04–00:12`: Horizontal pan across warehouse, shop, and rooftop bisected by live "Before / After" sliders (`350 SAR / hr · 60 guests`).
  - `00:12–00:20`: Glass UI overlay showing `AI` Match `94%`, `Municipal licence ✓`, and `AI preview`.
  - `00:20–00:28`: Personal Eid family gathering (separate zones, parking) → Professional conference with AV add-ons (`GEA permit guidance`).
  - `00:28–00:35`: Owner dashboard overlay turning idle calendar blocks Mint Signal (`Free to list · Split payouts`).
  - `00:35–00:40`: Lights dim to Deep Ink (`#0B1240`); "The Opening" doorway glows Mint Signal with white `masa7a` lockup.

---

### Candidate C: "From Brief to Booked in 30 Seconds" Kinetic UI (35s)
- **Best For:** Social media (LinkedIn / Instagram / X) and quick investor teasers.
- **Visual Hook (0–3s):** Macro close-up on a phone in Deep Ink; thumb taps `Describe your event` and the UI card expands into full-bleed architectural photography.
- **Beats:**
  - `00:00–00:03`: Electric Violet tap → UI explodes to 16:9 (`1 brief. 3 cities. Booked by the hour.`).
  - `00:03–00:10`: Kinetic brief pills (`Workshop · 45 guests · Dhahran`) → `AI` Match snaps onto 3 licensed cards.
  - `00:10–00:17`: `AI preview` toggle morphs a bare shop interior into a styled workshop (with visible `AI preview` watermark).
  - `00:17–00:24`: `Private` selected (`No permit needed`) + `AV & Cleaning` add-ons + VAT breakdown (`1,480 SAR total`).
  - `00:24–00:30`: OTP 4-digit auto-fill → `Agreement signed` → cut to real guests walking through a sunlit venue door.
  - `00:30–00:35`: Cloud end-card with "The Opening" icon animating open.

---

### Candidate D: "Pocket to Venue" (iPhone App Hero · 35s)
- **Best For:** App Store / TestFlight showcase, social reels, and hands-on Expo phone demos.
- **Visual Hook (0–3s):** Close-up of a hand holding the iPhone inside an empty Al Khobar space; camera pushes into the screen as `Explore` map pins (`350 SAR`, `1,200 SAR`) light up in Mint Signal.

| Timecode | Visual & Motion | On-Screen UI / Copy | Audio / SFX |
|---|---|---|---|
| **00:00–00:05** | Hand-held iPhone in a sunlit Al Khobar room; thumb taps `Explore` and `MatchDeck` cards swipe past. | `Dammam · Al Khobar · Dhahran` / `Explore` price pins | Tactile iOS haptic ticks + 125-BPM pulse |
| **00:05–00:13** | Screen zooms into the 3D `Dollhouse` floorplan; finger orbits the model and toggles `AI preview`. | `350 SAR / hr` · `AI` tag · `AI preview` watermark | Soft 3D whoosh + synth shimmer |
| **00:13–00:21** | Quick 3-role flash on the phone: `HostHome` (`DemandCurve` slider) → `VendorToday` (AV & lighting add-ons). | `0 SAR to list · Add-ons coordinated` | Crisp UI pops synced to beat |
| **00:21–00:29** | `Masa7a Pay (demo)` press-and-hold ring fills → iOS banner drops (`Booking confirmed`) → Wallet `PassCard` QR glows on Deep Ink stage. | `Municipal licence ✓ · No overnight stays` | Rising hold tone → clean confirmation chime |
| **00:29–00:35** | Phone tilts back into "The Opening" doorway glow on Cloud (`#F5F7FC`). | `masa7a` · `Idle space, revived.` | Resolving chord |

---

### Candidate E: "Three Sides, One Opening" (Website + Phone Ecosystem · 45s)
- **Best For:** Pitch deck product demo and investor walkthroughs showing how the web platform and mobile app work together.
- **Visual Hook (0–3s):** Studio shot of the laptop (`masa7a` web app) and iPhone side by side; a Mint Signal light arc connects a renter search on the phone to the 3D `Dollhouse` + `AI` preview on the laptop.

| Timecode | Visual & Motion | On-Screen UI / Copy | Audio / SFX |
|---|---|---|---|
| **00:00–00:06** | Phone + laptop studio shot; tapping a map pin on the iPhone launches the 3D `Dollhouse` on the laptop. | `Search on mobile · Plan on web` · `AI` | Clean sync chime + light arc sweep |
| **00:06–00:16** | Laptop screen focus: Professional track `DescribeEvent` → `Matches` (`Municipal licence ✓`, `Civil Defense ✓`) → GEA `Permit guidance` timeline. | `Personal: 24h notice` / `Professional: Permit guidance` | Keystrokes + beat-synced transitions |
| **00:16–00:26** | Split-screen: Laptop shows Owner `PriceSuggestion` interactive demand curve (`420 SAR`); iPhone beside it updates `HostHome` (`350 SAR / hr`) in real time. | `AI` Price Suggestion · `12% commission` | Harmonic pulse |
| **00:26–00:36** | Rapid 2s cuts across `VendorCatalogue` on iPhone, `Book` VAT/deposit summary on web, and `PassCard` QR on iPhone. | `Licensed spaces · Clear terms · No overnight stays` | 120-BPM climax |
| **00:36–00:45** | Both devices dim into the Cloud end-card with "The Opening" portal. | `masa7a` · `Idle space, revived.` · `Dammam · Al Khobar · Dhahran` | Soft resolving chord |

---

## 3. Proof-of-Concept Frames (16:9)

### Frame 1 — The Visual Hook (`00:02`, Candidate A)
![The Opening portal in an idle Dammam warehouse](./frames/01_portal_hook.jpg)

### Frame 2 — The AI Transformation (`00:18`, Candidate A)
![Diagonal Mint Signal AI preview wipe](./frames/02_ai_wipe.jpg)

### Frame 3 — The Brand End-Card (`00:42`, Candidate A)
![Cloud brand end-card with The Opening portal](./frames/03_brand_endcard.jpg)

### Frame 4 — Phone + Web Sync (`00:03`, Candidate E)
![iPhone map pins synced to laptop 3D Dollhouse](./frames/04_phone_web_sync.jpg)

### Frame 5 — iPhone 3D Dollhouse + AI Preview (`00:08`, Candidate D)
![Hand-held iPhone displaying 3D Dollhouse and AI preview](./frames/05_app_dollhouse.jpg)

### Frame 6 — iPhone Checkout & Wallet PassCard (`00:26`, Candidate D)
![Floating iPhone with Wallet PassCard QR on Deep Ink stage](./frames/06_app_checkout_pass.jpg)

### Frame 7 — Desktop Website + Mobile HostHome (`00:20`, Candidate E)
![Desktop web matching and price curve beside HostHome on iPhone](./frames/07_web_phone_dashboard.jpg)

---

## 4. Software Production Asset Map (For Motion / Remotion / FFmpeg / Blender)

All visual assets needed to assemble the trailer in software (After Effects, Premiere Pro, DaVinci Resolve, Blender, or programmatically via Remotion + Playwright + FFmpeg) already live in the repository:

### Ready-to-Use Media in Repo
- **Intro / Outro Motion Clips:**
  - `docs/handoff/masa7a/06_Motion/Masa7a Loading Screen 16x9.mp4`
  - `docs/handoff/masa7a/06_Motion/Masa7a Splash Animation.mp4`
  - `docs/handoff/masa7a/06_Motion/Masa7a Loading Screen.html` (breathing `#953EFD` + `#1A8DF9` orbs & `#C4FB8D` Lime Pulse ring)
- **Vector Logos & Icons (`public/logos/`):**
  - `masa7a-lockup-horizontal.svg` (light backgrounds)
  - `masa7a-lockup-horizontal-white.svg` (dark backgrounds)
  - `masa7a-app-icon.svg` and `masa7a-app-icon-mint.svg` ("The Opening" doorway portal mask)
- **3D Dollhouse Models (`public/models/*.glb`):** 14 `.glb` models (e.g., `dammam-industrial-loft-dollhouse.glb`, `aqrabiyah-shopfront-dollhouse.glb`, `khobar-quiet-cafe-dollhouse.glb`, `corniche-rooftop-dollhouse.glb`) ready for Blender/Three.js/After Effects camera orbits.
- **Space Photos & AI Setup Previews:** `public/spaces/` (raw/before) and `public/previews/` (styled setup previews for keyframed diagonal Mint Signal wipe transitions).
- **360° Panoramas:** `public/tours/` (equirectangular panoramas for VR/sphere pans or Pannellum captures).
- **Fonts & Brand Tokens:** `Lexend` (600/700) + `Inter` (400–600) and Fresh Signal tokens in `src/styles/tokens.css` (`#03F2AA → #1A8DF9`, `#953EFD → #3E1DFE`, `#C4FB8D → #1FE091`, `#F5F7FC`, `#0B1240`).

### Live App Capture Routes (Playwright / Screen Recording)
- **iPhone App (`iphone/integration`):** Run `npm run dev` and record `/#/demo` (built-in 12-step Demo Autopilot covering `Explore` map pins, `MatchDeck`, 3D `Dollhouse`, `Masa7a Pay`, `PassCard` QR, `HostHome`, and `DemandCurve`) at `390×844` @ 60fps.
- **Desktop Website (`space-revival-prototype`):** Run `npm run preview` (or `npm run demo`) at `1920×1080` to capture `DescribeEvent`, `Matches`, `SpacePage`, `PriceSuggestion`, and `Book`.

### Non-Negotiable Copy & Visual Rules
- Never use exclamation marks (`!`).
- Always show the visible `AI preview` watermark on AI setup previews and the Lime Pulse `AI` pill on AI features.
- Use `"Permit guidance"` (never `"permit guaranteed"` or `"handled for you"`).
- Keep `"Municipal licence ✓"`, `"Civil Defense ✓"`, and `"No overnight stays"` visible where applicable.
- Wordmark is always lowercase `masa7a`; running text is `Masa7a`.
