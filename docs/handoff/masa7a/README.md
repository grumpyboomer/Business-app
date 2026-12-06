# Masa7a prototype handoff

BUS 200 · Section 11 · Team T4 · 30 November 2026

This package replaces the earlier "Space Revival" handoff. The venture was renamed **Masa7a** (مساحة, "space") and the brand changed to **Fresh Signal**. If you still have the old folder, use this one instead: the name, logo, colours, fonts, journeys and legal rules are all new.

## Start here

1. Read this README from top to bottom.
2. Open `04_Journeys/masa7a-journeys.html` in a browser and press Play. It shows every screen and step we expect.
3. Look at the canvases in `03_BMC_VPC/light`. They define what the business offers.
4. Build with `02_Brand/tokens` (colours, type, spacing), `02_Brand/logo` and `02_Brand/fonts`.

## What Masa7a is

Masa7a is a marketplace that turns idle properties in the Eastern Province (warehouses, empty shops, rooftops, cafés) into event venues that people book by the hour or by the day.

It is more than a listings site. We check each space's licences, help set it up, give permit guidance, and coordinate add-ons such as furniture, lighting, AV, cleaning and security.

Our story in one line: idle spaces and idle hours, revived. Launch cities are Dammam, Al Khobar and Dhahran. Prices are in SAR.

## Who uses it

There are two kinds of renter, plus the space owner. The prototype should show all three.

| User | Who they are | What is different for them |
|---|---|---|
| **Personal** | One person, 18 or older, booking a private gathering: birthday, new-baby reception, family or Eid gathering, friends' get-together. | Nafath sign-in only. No tickets, not open to the public, up to 150 guests. No permit. Short agreement signed with an OTP. Can book from 24 hours ahead. |
| **Professional** | A company with an active Commercial Registration (CR), booking a meeting, workshop, hackathon, conference, company gathering or brand pop-up. | Nafath for the signatory plus CR lookup and VAT number. Public events are allowed with a GEA permit, so lead time is 2 to 6+ weeks. Documents upload (insurance, operating plan, vendor list). Tax invoice. Full contract. |
| **Space owner** | The owner (or manager) of an idle shop, hall, rooftop, warehouse or café. | Lists the space, proves the right to rent it, uploads the space's licences, sets price and calendar, gets payouts. |

Naming note: the journeys demo (v1) still labels the Personal track "Traditional". The team has since chosen **Personal** and **Professional**. Use those two names in the prototype.

If a Personal booking turns out to be public, ticketed or over 150 guests, the app moves it to the Professional track.

## The user journeys

All three are shown step by step in `04_Journeys/masa7a-journeys.html`. Each one ends with a signed agreement and waiver.

### Personal renter

1. **Describe the event** in plain words, or pick filters (city, date, guests).
2. **Pick a space** from the matches. Only spaces with verified licences appear.
3. **Space details**: licence chips, capacity, house rules, AI set-up preview.
4. **Date, hours, add-ons**: the app checks the calendar and the lead time.
5. **Individual or business?** This is where the two tracks split.
6. **Sign in with Nafath** (consent screen first).
7. **Tell us about the event**: type, guests, public or private.
8. **House rules**: tick each one.
9. **Pay**: price breakdown, 5% service fee, refundable deposit hold. No VAT line until Masa7a is VAT-registered (about month 3 of Year 3, per the Financial Brief).
10. **Agreement and waiver**: short clause cards, signed with an OTP.
11. **Confirmed**: QR access pass; then check-out photos and a review.

### Professional renter

Same first five steps, then:

6. **Verify the business**: CR number, VAT number, authorised signatory through Nafath.
7. **Event and permits**: is it public? If yes, show the GEA permit steps and choose who applies.
8. **Upload documents**: insurance, operating plan, vendor list; some can follow before a deadline.
9. **Quote and payment**: tax invoice, deposit or bank guarantee.
10. **Contract and waiver**: signed by the signatory; the booking depends on the permit.
11. **Event coordination** with a named coordinator, then check-out and review.

