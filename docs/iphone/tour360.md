# tour360 track: 360° tours, floor plan, guided tour, 3D dollhouse

Branch `iphone/tour360`. DECISION-BRIEF §2 and top-10 item #2. Files owned: `src/pages/tour/TourPage.tsx`,
`src/components/tour/*`, `src/components/LookAround.tsx`, `src/data/tours.ts`, `public/tours/**`, `public/models/**`.

## What it does

- **`/space/:id/tour`** (TourPage): full screen, no tab bar, own Back button below `var(--safe-top)`.
  - **Look**: Pannellum 2.5.7 (bundled, offline) with linked scenes. Floor arrows move between rooms; "i" dots and the AI "Set-up idea" dot open a sheet with "n of N" paging (swipe or arrows). A gentle auto-rotate runs until the first touch, but never under Reduce Motion or during a guided tour.
  - **Plan** (tours with a plan): an SVG floor plan sheet showing the current room, a pulsing "you are here" dot, a view cone that follows the yaw, and room buttons. A compact mini-map sits top right in Look mode.
  - **Tour**: a guided tour with captions and a segmented progress bar (`lookAt` + `loadScene`). It pauses on touch, with Pause/Play and End tour. **Under Reduce Motion it becomes manual (Back/Next) and cuts between views with no camera moves.**
  - **3D** (warehouse only): an example dollhouse in `<model-viewer>`, lazy-loaded so three.js stays out of the main bundle. Tap a room to step into its 360°. On iPhone a "View in your room" AR Quick Look button appears; model-viewer builds the USDZ on the device from the GLB. No auto-rotate under Reduce Motion.
  - **"Move phone to look"** (GyroButton): shown only when `isOrientationSupported()` (https and a mobile user agent). It calls `viewer.startOrientation()` inside the tap and **never** sets `orientationOnByDefault`. If permission is denied it says: "Motion access was declined. Drag to look instead."
  - Honesty, always visible: "Example 360° view, not this space" under every scene title ("Example 3D model, not this space" in 3D), the credit "360° images: Poly Haven (CC0)", and an Example badge. Fact sheets carry "Example listing fact"; the AI dot carries the AI tag and the AI-preview disclaimer.
- **LookAround** (on the space page): a 360° entry card with the preview image, honesty badge, a "360°" chip and an "Open 360° tour" link. It also exports `TourChip` for heroes and match cards.
- **Autopilot step `space.tour`**: registered by `useSpaceTourDemo` (in LookAround.tsx), which the space page calls where the route map expects it. It opens the tour with `{state: {demo: true}}`; TourPage plays the guided tour automatically (cuts instead of moves under Reduce Motion), then `waitForDemoTour` resolves and LookAround goes back. A real tap interrupts it, and leaving the screen always releases the wait, so the autopilot never hangs.
- **AI hotspot → set-up preview**: "See the set-up preview" goes back to the space page and scrolls to `#setup-preview`.
- Debug hotspot placement with `?hotspots=debug` (Pannellum `hotSpotDebug`, logs pitch/yaw on click).

## Contracts other tracks rely on

| What | Owner | Status |
|---|---|---|
| `useSpaceTourDemo(space)` on SpacePage (the LookAround card left the page on 4 Dec) | space-booking | done |
| `id="setup-preview"` on the set-up preview section | space-booking | asked the parent session (until then the AI button only goes back) |
| `TourChip` from `components/LookAround` (optional) | space-booking / discover | offered |

## Tours (since 4 Dec 2026: the sample spaces' own 360s)

Every one of the 11 sample spaces now has its own tour, built from its approved photoreal 360s
(44 in all). Each was made in free Gemini over a to-scale 3D model of the space's plan, and Baraa
approved all of them on 4 Dec 2026. They replace the Poly Haven example panoramas, which are no
longer in the app.

- `scripts/build-space-tours.py "<Drive>/04 Product/Space photos"` writes `public/tours/<space-id>/<spot>.jpg`
  (2912×1456, plus a 512×256 preview) and `src/data/spaceTours.generated.ts`. Run it again after a 360 or a plan changes.
