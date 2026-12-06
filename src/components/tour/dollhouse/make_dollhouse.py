"""
Builds public/models/warehouse-dollhouse.glb: a low-poly example "dollhouse" of the warehouse tour
(entrance yard, main floor with a stage and cocktail tables, loading bay), laid out like the SVG
floor plan in src/data/tours.ts (plan unit = 0.1 m, centred on the origin). No textures, no Draco,
so <model-viewer> needs no decoder and works offline. It is a drawn example, not a survey.

Run from the repo root:  python -I src/components/tour/dollhouse/make_dollhouse.py
Colours: brand tokens (Deep Ink, Cloud, Mint, Light Mint, Slate, Line) plus neutral floor greys.
"""
import json
import math
import os
import struct
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join('public', 'models', 'warehouse-dollhouse.glb')


def srgb(hex_):
    h = hex_.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out + [1.0]


MATERIALS = {
    'slab': ('#0B1240', 0.9),      # Deep Ink base
    'wall': ('#F5F7FC', 0.85),     # Cloud walls
    'wall_low': ('#DEE0E9', 0.85), # Line: low yard walls
    'yard': ('#CDBB94', 0.95),     # sand floor of the yard
    'main': ('#D9DCE4', 0.7),      # polished concrete
    'bay': ('#B7BDCA', 0.85),      # bay floor
    'stage': ('#0B1240', 0.6),     # Deep Ink stage
    'screen': ('#8EF7D6', 0.35),   # Light Mint glow screen
    'accent': ('#03F2AA', 0.5),    # Mint: door frame, plinth
    'table': ('#FFFFFF', 0.5),
    'car': ('#5A6488', 0.4),       # Slate cars
    'crate': ('#A8875C', 0.9),
    'post': ('#DEE0E9', 0.8),
}

meshes = {k: {'pos': [], 'nrm': [], 'idx': []} for k in MATERIALS}


def add_quad(m, a, b, c, d, n):
    base = len(m['pos'])
    for v in (a, b, c, d):
        m['pos'].append(v)
        m['nrm'].append(n)
    m['idx'] += [base, base + 1, base + 2, base, base + 2, base + 3]