### Space owner

1. **List your space**: type, location, size.
2. **Identity and company**: Nafath, and CR if a company.
3. **Right to rent**: title deed, or the Ejar lease plus the landlord's written consent.
4. **Space licences**: municipal licence and Civil Defense approval.
5. **Visit and photos** by our team.
6. **Price and calendar**: AI price suggestion, open dates, allowed event types, house rules.
7. **Payouts**: where the money goes, through the payment partner.
8. **Owner agreement and waiver**: commission (10%, as in the Financial Brief).
9. **Listing goes live**, with its REGA ad licence number.

A clickable web prototype with sample data is enough. No real payments, sign-ins or back office are needed: Nafath, CR lookup and payment can all be mocked. Label sample spaces clearly as examples.

## The four AI features

| Feature | What it does | Where it shows |
|---|---|---|
| **Venue matching** | The renter describes the event; the app returns the best-fitting spaces with a match score. | Journey steps 1 and 2 |
| **Set-up previews** | Shows a raw space set up for that event. | Space details |
| **Owner price suggestions** | Recommends hourly and daily prices from season, demand and similar spaces. | Owner step 6 |
| **WhatsApp assistant** | Answers in Arabic and English; hands larger bookings to a person. | After booking, and as a chat mock |

Scripted or faked AI answers are fine for the prototype. Say in your own README which parts are real and which are mocked.

### The AI tag

Every AI feature carries a small **AI tag**: a **Lime Pulse** pill (`#C4FB8D → #1FE091`) with **Deep Ink** text reading "AI". There is no coral anywhere in this brand; the old coral tag is gone. You can see the tag on the canvases and in the journeys demo.

Rules that go with it:

- Every generated preview image carries a visible "AI preview" watermark.
- The assistant says it is AI in its first message.
- AI can list likely permit steps, but it never gives final permit advice.

## Brand rules (Fresh Signal)

The full book is `02_Brand/masa7a-brandbook.pdf` (v1.1). The essentials:

### Colours

| Name | Value | Use |
|---|---|---|
| Mint Signal | `#03F2AA → #1A8DF9` | Hero gradient: big moments, headers |
| Electric Violet | `#953EFD → #3E1DFE` | Action gradient: main buttons, logo tile |
| Lime Pulse | `#C4FB8D → #1FE091` | Accent gradient: AI tag, success, highlights |
| Cloud | `#F5F7FC` | Page background |
| White | `#FFFFFF` | Cards |
| Deep Ink | `#0B1240` | Text; dark background |
| Slate | `#5A6488` | Secondary text |
| Line | `#E3E7F2` | Borders |

Dark mode: background `#0B1240`, surface `#141C52`, text `#F5F7FC`, secondary `#A9B2D6`, line `#262F6B`.

### Contrast rule

- **White text only on Electric Violet.**
- **Deep Ink text on Mint Signal and Lime Pulse.** Never white on mint or lime.

### Type

- **Lexend** for headings and numbers (600 and 700).
- **Inter** for body, labels, buttons and forms (400 to 600).
- Both fonts are in `02_Brand/fonts` (free, SIL Open Font License) and on Google Fonts.

### Logo: "The Opening"

A room drawn as one stroke, with one corner left open and a dot of light at the opening. The wordmark is always lowercase: **masa7a**. In running text, write the name as **Masa7a**.

- Default: `02_Brand/logo/svg/masa7a-lockup-horizontal.svg` (violet tile plus Deep Ink wordmark).
- On dark backgrounds: `masa7a-lockup-horizontal-white.svg`.
- App icon and favicon: `masa7a-app-icon.svg`.
- Don't stretch, recolour, rotate the opening, close the room or add shadows. Full rules are in `02_Brand/logo/Masa7a Logo guidelines (v1.1).pdf`.

### Language

English, left to right, only for now. Arabic and right-to-left come in a later version, so keep layouts easy to mirror.