- **Floor arrows** come from the camera spots in each plan JSON: yaw 0 faces +x and +y is on the right, so the yaw to
  another spot is atan2(dy, dx). Arrows to another level point up or down at it.
- **Plan** is now a map of the 360 spots: one box per spot, placed by its plan position and nudged so labels never overlap.
- **Guided tour**: one stop per spot, with a hand-written caption, then a turn.
- **Honesty**: every scene says "AI-made 360° of this sample space", with the credit "360° images: AI-made concept,
  fictional space" (`tour.honesty` / `tour.credit`, `src/data/tourLabels.ts`). Rakah keeps the example dollhouse, still labelled
  "Example 3D model, not this space".
- The offline precache grows to about 40 MB, so open the app once on Wi-Fi before the expo.

## Tours (earlier stock examples, removed)


| Tour | Space id(s) | Scenes |
|---|---|---|
| Warehouse (hero) | `rakah-warehouse` | Entrance yard → Main floor → Loading bay, plan, 5-step guided tour, 3D |
| Villa | `beach-villa` | Lounge ↔ Garden terrace (same property), plan, 4-step guided tour |
| Single scene | `corniche-rooftop`, `dhahran-rooftop-studio`, `dammam-industrial-loft`, `khobar-office-floor`, `khobar-quiet-cafe`, `aqrabiyah-shopfront`, `dhahran-palm-istiraha` | one panorama each, 3-stop guided look |
| None | `shati-shopfront`, `old-dammam-heritage` | "No 360° view yet" screen and card (no honest fit found) |

## Assets (all CC0, polyhaven.com only)

Tonemapped 8K JPGs were downloaded from Poly Haven's own CDN, then resized to 4096×2048 (JPEG q82) with a 512×256 `-preview.jpg`. Total is about 14 MB, and each panorama is at most about 2 MB. Licence: [CC0](https://polyhaven.com/license), no attribution required; we credit anyway.

| File | Source | Edits |
|---|---|---|
| `tours/warehouse/entrance.jpg` | https://polyhaven.com/a/old_depot | none (the parked motorbike has no readable plate) |
| `tours/warehouse/main-floor.jpg` | https://polyhaven.com/a/empty_warehouse_01 | none |
| `tours/warehouse/loading-bay.jpg` | https://polyhaven.com/a/small_hangar_01 | blurred: readable trailer plate, product-bag logo, banner with Cyrillic text, wall poster |
| `tours/villa/lounge.jpg` | https://polyhaven.com/a/lythwood_lounge | blurred: "LYTHWOOD" fireplace nameplate |
| `tours/villa/terrace.jpg` | https://polyhaven.com/a/lythwood_terrace | none (same property as the lounge, checked) |
| `tours/rooftop-sea/terrace.jpg` | https://polyhaven.com/a/hotel_rooftop_balcony | none |
| `tours/rooftop-dusk/deck.jpg` | https://polyhaven.com/a/rooftop_night | none |
| `tours/brick-shed/hall.jpg` | https://polyhaven.com/a/events_hall_interior | none |
| `tours/office-room/room.jpg` | https://polyhaven.com/a/small_empty_room_1 | none |
| `tours/cafe/lounge.jpg` | https://polyhaven.com/a/comfy_cafe | blurred: two figurative portrait paintings, LG logo on the TV |
| `tours/empty-unit/unit.jpg` | https://polyhaven.com/a/unfinished_office | none |
| `tours/patio/patio.jpg` | https://polyhaven.com/a/qwantani_patio | none |

Every image was checked by eye for people, number plates and logos. Rejected: `decor_shop` (brand logos, a nude statue), `homecoming_center_rooftop` (Table Mountain gives away the place), `lythwood_room` (a bedroom implies overnight stays).

