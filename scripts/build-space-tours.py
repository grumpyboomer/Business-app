"""Build the app's 360 tours from the approved photoreal 360s of the 11 sample spaces.

python -I scripts/build-space-tours.py "<...>/04 Product/Space photos"

For every space folder "<n> <Name> (<space-id>)" it reads:
  360 build/Plan v2/<space-id>-dimensions.json   -> viewpoints (id, title, x, y, eye height, "sees")
  360 build/3D model/360 final - <k> <Title>.jpg -> the approved 360 of viewpoint k
and writes:
  public/tours/<space-id>/<viewpoint-id>.jpg          (2912 x 1456, JPEG q84)
  public/tours/<space-id>/<viewpoint-id>-preview.jpg  (512 x 256)
  src/data/spaceTours.generated.ts                    (one Tour per space)

Angles: every 360 has yaw 0 facing +x and +y on the right (rakah_model.js: "Facing +X, +Z is on
your right"), so the yaw to another spot is atan2(dy, dx), and on the plan (x right, y down) the
heading clockwise from up is yaw + 90.
"""
import json
import math
import os
import re
import sys

from PIL import Image

ROOT = sys.argv[1]
# Re-encode the 360 images even when they are already in public/tours (pass --images).
IMAGES = '--images' in sys.argv[2:]
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Short tour titles for the top bar.
SHORT = {
    'rakah-warehouse': 'Warehouse',
    'aqrabiyah-shopfront': 'Shopfront',
    'corniche-rooftop': 'Rooftop',
    'dammam-industrial-loft': 'Loft',
    'old-dammam-heritage': 'Courtyard house',
    'shati-shopfront': 'Studio shop',
    'dhahran-palm-istiraha': 'Istiraha',
    'dhahran-rooftop-studio': 'Rooftop studio',
    'khobar-office-floor': 'Office floor',
    'khobar-quiet-cafe': 'Café',
    'beach-villa': 'Villa',
}
# One guided-tour caption per spot (plain words, no plan codes).
CAPTIONS = {
    'rakah-warehouse': {
        'side-yard': 'Side yard: drive along the roller-door wall.',
        'entrance': 'Entrance yard: the gate, parking and the front of the shed.',
        'hall-front': 'Hall, front: 960 m² of open floor under a 7 m roof.',
        'hall-back': 'Hall, back: room for a stage, screens and 150 guests standing.',
    },
    'aqrabiyah-shopfront': {
        'street-corner': 'Street corner: the shop sits on the upper floor of this corner.',
        'upper-floor': 'Upper floor: the counter, the stair and tall windows on two streets.',
        'by-the-stairs': 'By the stairs: the whole room against the corner windows.',
    },
    'corniche-rooftop': {
        'street': 'Across the avenue: the tower, with the rooftop on top.',
        'lift-edge': 'The glass lift opens onto the terrace, with the avenue below.',
        'under-sails': 'Under the sails: the middle of the terrace, the skyline on the left.',
        'lounge-corner': 'Lounge corner: olive trees along the white wall.',
    },
    'dammam-industrial-loft': {
        'arrival': 'Arrival: the brick facade and the glass entrance.',
        'car-park': 'Car park: two rows along the long brick wall.',
        'truck-yard': 'Truck yard: the truck door at the back for load-in.',
        'hall-front': 'Hall: column-free, with trusses and a rooflight.',
        'hall-truck': 'Hall, truck-door side: gear rolls straight in.',
        'mezzanine': 'Mezzanine lounge: a view over the whole hall.',
    },
    'old-dammam-heritage': {
        'lane': 'Arrival lane: the old street front and the open main door.',
        'majlis': "Men's majlis: floor seating, wall niches and a pole ceiling.",
        'courtyard': 'Courtyard: the arched liwan, a palm, the old well and open sky.',
        'family-majlis': 'Family majlis: a long room with floor seating.',
    },
    'shati-shopfront': {
        'forecourt': 'Forecourt: a two-storey glass front and 8 parking slots.',
        'studio': 'Studio: double height, the worktable under the gallery.',
        'gallery': 'Gallery: a lounge above the studio, 189 m² over 2 floors.',
        'kitchenette': 'Kitchenette: counters, a sink and a fridge for catering.',
    },
    'dhahran-palm-istiraha': {
        'entrance': 'Entrance: just inside the gate, the fountain ahead.',
        'lawn': 'Event lawn: the stage, the majlis tent and the chalets.',
        'majlis': 'Majlis tent: cushions on three sides, open to the lawn.',
        'family': 'Family garden: a family tent among the palms.',
    },
    'dhahran-rooftop-studio': {
        'arrival': 'Arrival: out of the lift, the glass studio ahead.',
        'deck': 'Open deck: string lights, planters and the pergola.',
        'studio': 'Glass studio: a white cyclorama wall for shoots.',
        'lounge': 'Sunset lounge: a bench under the pergola, facing west.',
    },
    'khobar-office-floor': {
        'forecourt': 'Forecourt: the tower on King Fahd Road.',
        'entrance': 'Floor entrance: the whole open floor ahead.',
        'open-floor': 'Open floor: glass offices and the city view.',
        'meeting-room': 'Meeting room: a glass room with a window on the city.',
    },
    'khobar-quiet-cafe': {
        'street': 'Street front: a double-height glass café.',
        'cafe-entrance': 'Through the café, up the open stair to the gallery.',
        'upper-lounge': 'Upper lounge: the rentable floor, 45 seats.',
        'family-corner': 'Family corner: 3 booths behind an oak screen.',
    },
    'beach-villa': {
        'beach': 'From the beach: the villa, the fire pit and the pool deck.',
        'pool-deck': 'Pool deck: the pool, loungers and the sea.',
        'living': 'Living room: sofas, opening onto the pool and the sea.',
        'terrace': 'Upper terrace: over the pool, facing the sea.',
    },
}
# Where a scene opens (and its guided stop looks) when yaw 0 is not the best first view.
START_YAW = {
    ('beach-villa', 'beach'): 180,
    ('corniche-rooftop', 'street'): 90,
    ('dammam-industrial-loft', 'mezzanine'): 180,
}
# Rough height of a level named in the JSON, for links between levels (metres above the street).
LEVEL_Z = {'street': 0.0, 'roof': 37.5, 'floor 9': 36.0}