### Tokens

`02_Brand/tokens/tokens.css` defines everything as CSS variables. `tokens.json` has the same values.

```html
<link rel="stylesheet" href="tokens.css">
<style>
  body   { background: var(--sr-cloud); color: var(--sr-ink); font: var(--sr-text-body); }
  h1     { font: var(--sr-text-h1); }
  .card  { background: var(--sr-white); border: 1px solid var(--sr-line); border-radius: var(--sr-radius-lg); }
  .btn   { background: var(--sr-gradient-action); color: #fff; border-radius: var(--sr-radius-pill); }
  .ai    { background: var(--sr-gradient-accent); color: var(--sr-ink); border-radius: var(--sr-radius-sm); }
</style>
```

### Motion

`06_Motion/Masa7a Loading Screen.html` is a small, ready-made page you can use directly as the app's loading screen. The two MP4 files show the splash and loading animations as reference.

## Legal rules the product must respect

These come from `05_Research/masa7a-legal-check.html`. It is a research summary, not legal advice, but the prototype should already behave this way.

| Rule | What the prototype does |
|---|---|
| **REGA FAL licence.** Marketing other people's property online needs a platform licence, and each listing needs an ad licence. | Show "Licensed by REGA (FAL)" in the footer or about page, and an ad licence number on each listing. Use placeholders. |
| **SAMA-licensed payment partner.** We must not hold renters' money. | Checkout says payment is handled by a licensed provider with split payouts to the owner. Masa7a only invoices its fee. The deposit is a hold, not a charge. |
| **No overnight stays at launch.** Overnight stays fall under Ministry of Tourism licensing. | Bookings are daytime and evening only. "No overnight stays" appears in the house rules. |
| **Only licensed spaces.** A space needs a valid municipal licence and Civil Defense approval. | Owners upload both before a listing goes live. Listings show "Municipal licence ✓" and "Civil Defense ✓" chips. |
| **Permit guidance, not guarantees.** Public entertainment events need a GEA permit (about 30 working days). The authorities decide, not us. | Ask every booking "public or private?". If public, show the GEA steps and lead time, and block dates that are too soon. Never write "permit guaranteed" or "permits handled for you". |
| **AI labels.** | "AI preview" watermark on generated images; the assistant discloses that it is AI; the AI tag marks AI features. |
| **PDPL consent.** Personal data needs consent. | A consent screen before sign-in or any data collection, with a link to a privacy notice. |
| **Vacancy fee.** Not confirmed for the Eastern Province. | Don't promise owners vacancy-fee savings. Say "new income from idle space, with no long lease". |

Also keep: clear cancellation and refund terms on each booking, and VAT shown on the service fee once Masa7a is VAT-registered (no VAT until then, per the Financial Brief).

## Event categories and launch focus

From `05_Research/Masa7a_Event_Playbook.pdf`, which describes each event type in detail (what happens, what the space must have, what to watch for).

| Group | Event types |
|---|---|
| **Professional** | Conference · Hackathon · Meeting and workshop · Company gathering · Brand pop-up and launch |
| **Personal** | Wedding · Birthday party · New-baby celebration · Family gathering · Eid gathering · Friends' get-together · Pool day |
| **Cafés** | Revived closed cafés, and open cafés renting their quiet hours |
| **Later** | Football and sports |

### Start with

- Meetings and workshops (quick, low risk, steady weekday income)
- Hackathons and conferences (fit warehouses and the KFUPM network)
- Birthdays, new-baby receptions and friends' get-togethers
- Café quiet-hour bookings (cafés are already licensed)
- Eid and Ramadan gatherings as seasonal peaks

### Hold for later

- Full weddings (start with the milka and engagements for 50 to 100 guests)
- Pool days (safety rules first)
- Football (needs a fit-out partner)
- Anything overnight

In the prototype, show the "start with" types as the event choices. The others can appear greyed out as "coming later" or be left out.