Libraries: [Pannellum](https://pannellum.org) 2.5.7 (MIT), [`@google/model-viewer`](https://modelviewer.dev) 4.4 (Apache-2.0, © Google LLC) and its peer [three.js](https://threejs.org) 0.183 (MIT). model-viewer is imported lazily from `src/components/tour/Dollhouse.tsx` only, so it stays in its own chunk.

`public/models/warehouse-dollhouse.glb` (64 KB, precached by the service worker; the generator script is not imported by the app or bundled) is drawn by our own script, `src/components/tour/dollhouse/make_dollhouse.py`, from the floor plan in `tours.ts` (1 plan unit = 0.1 m). It uses brand colours, has no textures and no Draco, so it works offline. Rebuild it with `python -I src/components/tour/dollhouse/make_dollhouse.py`. No Blender scene was made.

## Checked here

375×667, 390×844 and 430×932 with `?frame=0`, the laptop frame, dark theme and Reduce Motion (manual guided tour, no auto-rotate). Also checked: Look, hotspot sheet paging, Plan, guided Tour, 3D, the villa, a single-scene tour, the no-tour screen, and the LookAround card. `npm run build` and `npm test` pass.

## Still to check on a real iPhone (cannot be tested here)

1. **Gyro**: over https (the deployed build), tap "Move phone to look". iOS asks for motion access. Allow → the view follows the phone and the button reads "Motion on · tap to stop". Deny → "Motion access was declined. Drag to look instead." The button must not show on a laptop.
2. **AR Quick Look**: in 3D, "View in your room" opens Quick Look with the dollhouse (the USDZ is generated on the device). Check scale and that it opens offline.
3. Pinch-zoom and drag in Pannellum inside the PWA (standalone), and the safe areas around the notch and home bar.
4. The autopilot `space.tour` step end to end once the assistant-demo track lands.
5. Panorama memory on an older iPhone: 4096×2048 should be fine. If a scene shows black, drop it to 3072×1536.

## 4 Dec: numbered spots, less text

- Every spot has a number. The map shows numbered pins only (no names); the list under the map shows the same number next to the full name. Map pins are nudged apart so they never touch (`pinPositions` in `MiniMap.tsx`).
- The links inside the 360° are upright rings with the target spot's number, no name label (VoiceOver still hears "Go to spot 3, Under the sails"). `spotNumber()` in `data/tours.ts` keeps the numbers the same everywhere.
- Hotspots in one scene may overlap by at most 40% at the opening zoom; `lib/hotspotLayout.ts` nudges them (the biggest move is about 5°). Zooming right out can still bring them closer.
- Removed: the map explainer under the map, the honesty line under the scene title, and the credit line under Look / Plan / Tour. The "Sample space" badge on the map sheet and the "✦ made 360° of this sample space" subtitle were removed too.

## 4 Dec: drawn maps and a 3D model for every space

- **Map.** Each space's map is drawn like the Plan v2 floor plans: floor, rooms, service rooms, upper floor (dashed), open sky, shade, green, water, street, walls, openings and trees, with no text. The shapes are in `scripts/space-maps/<id>.json` (format in that folder's README), in the plan's metres. `scripts/build-space-tours.py` fits them into the 320 × 200 map, turns a tall plan a quarter turn, and writes them to `spaceTours.generated.ts`; `MapShapeView` in `MiniMap.tsx` draws each kind. All 11 spaces have one.
- **3D.** Each space has its own roofless dollhouse at `public/models/<id>-dollhouse.glb` (flat colours, metres, Y up, under 1.6 MB), made by its place session with free tools. `scripts/space-models/<id>.json` gives the alt text, the opening turn and tilt, and where each spot sits; the generator adds it as `tour.model` (`ownSpace: true`). The Rakah warehouse keeps the first example model.
- The 3D pins are the same numbered rings as the 360° links and the map (no names, so they never overlap). VoiceOver hears "Step into spot 2, Courtyard".
- A space's own model opens at its session's turn and tilt, zoomed so the model fills the phone's width without cropping (`fitToScreen` in `Dollhouse.tsx`).
- To rebuild after changing a map or model JSON, run `python -I scripts/build-space-tours.py "<Drive>/04 Product/Space photos"`. Add `--images` only to re-encode the panoramas.
