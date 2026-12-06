# Design decisions

The user's design decisions for the Masa7a prototype (formerly Space Revival). **Only the user decides what goes in here.**
Claude adds an entry only after the user picks something (usually after `/design-options`), and follows every entry on every screen.

## Fixed by the brand (not open)

The Masa7a brand v2 "Aurora" (3 Dec 2026), as set in `CLAUDE.md` → "Brand", the brand kit tokens and `All Project/02 Brand/Identity tracker.md`. It replaces Fresh Signal v1.1 (`docs/handoff/masa7a/02_Brand/`). Layout, spacing, components, hierarchy, flow and motion are open and decided below.

**Rebrand, 2026-11-30 (the user's request: "Rebrand to Masa7a").** The brand now overrides the style words in the entries below: wherever they say coral, read the Electric Violet gradient (main button) or solid violet (small accents, underlines, progress); Poppins is now Lexend; Sand is Cloud. Headlines that said "all caps" are now sentence case, because the brandbook allows all caps only for labels. Layout, flow and components are unchanged.

## Decisions

### 2026-12-03 · iPhone showcase tracks (Baraa approved building from the benchmark brief; no lab options)

Built in five parallel tracks on top of the shell. Each track's notes are in `docs/iphone/<track>.md`, and the evidence is the research DECISION-BRIEF and the benchmark reports.
- **Discover:** a native Explore tab with photo carousels (pill dots, at most 5) and an offline SVG map with a list sheet. Describe is a composer with live chips and dashed ghost chips, not a full chat. Matches shows thinking steps with real counts, then a paged deck: swiping goes to the next match and never rejects one. Each card has a 4-segment fit ring with "Fits n of m" instead of a bare percentage, which no benchmark shows and which looks falsely precise.
- **Space and booking:** the before/after compare slider sits on top of the Empty/Set up control, with hold-to-see-Empty and a "What's real" sheet. Booking is 2 screens plus sheets (after Airbnb, OpenTable and Uber). Masa7a Pay (demo) uses press-and-hold to confirm. Payment success stays calm with no confetti (Robinhood dropped it from money moments). The pass is Deep Ink with an Aurora band and has no Apple Wallet badge.
- **360° tour:** Look · Plan · Tour · 3D with text labels, because Matterport's icon-only bar is its weak point on touch. A floor plan with "you are here" and a view cone (Zillow), and a procedural 3D dollhouse in place of a Blender scene, since the expo is 9 Dec.
- **Owner:** the AI price is scrubbed on a demand curve with a digit roll (Robinhood). Confetti appears only on "Go live", the one celebration in the app.
- **Assistant and demo:** chat bubbles in Aurora, not iMessage blue: the visitor's are Aurora with Deep Ink text and the assistant's are white cards. The Autopilot pill is glass, and any real tap stops it.

### 2026-12-03 · iPhone showcase shell (Baraa, DECISION-BRIEF §9: "build straight from this brief")
- **Picked:** the brief's native app shell, built directly with no lab options (Baraa's decision 4).
- **Shell:** fixed full-screen app; only each screen scrolls. Each screen has a sticky glass nav bar (Deep Mint "‹ Back" chevron, centred 17 px title, the "Examples" pill at the right); Explore's root bar shows the logo, the theme toggle and a demo-settings icon. Large Lexend titles (34 px) on tab roots that use them; the compact title fades in on scroll.
- **Tab bar:** a floating glass capsule (iOS 26 style) with Explore · Bookings · Assistant · Host, icon over an 11 px label, the active tab in Deep Mint (Mint on dark) on a soft pill. Hidden on Review & sign, the 360° tour, /demo, /privacy and the lab.
- **Motion:** pushes slide in from the right over a 28 % parallax (0.42 s, iOS sheet curve); Back slides out; tab switches are instant. Press scale 0.97 everywhere. Reduce motion (phone setting or the /demo switch) turns all of it into short fades.
- **Sheets:** white (dark: `#161F5C`) with 24 px top corners, a grab handle, a Lexend 19 px title and a round close button. **Banners:** a glass card under the notch with an Aurora icon tile and "Demo notification".
- **Laptop:** a generic dark phone frame sized like the expo iPhone 12 (390 × 844, notch, side buttons, home indicator), centred on the page background with a caption and a "Demo settings" link. Phones get no frame.
- **Applies to:** every screen. The five feature tracks build their screens inside this shell.