Things that matter for events in Saudi Arabia, worth reflecting in listings and filters: prayer space, parking, separate men's and women's areas or women-only spaces, evening timing, and noise limits in residential areas.

## What's in this folder

| Path | What it is |
|---|---|
| `README.md` | This file. |
| `Masa7a_Prototype_Handoff.pdf` | This README as a styled PDF. |
| `01_Course/BUS200_Entrepreneurship_Project_Brief.docx` | The course requirements. |
| `01_Course/Space_Revival_Proposal.pdf` | Deliverable 1: the idea and market evidence. Written under the old name. |
| `01_Course/Space_Revival_Deliverable2_Progress_Report.pptx` | Deliverable 2 slides. Old name. |
| `01_Course/Space_Revival_Deliverable2_Explanation.html` | Deliverable 2: market outlook, competitors, go-to-market. Old name. |
| `01_Course/Space_Revival_Deliverable2_Presentation_Script.pdf` | Script for the progress report. Old name. |
| `01_Course/Space_Revival_Deliverable2_Questions_and_Answers.pdf` | Likely questions and answers. Old name. |
| `02_Brand/masa7a-brandbook.pdf` | Brandbook v1.1: the full Fresh Signal guidelines. |
| `02_Brand/tokens/tokens.css` | Colours, type, spacing and shape as CSS variables. |
| `02_Brand/tokens/tokens.json` | The same tokens as JSON. |
| `02_Brand/logo/Masa7a Logo guidelines (v1.1).pdf` | Logo rules: construction, lockups, clear space, misuse. |
| `02_Brand/logo/svg/` | 12 logo masters: lockups (horizontal, stacked, ink, white), app icons, glyphs, wordmarks. |
| `02_Brand/logo/png/` | The same 12 as PNG exports. |
| `02_Brand/fonts/README.md` | Font roles, weights and the web embed link. |
| `02_Brand/fonts/Lexend/` | Lexend variable font and its licence. |
| `02_Brand/fonts/Inter/` | Inter variable fonts (upright and italic) and the licence. |
| `03_BMC_VPC/light/` | `Masa7a_BMC_VPC_Light.pdf` (all three canvases, one per page), plus `BMC.png`, `BMC_poster.png`, `VPC_Renters.png`, `VPC_Owners.png`: Business Model Canvas and both Value Proposition Canvases. |
| `03_BMC_VPC/dark/` | The same in the dark theme: `Masa7a_BMC_VPC_Dark.pdf` and `*_dark.png`. |
| `04_Journeys/masa7a-journeys.html` | The three journeys, screen by screen. One file; opens in any browser. |
| `05_Research/masa7a-legal-check.html` | Saudi legal and regulatory check, with sources and checklists. |
| `05_Research/Masa7a_Event_Playbook.pdf` | Every event type: why, what and where; launch focus on the last page. |
| `05_Research/Masa7a_Brainstorm_2026-11-30.pdf` | Team brainstorm notes: Personal vs Professional, positioning. |
| `06_Motion/Masa7a Loading Screen.html` | Loading screen, usable directly in the app. |
| `06_Motion/Masa7a Loading Screen 16x9.mp4` | The loading animation as video. |
| `06_Motion/Masa7a Splash Animation.mp4` | The logo splash animation as video. |

The HTML files load Lexend and Inter from Google Fonts, so they look best online. They still work offline with fallback fonts.

Where the course files and this README disagree (name, colours, permit wording, vacancy-fee claims, overnight stays), this README is the current one.

## What to send back

- The repo link.
- A short README: how to run it, and which parts are real and which are mocked.
- A live link if you host it.
- Three to five screenshots at 1920×1080: matches, a space page with an AI preview, the payment summary, the waiver, and the owner's price suggestion.

## Open questions

- Commission and fee values: settled by the Financial Brief (D5): 10% owner commission and 5% renter fee.
- Does the demo need to run offline at the expo?
- When Arabic and right-to-left are added.
