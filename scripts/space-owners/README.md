# Space owners (made-up, for the demo)

One JSON per space, `<space-id>.json`. Every owner is fictional: a made-up name, not a real
person, not tied to a real business. There are no photos: the profile picture is drawn in code by
`src/components/Avatar.tsx` from the owner id and gender (no AI, no photos; 4 Dec).

```json
{
  "space": "corniche-rooftop",
  "ownerId": "majed-alqahtani",
  "name": "Majed Al-Qahtani",
  "gender": "male",
  "since": 2023,
  "bio": "One short, warm line in the owner's voice, about the space and how they host (max 120 characters).",
  "responds": "Usually replies within an hour"
}
```

A file with only `space` and `ownerId` adds that space to an owner defined in another file (the
Rakah warehouse joins Turki Al-Dossary this way).

Run `node scripts/build-owners.mjs` to write `src/data/owners.generated.ts`.