### 2026-12-03 · Brand v2 and the expo feature set (Baraa)
- **Picked:** "Full v2 plus dark toggle"; features "Fix event list", "Owner verify & go live", "Saudi needs chips", "Demo polish"; commission "Keep 10% + 5% fee". Built directly, no lab options ("Go, build it").
- **Brand v2 everywhere:** v2 tokens copied from the brand kit; every Electric Violet accent became Deep Mint (Mint on dark) via the `accent` colour; Lime tints became a light cyan (`sky-tint`); main buttons and the AI tag are Aurora with Deep Ink text; Example badges are Deep Ink on the cyan tint; DM Sans replaces Inter; Aurora-tile logo with "Masa7a" (capital M).
- **Home hero:** the old Mint Signal wash is now an Aurora wash; its header button is solid Deep Ink (Aurora on Aurora disappeared). In dark mode the hero sits on Mint Glow and the button is Aurora with a mint glow.
- **Dark theme:** a round moon/sun toggle at the end of the header nav (and in the Home header; in the Home phone menu below 560 px). Mint Glow page background, `#161F5C` cards, `#2A3484` lines, Mint accents. Light stays the default.
- **Event choices** (Describe step 1 and owner List): grouped Professional / Personal / Cafés with label headings; a "Coming later" group of disabled, faded cards (full wedding, pool day, football). The chosen event card gets a Deep Mint border and mint tint.
- **Owner step 04 "Verify & go live"** between Availability and Earnings (step row now 01–05): seven numbered sections on thin rules (who you are, right to rent, space licences, team visit, house rules, payouts, owner agreement), each with a Done/To do badge; right card with "Ready to go live n / 7", a checklist and the one *Go live* button; a "Fill every step with examples (demo)" line button under the title. After *Go live*: "Your listing is live" with licence chips, the REGA ad licence chip and an example first request card (accept or decline).
- **Saudi needs:** Space page "What's there" starts with mint chips (prayer space, separate areas, women-only option, evening events, parking) — missing ones greyed and struck through — then a sound/curfew line. Matches: a "Must have" row of small pill toggles under "Your brief"; selected = solid Mint with Deep Ink text.
- **Polish:** whole-riyal prices; Matches content starts lower on phones so the brief line clears the header; a v2 loading splash (Mint Glow, mint stroke chasing round the Opening, Aurora dot) once per session.

### 2026-11-30 · Legal and AI labels
- **Picked:** "Legal and AI labels" first; built straight into the existing screens, since the handoff and brandbook fix how the labels look.
- **AI tag** (`components/AiTag.tsx`): the Lime Pulse "AI" pill before the label it marks: the match score on Matches ("AI 100% match", next to the district) and in "Why it fits" on the Space page; "See it set up"; "Suggested per hour" on the price page; the assistant's eyebrow; a one-line note under the first question on Describe.
- **Set-up previews:** a small "AI preview" watermark in the image's bottom-right corner (dark pill), and the white badge "AI · Set-up preview, not a photo" where the old "Concept preview" tag was.
- **Licences:** "Municipal licence ✓" and "Civil Defense ✓" mint chips replace "Vetted" and "Permit-ready" in the Space page hero; unlicensed spaces show a violet-tint note instead of the *Book* button. REGA ad licence number in small slate text under the booking button; REGA FAL licence and a privacy link in the footer.
- **Book:** an "Open to the public or ticketed?" ink segmented control (No, private · Yes, public) after the date; "Yes" opens a white note with a violet left rule (GEA permit, earliest date). "Daytime and evening only: no overnight stays" under the date; cancellation terms under the price summary; payment-partner line at the bottom of the card.
- **Privacy notice** (`/privacy`): one reading column, eyebrow, big headline, placeholder note, a thin-rule list of sections.

### 2026-11-30 · WhatsApp assistant (`/assistant`)
- **Picked:** "Build directly in E" (no lab options); the user reviews the result.
- **Layout:** left: eyebrow "WhatsApp assistant · scripted demo", big all-caps headline "Ask us on WhatsApp", a short paragraph, the four things it does as thin-rule ✓ lines, and the prototype note. Right: a phone-style chat card (28px radius, ink header with the white icon on a coral circle, sand chat area).
- **Chat:** assistant bubbles white on the left, yours green-tint on the right, Arabic bubbles right-to-left; example spaces as small outlined cards with the Example badge; a centred grey note when the chat passes to the sample coordinator; a typing indicator; quick-question chips above an input with an ink round send button (no coral button on this screen).