def eye_z(v):
    if 'eye_z' in v:
        return float(v['eye_z'])
    if 'z' in v:
        return float(v['z'])
    base = float(v.get('floor_z', LEVEL_Z.get(v.get('level', ''), 0.0)))
    return base + float(v.get('eye', 1.6))


def short_sees(v):
    s = (v.get('sees') or '').strip()
    if not s:
        return ''
    s = re.split(r'[;:(]', s)[0].strip().rstrip(',.')
    if len(s) > 90:
        s = s[:90].rsplit(',', 1)[0].rsplit(' ', 1)[0]
    return s


def ts(s):
    return json.dumps(s, ensure_ascii=False)


def wrap(a):
    return ((a + 180) % 360 + 360) % 360 - 180


tours = []
for folder in sorted(os.listdir(ROOT)):
    m = re.match(r'^(\d+) (.+) \(([a-z0-9-]+)\)$', folder)
    if not m:
        continue
    name, sid = m.group(2), m.group(3)
    # Only spaces this repo has a map for (scripts/space-maps/<id>.json) are built.
    if not os.path.exists(os.path.join(REPO, 'scripts', 'space-maps', f'{sid}.json')):
        continue
    base = os.path.join(ROOT, folder, '360 build')
    pdir = os.path.join(base, 'Plan v2')
    pjson = [f for f in os.listdir(pdir) if f.endswith('-dimensions.json')][0]
    plan = json.load(open(os.path.join(pdir, pjson), encoding='utf-8'))
    vps = plan['viewpoints']
    model = os.path.join(base, '3D model')
    finals = {int(f.split(' ')[3]): f for f in os.listdir(model) if f.startswith('360 final - ')}
    # Until the photoreal finals exist, the 360 checks stand in (rerun with --images to swap).
    finals = finals or {int(f.split(' ')[3]): f for f in os.listdir(model) if f.startswith('360 check - ')}
    out = os.path.join(REPO, 'public', 'tours', sid)
    os.makedirs(out, exist_ok=True)

    # Plan: the space's map (scripts/space-maps/<id>.json, a simplified top view in the plan's
    # metres) and the spots, fitted into the 320 x 200 viewBox, x right, y down. A view taller
    # than wide is turned a quarter turn clockwise so it fills the wide box.
    xs = [float(v['x']) for v in vps]
    ys = [float(v['y']) for v in vps]
    mpath = os.path.join(REPO, 'scripts', 'space-maps', f'{sid}.json')
    smap = json.load(open(mpath, encoding='utf-8')) if os.path.exists(mpath) else None
    shapes_m = []
    if smap:
        for sh in smap['shapes']:
            if 'rect' in sh:
                (x0, x1), (y0, y1) = sh['rect']['x'], sh['rect']['y']
                pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
            else:
                pts = [tuple(map(float, p)) for p in sh['points']]
            shapes_m.append((sh['kind'], pts))
    if smap and smap.get('view'):
        vx0, vx1 = smap['view']['x']
        vy0, vy1 = smap['view']['y']
    else:
        allx = xs + [p[0] for _, pts in shapes_m for p in pts]
        ally = ys + [p[1] for _, pts in shapes_m for p in pts]
        m = 1.5 if smap else max(max(xs) - min(xs), max(ys) - min(ys), 4) * 0.25
        vx0, vx1, vy0, vy1 = min(allx) - m, max(allx) + m, min(ally) - m, max(ally) + m
    turn = (vy1 - vy0) > (vx1 - vx0) * 1.15

    def rot(x, y):
        return (-y, x) if turn else (x, y)

    rx = [rot(vx0, vy0)[0], rot(vx1, vy1)[0]]
    ry = [rot(vx0, vy0)[1], rot(vx1, vy1)[1]]
    RX0, RX1, RY0, RY1 = min(rx), max(rx), min(ry), max(ry)
    pad = 12 if smap else 30
    k = min((320 - 2 * pad) / (RX1 - RX0), (200 - 2 * pad) / (RY1 - RY0))
    ox = (320 - (RX1 - RX0) * k) / 2 - RX0 * k
    oy = (200 - (RY1 - RY0) * k) / 2 - RY0 * k

    def to_box(x, y):
        X, Y = rot(x, y)
        return (ox + X * k, oy + Y * k)

    yaw_offset = 180 if turn else 90
    # Spots outside the view are pulled to its edge.
    pos = [to_box(min(max(x, vx0), vx1), min(max(y, vy0), vy1)) for x, y in zip(xs, ys)]

    scenes = []
    for i, v in enumerate(vps):
        dst = os.path.join(out, f"{v['id']}.jpg")
        if IMAGES or not os.path.exists(dst):
            src = os.path.join(model, finals[i + 1])
            im = Image.open(src).convert('RGB')
            if im.size != (2912, 1456):
                im = im.resize((2912, 1456), Image.LANCZOS)
            im.save(dst, quality=84, optimize=True, progressive=True)
            im.resize((512, 256), Image.LANCZOS).save(os.path.join(out, f"{v['id']}-preview.jpg"), quality=80, optimize=True)

        links = []
        for j, o in enumerate(vps):
            if j == i:
                continue
            dx, dy = float(o['x']) - float(v['x']), float(o['y']) - float(v['y'])
            dist = math.hypot(dx, dy) or 0.1
            yaw = math.degrees(math.atan2(dy, dx))
            dz = eye_z(o) - eye_z(v)
            if abs(dz) > 1.0:
                pitch = max(-40.0, min(40.0, math.degrees(math.atan2(dz, dist))))
            else:
                pitch = max(-30.0, min(-8.0, -math.degrees(math.atan2(1.6, dist)) - 4))
            links.append((o['id'], o['title'], round(wrap(yaw)), round(pitch)))
        scenes.append((v, links, pos[i]))

    lines = []
    lines.append('  {')
    lines.append(f'    id: {ts(sid)},')
    lines.append(f'    spaceIds: [{ts(sid)}],')
    lines.append(f'    title: {ts(SHORT.get(sid) or (smap or {}).get("short") or name)},')
    first = vps[0]['id']
    lines.append(f'    firstScene: {ts(first)},')
    lines.append('    honesty: TOUR_HONESTY_AI,')
    lines.append('    credit: TOUR_CREDIT_AI,')
    lines.append('    scenes: [')
    for v, links, (px, py) in scenes:
        sees = short_sees(v)
        alt = f"AI-made 360° of the {v['title']} at {name}" + (f": {sees}" if sees else '')
        lines.append('      {')
        lines.append(f"        id: {ts(v['id'])},")
        lines.append(f"        title: {ts(v['title'])},")
        vid = v['id']
        lines.append(f'        image: {ts(f"./tours/{sid}/{vid}.jpg")},')
        lines.append(f'        preview: {ts(f"./tours/{sid}/{vid}-preview.jpg")},')
        y0 = START_YAW.get((sid, v['id']), (smap or {}).get('startYaw', {}).get(v['id'], 0))
        lines.append(f'        yaw: {y0},')
        lines.append('        pitch: -2,')
        lines.append(f'        alt: {ts(alt)},')
        lines.append(f'        plan: {{ x: {px:.1f}, y: {py:.1f}, yawOffset: {yaw_offset} }},')
        lines.append('        hotspots: [')
        for oid, otitle, yaw, pitch in links:
            lines.append(f"          {{ id: {ts('to-' + oid)}, kind: 'scene', target: {ts(oid)}, label: {ts(otitle)}, yaw: {yaw}, pitch: {pitch} }},")
        lines.append('        ],')
        lines.append('      },')
    lines.append('    ],')
    # Plan: the building shapes (drawn under the pins) and the spots in map order.
    lines.append('    plan: {')
    if shapes_m:
        lines.append('      shapes: [')
        for kind, pts in shapes_m:
            bx = [to_box(x, y) for x, y in pts]
            if kind == 'tree':
                lines.append(f"        {{ kind: 'tree', points: [{', '.join(f'[{x:.1f}, {y:.1f}]' for x, y in bx)}] }},")
                continue
            closed = kind not in ('edge', 'wall', 'opening')
            d = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in bx) + (' Z' if closed else '')
            lines.append(f"        {{ kind: {ts(kind)}, d: {ts(d)} }},")
        lines.append('      ],')
    lines.append('      rooms: [')
    for v, _, _ in scenes:
        lines.append(f"        {{ sceneId: {ts(v['id'])}, label: {ts(v['title'])} }},")
    lines.append('      ],')
    lines.append('    },')
    # 3D dollhouse made from the space's own to-scale model (scripts/space-models/<id>.json).
    mdl_path = os.path.join(REPO, 'scripts', 'space-models', f'{sid}.json')
    if os.path.exists(mdl_path):
        mdl = json.load(open(mdl_path, encoding='utf-8'))
        if os.path.exists(os.path.join(REPO, 'public', mdl['src'].lstrip('./'))):
            spots = ', '.join(f'{ts(k)}: {ts(v)}' for k, v in mdl.get('spots', {}).items())
            lines.append(f"    model: {{ src: {ts(mdl['src'])}, alt: {ts(mdl['alt'])}, ownSpace: true{', orbit: ' + ts(mdl['orbit']) if mdl.get('orbit') else ''}, spots: {{ {spots} }} }},")
    lines.append('    guided: [')
    for v, _, _ in scenes:
        cap = CAPTIONS.get(sid, {}).get(v['id']) or (smap or {})['captions'][v['id']]
        y0 = START_YAW.get((sid, v['id']), (smap or {}).get('startYaw', {}).get(v['id'], 0))
        lines.append(f"      {{ scene: {ts(v['id'])}, yaw: {y0}, pitch: -2, caption: {ts(cap)}, holdMs: 2600 }},")
        lines.append(f"      {{ scene: {ts(v['id'])}, yaw: {wrap(y0 + 120):.0f}, pitch: -2, caption: 'Drag to look around. Pinch to zoom in.', holdMs: 1800 }},")
    lines.append('    ],')
    lines.append('  },')
    tours.append('\n'.join(lines))
    print(sid, len(vps), 'scenes')

header = '''/**
 * GENERATED by scripts/build-space-tours.py from the approved photoreal 360s of each sample space
 * (Drive: 04 Product/Space photos/<n> <Name> (<space-id>)/360 build). Do not edit by hand: change
 * the plan JSON or the script and run it again.
 *
 * Every 360 is AI-made (free Gemini, guided by a to-scale 3D model of the plan) and shows a
 * fictional sample space. Baraa approved every picture on 4 Dec 2026.
 */
import type { Tour } from './tours'
import { TOUR_CREDIT_AI, TOUR_HONESTY_AI } from './tourLabels'

export const SPACE_TOURS: Tour[] = [
'''
with open(os.path.join(REPO, 'src', 'data', 'spaceTours.generated.ts'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(header + '\n'.join(tours) + '\n]\n')
print('wrote', len(tours), 'tours')