def box(mat, x0, x1, y0, y1, z0, z1, bottom=False):
    m = meshes[mat]
    add_quad(m, (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (0, 1, 0))      # top
    if bottom:
        add_quad(m, (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (0, -1, 0))
    add_quad(m, (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), (0, 0, 1))      # south
    add_quad(m, (x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (0, 0, -1))     # north
    add_quad(m, (x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (1, 0, 0))      # east
    add_quad(m, (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), (-1, 0, 0))     # west


def prism(mat, cx, cz, r, y0, y1, sides=10):
    m = meshes[mat]
    pts = [(cx + r * math.cos(2 * math.pi * i / sides), cz + r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    for i in range(sides):
        (ax, az), (bx, bz) = pts[i], pts[(i + 1) % sides]
        mx, mz = (ax + bx) / 2 - cx, (az + bz) / 2 - cz
        ln = math.hypot(mx, mz) or 1
        add_quad(m, (bx, y0, bz), (ax, y0, az), (ax, y1, az), (bx, y1, bz), (mx / ln, 0, mz / ln))
    base = len(m['pos'])
    m['pos'].append((cx, y1, cz))
    m['nrm'].append((0, 1, 0))
    for (px, pz) in pts:
        m['pos'].append((px, y1, pz))
        m['nrm'].append((0, 1, 0))
    for i in range(sides):
        m['idx'] += [base, base + 1 + (i + 1) % sides, base + 1 + i]


def table(cx, cz):
    prism('table', cx, cz, 0.08, 0.02, 1.0, 8)       # stem
    prism('table', cx, cz, 0.38, 1.0, 1.05, 12)      # top
    prism('table', cx, cz, 0.28, 0.0, 0.03, 10)      # foot


def P(u):
    """Plan units (0.1 m) to metres, centred: plan x 0..320 → -16..16, plan y 0..200 → -10..10."""
    return u / 10


X = lambda px: P(px) - 16
Z = lambda py: P(py) - 10

H, T, LOW = 2.4, 0.2, 0.9
x_w, x_m, x_b, x_e = X(12), X(112), X(248), X(308)
z_n, z_s = Z(30), Z(170)

# Base slab and floors
box('slab', x_w - 0.6, x_e + 0.6, -0.25, 0.0, z_n - 0.6, z_s + 0.6, bottom=True)
box('yard', x_w, x_m, 0.0, 0.03, z_n, z_s)
box('main', x_m, x_b, 0.0, 0.03, z_n, z_s)
box('bay', x_b, x_e, 0.0, 0.03, z_n, z_s)

# Yard: open sides with low walls and posts (a covered drive-in yard)
for z0, z1 in ((z_n - T, z_n), (z_s, z_s + T)):
    box('wall_low', x_w, x_m, 0, LOW, z0, z1)
for i in range(4):
    px = x_w + 0.2 + i * (x_m - x_w - 0.4) / 3
    for pz in (z_n - T, z_s):
        box('post', px - 0.18, px + 0.18, 0, H, pz, pz + T)

# Main floor and bay: full walls on the long sides
for z0, z1 in ((z_n - T, z_n), (z_s, z_s + T)):
    box('wall', x_m, x_e + T, 0, H, z0, z1)

# Walls with door gaps (plan doors: yard→main z 88..112, main→bay z 84..116, roller door z 76..124)
def wall_x(x, gap0, gap1):
    box('wall', x - T / 2, x + T / 2, 0, H, z_n - T, Z(gap0))
    box('wall', x - T / 2, x + T / 2, 0, H, Z(gap1), z_s + T)


wall_x(x_m, 88, 112)
wall_x(x_b, 84, 116)
box('wall', x_e, x_e + T, 0, H, z_n - T, Z(76))
box('wall', x_e, x_e + T, 0, H, Z(124), z_s + T)
# Mint frame round the roller door
box('accent', x_e - 0.02, x_e + T + 0.02, H - 0.15, H, Z(76), Z(124))

# Main floor: stage on the north wall (the AI set-up idea), screen, plinth, cocktail tables
sx0, sx1 = X(122), X(184)
box('stage', sx0, sx1, 0.03, 0.5, z_n, z_n + 2.2)
box('screen', sx0 + 0.6, sx1 - 0.6, 0.6, 2.3, z_n + 0.02, z_n + 0.12)
prism('accent', (sx0 + sx1) / 2, z_n + 3.4, 0.35, 0.03, 0.9, 12)
for tx in (X(200), X(226)):
    for tz in (Z(64), Z(100), Z(136)):
        table(tx, tz)
for tx in (X(140), X(168)):
    table(tx, Z(150))

# Yard: three parked cars (simple blocks)
for i, cz in enumerate((Z(52), Z(80), Z(148))):
    cx = X(50)
    box('car', cx - 2.1, cx + 2.1, 0.15, 0.85, cz - 0.9, cz + 0.9)
    box('car', cx - 1.2, cx + 0.9, 0.85, 1.35, cz - 0.8, cz + 0.8)

# Bay: crates of stage gear
for (cx, cz, s) in ((X(262), Z(44), 1.0), (X(274), Z(44), 0.8), (X(262), Z(156), 0.9), (X(290), Z(160), 0.7)):
    box('crate', cx - s / 2, cx + s / 2, 0.03, 0.03 + s, cz - s / 2, cz + s / 2)


# ---- Write the GLB -------------------------------------------------------------------------
bin_parts = []
accessors, views, gltf_meshes, materials, nodes = [], [], [], [], []
offset = 0


def push(data, target):
    global offset
    pad = (-len(data)) % 4
    data += b'\x00' * pad
    views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data) - pad, 'target': target})
    bin_parts.append(data)
    offset += len(data)
    return len(views) - 1


for name, (hex_, rough) in MATERIALS.items():
    m = meshes[name]
    if not m['idx']:
        continue
    materials.append({'name': name, 'pbrMetallicRoughness': {'baseColorFactor': srgb(hex_), 'metallicFactor': 0.0, 'roughnessFactor': rough}})
    pos = b''.join(struct.pack('<3f', *v) for v in m['pos'])
    nrm = b''.join(struct.pack('<3f', *v) for v in m['nrm'])
    big = len(m['pos']) > 65535
    idx = b''.join(struct.pack('<I' if big else '<H', i) for i in m['idx'])
    xs = [v[0] for v in m['pos']]; ys = [v[1] for v in m['pos']]; zs = [v[2] for v in m['pos']]
    vp = push(pos, 34962)
    vn = push(nrm, 34962)
    vi = push(idx, 34963)
    accessors.append({'bufferView': vp, 'componentType': 5126, 'count': len(m['pos']), 'type': 'VEC3', 'min': [min(xs), min(ys), min(zs)], 'max': [max(xs), max(ys), max(zs)]})
    accessors.append({'bufferView': vn, 'componentType': 5126, 'count': len(m['nrm']), 'type': 'VEC3'})
    accessors.append({'bufferView': vi, 'componentType': 5125 if big else 5123, 'count': len(m['idx']), 'type': 'SCALAR'})
    a = len(accessors)
    gltf_meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': a - 3, 'NORMAL': a - 2}, 'indices': a - 1, 'material': len(materials) - 1}]})
    nodes.append({'name': name, 'mesh': len(gltf_meshes) - 1})

binary = b''.join(bin_parts)
gltf = {
    'asset': {'version': '2.0', 'generator': 'Masa7a make_dollhouse.py', 'copyright': 'Masa7a example model (drawn, not a survey)'},
    'scene': 0,
    'scenes': [{'name': 'Warehouse dollhouse (example)', 'nodes': list(range(len(nodes)))}],
    'nodes': nodes,
    'meshes': gltf_meshes,
    'materials': materials,
    'accessors': accessors,
    'bufferViews': views,
    'buffers': [{'byteLength': len(binary)}],
}
js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(binary))
glb += struct.pack('<I4s', len(js), b'JSON') + js
glb += struct.pack('<I4s', len(binary), b'BIN\x00') + binary
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'wb') as f:
    f.write(glb)
print(OUT, len(glb), 'bytes')
# Hotspot positions for Dollhouse.tsx (metres, model space)
print('yard', round((x_w + x_m) / 2, 2), 'main', round((x_m + x_b) / 2, 2), 'bay', round((x_b + x_e) / 2, 2))
