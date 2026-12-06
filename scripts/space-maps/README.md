# Space maps (the 2D map in the app's 360° tour)

One JSON per sample space, `<space-id>.json`: a clean, simplified top view of the building, drawn
from the approved `Plan v2` of that space (Drive: `04 Product/Space photos/<n> <Name> (<space-id>)/360 build/Plan v2/`).
`scripts/build-space-tours.py` turns it into SVG shapes in the app; the 360° spots (the numbered
pins) come from the same plan's `viewpoints`, so both use the **same metre axes as the
dimensions JSON** (x to the right, y down on the map, exactly as in `02 Floor plan.png`).

The app draws **no text** on the map (4 Dec: Baraa wants numbers only), so every shape must read
on its own. Keep it to what helps a renter understand the place: the outer walls, rooms, the
service parts guests do not use, shade, greenery, water, the street. Usually 4 to 15 shapes.
Leave out furniture, power points, masts, dimensions and labels.

```jsonc
{
  "space": "corniche-rooftop",
  // Optional: the part of the plan to show, in metres. Default: everything in "shapes" plus every
  // spot, with a margin. Spots outside the view are pulled to its edge (e.g. a spot across a wide
  // street). Use it to crop a long street or a big site down to what matters.
  "view": { "x": [-1.5, 25.5], "y": [-8, 18] },
  "shapes": [
    // Each shape is one of: "rect": {"x": [x0, x1], "y": [y0, y1]}  |  "points": [[x, y], ...]
    // Drawn in this order (later on top).
    { "kind": "street",  "rect": { "x": [-1.5, 25.5], "y": [-8, -2] } },
    { "kind": "floor",   "points": [[0, 0], [24, 0], [24, 17], [0, 17]] },
    { "kind": "shade",   "rect": { "x": [4.5, 16.5], "y": [1.2, 10.8] } },
    { "kind": "service", "rect": { "x": [4, 24], "y": [12, 17] } },
    { "kind": "edge",    "points": [[0, 17], [0, 0], [24, 0], [24, 12]] },
    { "kind": "tree",    "points": [[8, 11.3], [13.5, 11.3]] }
  ]
}
```

| kind | what | drawn as |
|---|---|---|
| `floor` | the footprint of the space guests use (building, roof slab, plot) | pale fill, dark outline |
| `room` | an enclosed room guests use (majlis, meeting room, studio) | white fill, dark outline |
| `service` | parts guests do not use or only pass (WCs, kitchen, stair core, lift, plant, store) | grey fill |
| `upper` | an upper level drawn over the floor (mezzanine, gallery) | dashed outline, light fill |
| `open` | a marked open area inside the floor (stage, lounge corner, dance floor) | dashed outline, no fill |
| `shade` | sails, pergola, canopy, tent | amber hatch-like fill |
| `green` | lawn, hedge, planting bed | green fill |
| `water` | pool, fountain | blue fill |
| `street` | road or lane outside | grey band |
| `edge` | glass edge, railing, balustrade (`points` = a line, not closed) | light-blue line |
| `wall` | an extra solid wall line (`points` = a line, not closed) | dark line |
| `opening` | a door or gate (`points` = 2 points across it) | gap in the wall |
| `tree` | trees or palms (`points` = their centres) | small green dots |

Rules: metres only, no labels, at most about 15 shapes, every spot in `viewpoints` must fall inside
the view (or sit just outside it, then it is pulled to the edge).

Optional keys for a space that is not in the script's own tables (`SHORT`, `CAPTIONS`, `START_YAW`),
so a new space needs no change to `build-space-tours.py`:

```jsonc
"short": "Studio",                                  // the tour's short title
"captions": { "<spot id>": "One plain sentence." }, // one guided-tour caption per spot (required then)
"startYaw": { "<spot id>": 90 }                     // where a scene opens, when yaw 0 is not the best view
```

A space is built only when it has a map here. Until its `360 final` pictures exist, its `360 check`
pictures stand in; run the script again with `--images` to swap in the finals.