### 2026-11-30 · Owner journey (List → Price → Availability → Earnings)
- **Picked:** "Build directly in E" (no lab options); the user reviews the result.
- **All four screens:** a thin numbered step row (01 List · 02 Price · 03 Availability · 04 Earnings, coral underline on the current step), a big all-caps headline, content left and an outline card right (sticky on desktop) holding the one coral button.
- **List your idle space:** chips for space type, city and "available for" events; plain inputs for name, district, size and guests; photo picker with local previews; a "Fill in an example" outline button; the right card says "Free photos and listing. Commission only." with the PDPL consent and *Get my suggested price*.
- **Your suggested price:** the hourly rate huge, day rate and Thu–Sat evening rate beside it, numbered "Why this price" reasons, the "similar example spaces" table below; right card with −/+ price steppers, a payout example and *Use this price*.
- **Open your dates:** month calendar (weeks start Sunday), open = white, closed by the owner = sand with the date struck through, booked example = ink with the event name; month counts and the month's example bookings in the right card; *See my earnings*.
- **Your earnings:** a totals row (bookings, booking value, commission, payout in big type), the bookings table with commission and payout per booking, a right card with "Free photos and listing. Commission only." and the vacancy-fee note (not legal advice).

### 2026-11-30 · Example photos and the Space page gallery
- **Picked:** the user's own brief (photo integration request), built directly in the direction E style.
- **Images:** AI-generated example images per space, four camera angles: 1 outside, 2 main area, 3 secondary area, 4 smaller room or detail. `public/spaces/<id>/empty-<n>.jpg` and `public/previews/<id>-<event>-<n>.jpg` (the preview is the same angle set up for an event). Max 1920 px wide, JPEG ~82. Alt text for every image lives in `src/data/spaces.ts`.
- **Space page gallery** (replaces the "empty vs set up" photo pair): a large 16:9 image of one angle, an *Empty / Set up* toggle (ink segmented control, not coral) that switches that angle between the empty photo and its concept preview, and a row of four angle thumbnails under it. The "Concept preview, not a photo" tag sits on the image whenever a preview shows; the caption names the angle and the event.
- **Event chips:** when a space has previews for more than one event (the beach villa: Birthday party, Pool party, Engagement, Team retreat), chips switch the event and jump to the angle that has it. Only events with an image get a chip. Default: the brief's event, else the first one the space has.
- **Hero angle** (Home, Matches slider and cards, Space page hero): Rakah, Corniche and the office floor use angle 2 (the main area); the villa uses angle 1 (from the beach). Matches leads with the angle that has a preview of the brief's event; if the space has none, it shows its first preview and the button says which event ("See it set up for a product launch").
- **Long names** (over 24 characters) get a smaller headline on Matches and the Space page hero, and desktop Matches shows at most three side cards.

### 2026-11-30 · Direction E: photo slider + Céragrès sections (Home, Matches, Space page)
- **Picked:** direction E, the user's own brief (references: a full-screen travel slider and ceragres.ca), approved in the lab ("Yes, build E"). Replaces lab looks A–D and the Matches "Ranked list" below.
- **Matches (the showpiece):**
  - Full-screen photo slider, one slide per matched space. Background is the space's empty photo with a dark fade on the left; after ~2 s, or on *See it set up*, it crossfades to the event preview with the "Concept preview, not a photo" tag visible.
  - Left: small-caps eyebrow (district · city) + Example tag, huge all-caps headline (space name), 3 "why it fits" lines, price for the event incl. VAT, coral *Book this space* and a thin-outline *See it set up →*.
  - Right: tall portrait cards for the other matches (name and city at the bottom). Next: the next card expands into the background (clip-path, ~600 ms), the cards slide left and the headline changes. Previous: crossfade.
  - Bottom: round previous/next arrows, a thin progress bar, a big slide number ("01 / 03"). Keyboard arrows work.
  - Phone: full-screen photo with the text on top; the other matches become a swipeable row under it.
