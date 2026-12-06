# Space dollhouses (the "3D" mode of the app's 360° tour)

One GLB and one JSON per space, made from the space's own to-scale 3D model
(Drive: `04 Product/Space photos/<n> <Name> (<space-id>)/360 build/Tools/model` and `3D model/`).
Free tools only (three.js GLTFExporter). No AI images.

- `public/models/<space-id>-dollhouse.glb`: the dollhouse. Look at the example the app already has
  (`public/models/warehouse-dollhouse.glb`, open the app at `#/space/rakah-warehouse/tour`, then 3D):
  - no roof or ceiling; walls kept low enough (or cut away) that the inside reads from above;
  - the real layout of the approved plan: walls, rooms, service parts, stairs, sails or pergola,
    planters, pool, the main fixed things a renter would recognise; no people, no text;
  - simple flat colours that match the space (no photo textures);
  - metres, Y up, the floor at y = 0, centred on the origin; under about 2 MB.
- `scripts/space-models/<space-id>.json`:

```json
{
  "space": "corniche-rooftop",
  "src": "./models/corniche-rooftop-dollhouse.glb",
  "alt": "3D dollhouse of the roof terrace: the sails, the glass lift, the white service block and the olive trees",
  "orbit": "160deg 55deg 45m",
  "spots": { "street": "6.0m 2.6m -49.0m", "lift-edge": "-9.8m 2.6m -1.5m" }
}
```

`spots`: for every 360° spot (the viewpoint ids of the plan), the point in the GLB's own
coordinates where its button floats (about 1 m above eye height). `orbit`: a starting camera that
shows the whole place (model-viewer `camera-orbit`).