- **Home:** the same slider, lighter (no cards, no preview), cycling featured example spaces every 5 s, "FIND. FIX. FILL." with *Describe your event* as the coral button. Below the first screen: Céragrès-style sections (big statement, How it works 01–04, example-space photo grid with a thin facts row under each photo).
- **Space page:** keeps the option A layout (photo on top, details left, sticky booking card right) in the Céragrès style: photo hero with the name in caps, a facts row, an "empty vs set up" photo pair, thin-rule lists, an outline booking card.
- **Type and components:** headlines Poppins Bold, all caps, tight tracking (until the team confirms a narrow display font); Inter body; small-caps labels with wide tracking; thin-outline buttons with a boxed arrow; square-cornered photos; generous spacing; muted colours. Coral only for the one main button and small accents.
- **Images:** see "Example photos and the Space page gallery" above; spaces without images show clearly labelled placeholders.
- **Demo:** the scripted brief "Product launch, 80 guests, Al Khobar, up to SAR 4,000" always returns The Rakah Warehouse, Corniche View Rooftop and King Fahd Road Office Floor (was Second Industrial Loft until it has photos); the matcher really runs.
- **Applies to:** Home, Matches, Space page. Describe (option C) keeps its own decision until the user asks to restyle it.
- **Not chosen:** looks A Night, B Bold blocks, C Soft glow, D Spec sheet (unslop).

### 2026-11-28 · Space page (`/space/:id`)
- **Picked:** option A, "Listing with booking card" ("option A")
- **What that means:**
  - Wide photo on top.
  - Below, two columns. Left: type · district, city label; name; Vetted / Permit-ready / Example badges; summary; a "Why it fits your …" card (✓ list, shown when there is a brief); "See it set up for your event" concept preview (labelled "Concept preview, not a photo"); "What's there" amenity chips; "Likely permit steps" numbered list with the team-confirms disclaimer.
  - Right: a sticky card with the hourly price, "or … / day · minimum N hours", "For your event" total incl. VAT, the one coral *Book this space* button, and the sample rating labelled as example data.
  - On a phone everything stacks, with the booking card last.
- **Applies to:** this screen only.
- **Not chosen:** B "Preview first", C "One-screen fact sheet".
- **Note from the user:** likes the features; wants the overall look of the site to be "more cool". The look was then decided as direction E (above); this layout stays.

### 2026-11-28 · Matched spaces (`/matches`) · superseded by direction E (2026-11-30)
- **Picked:** option A, "Ranked list" ("Matches: A.")
- **What that means:**
  - Top: a white "Your brief" bar with the brief as chips and an *Edit* link back to `/find`.
  - Heading "N spaces fit your …", with a one-line "Smart match" caption saying it's ranked from sample spaces.
  - One wide card per space, in rank order: photo on the left; middle has `#rank`, a "Best match" tag on #1, type · city label, name, a ✓ "why it fits" checklist (guests, a highlight, location, budget) and Vetted / Permit-ready / Example badges; right column has "For your event" price incl. VAT, the hourly "from" price, and a *View space* secondary button.
  - The #1 card gets the coral top stripe. On a phone the columns stack (photo, details, price).
- **Applies to:** this screen only.
- **Not chosen:** B "Top pick + alternatives", C "Compare side by side".

### 2026-11-28 · Describe the event (`/find`)
- **Picked:** option C, "Step by step" ("Describe: C.")
- **What that means:**
  - One question per screen, four steps: *Event* (tiles for each event type), *Guests* (chips: about 20 / 50 / 80 / 150 / 200+), *Where and when* (city chips + date), *Budget* (chips "Up to SAR …", for the space incl. VAT).
  - A segmented progress bar and "Step N of 4 · …" label on top.
  - *Back* (ghost) and *Next* (secondary); the last step shows *Find my spaces* as the one coral button.
  - A ghost link "Rather type it in one sentence?" on the right of the button row.
- **Applies to:** this screen only.
- **Not chosen:** A "Conversation first", B "Form with live brief".

<!--
Entry format (newest first):

### YYYY-MM-DD · <screen or component>
- **Picked:** option <letter>, "<option name>"
- **What that means:** layout / components / flow in 2–4 bullets, concrete enough to build from
- **Applies to:** this screen only | all screens with <pattern>
- **Not chosen:** <other options, one line each>, kept for reference only
-->
