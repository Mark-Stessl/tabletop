# Stadtgold centre city, realistic edition. Run in Blender (assets/props.blend): builds collection
# "city" and exports client/src/scene/stadtgold/models/city.glb, plus cityColliders.ts (dice) and
# cityLife.ts (traffic and pedestrian routes).
#
# Unlike the old diorama (assets/city.py, whose layout helpers this script reuses) every surface has a
# material with a real texture in the game: each mesh here is one material ("city_m_<key>"), UV-mapped
# in world units so facades show their windows storey by storey and bay by bay, roofs their tiles,
# roads their asphalt. Vertex colours only tint (plaster shades, roof colours, car paint).
#
# Districts (Blender x right, y away from the players; three z = -y):
#  - centre: the park with the big piggy bank on its fountain plinth, inside the ring road
#  - back right: downtown, glass and stone office towers in a street grid, one landmark tower
#  - back left: the old town, closed rows of plastered and brick apartment houses with shops round the
#    market square (chance deck), the church
#  - front left: the harbour basin with quays, warehouses, container cranes, containers, a ship, the
#    pier with the Ferris wheel and a lighthouse
#  - front right: the stadium, villas with gardens and pools, the beach square (community deck)
import bpy, bmesh, math, random, os
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
_src = open(os.path.join(ROOT, 'city.py'), encoding='utf8').read()
exec(_src.split('# =================================================================== ground')[0])  # P, lin, B, layout, occupancy
OUT_GLB = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'city.glb')
OUT_TS = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'cityColliders.ts')
OUT_LIFE = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'cityLife.ts')
rng = random.Random(23)
WHITE = (1.0, 1.0, 1.0, 1.0)
ST = 0.16   # storey height
GF = ST     # ground floor (shops)

# ------------------------------------------------------------------ material builders
# key -> (u tile size, v tile size): one texture repeat covers this many units (see SgCity materials)
UV = {
    'plaster': (0.88, 1.28), 'brick': (0.88, 1.28), 'stone': (0.88, 1.28), 'office': (0.64, 0.8), 'office2': (0.64, 0.8),
    'shop': (0.64, ST), 'roof': (0.3, 0.3), 'flatroof': (0.6, 0.6), 'concrete': (0.5, 0.5), 'asphalt': (0.8, 0.8),
    'sidewalk': (0.32, 0.32), 'plaza': (0.4, 0.4), 'grass': (0.7, 0.7), 'sand': (0.6, 0.6), 'leaf': (0.25, 0.25),
    'bark': (0.1, 0.1), 'wood': (0.3, 0.3), 'container': (0.25, 0.12), 'seats': (0.12, 0.06),
    'metal': None, 'glass': None, 'lit': None, 'paint': None,
}
MB = {}
FRAME = [None]

def m(key):
    bl = MB.get(key)
    if bl is None:
        bl = MB[key] = B()
    bl.M = FRAME[0]
    return bl

def frame(x=None, y=0.0, rz=0.0):
    FRAME[0] = None if x is None else Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')

def box(key, x, y, z, w, d, h, c=WHITE, rz=0.0):
    m(key).box(x, y, z, w, d, h, c, rz)

def cyl(key, x, y, z, r, h, c=WHITE, seg=16, r2=None, axis='z'):
    m(key).cyl(x, y, z, r, h, c, seg=seg, r2=r2, axis=axis)

def sph(key, x, y, z, r, c=WHITE, sz=1.0, seg=8):
    m(key).sphere(x, y, z, r, c, sz=sz, seg=seg)

def gable(key, x, y, z, w, d, h, c=WHITE, rz=0.0, over=0.02):
    m(key).gable(x, y, z, w, d, h, c, rz=rz, over=over)

def uv_map(bl, key):
    """world-unit UVs: walls by height and run along the wall, flat faces from above"""
    su, sv = UV.get(key) or (1.0, 1.0)
    bm = bl.bm
    bm.normal_update()
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal
        if abs(n.z) > 0.6:
            # roofs that slope run their rows along the eaves
            if abs(n.z) < 0.97 and key == 'roof':
                hx, hy = -n.y, n.x
                L = math.hypot(hx, hy) or 1
                hx, hy = hx / L, hy / L
                for l in f.loops:
                    p = l.vert.co
                    l[uv].uv = ((p.x * hx + p.y * hy) / su, (p.x * -hy + p.y * hx) / sv)
            else:
                for l in f.loops:
                    p = l.vert.co
                    l[uv].uv = (p.x / su, p.y / sv)
        else:
            hx, hy = -n.y, n.x
            L = math.hypot(hx, hy) or 1
            hx, hy = hx / L, hy / L
            for l in f.loops:
                p = l.vert.co
                l[uv].uv = ((p.x * hx + p.y * hy) / su, p.z / sv)

# ------------------------------------------------------------------ tints
PLASTER = [lin(c) for c in ('#f3ead8', '#efe0c4', '#e8d3b0', '#f1dccf', '#dfe6dc', '#e6e1d6', '#f4efe6', '#e9d7bf', '#d9e1e6')]
BRICK = [lin(c) for c in ('#ffffff', '#f2e2dc', '#e8d6cc')]
ROOFC = [lin(c) for c in ('#9a5a45', '#8a4c3a', '#6e6a68', '#7d4a3a', '#5f6670', '#a0644a')]
OFFICE = [lin(c) for c in ('#ffffff', '#dfeaf2', '#e8efe9', '#f0e6d8', '#dfe3ea')]
STONE = [lin(c) for c in ('#ffffff', '#f1ebe0', '#e6e1d8')]
CARC = [lin(c) for c in ('#b8312a', '#e8e6e1', '#1f2a3a', '#7d8590', '#2d5f9a', '#3c3c3e', '#c9a24a', '#5c6e58')]
LEAF = [lin(c) for c in ('#5f8f45', '#4d7f3c', '#6f9a4a', '#567f40', '#7a9c52')]

# ------------------------------------------------------------------ props
def tree(x, y, s=1.0, conifer=False):
    cyl('bark', x, y, 0.006, 0.016 * s, 0.17 * s, seg=7, r2=0.01 * s)
    c = rng.choice(LEAF)
    if conifer:
        for k in range(4):
            cyl('leaf', x, y, (0.07 + k * 0.075) * s, (0.1 - k * 0.02) * s, (0.14 - k * 0.02) * s, c, seg=9, r2=0.0)
        top = 0.42 * s
    else:
        sph('leaf', x, y, 0.24 * s, 0.1 * s, c, seg=9)
        for k in range(6):
            a = k / 6 * math.tau + rng.uniform(-0.3, 0.3)
            r = rng.uniform(0.05, 0.075) * s
            sph('leaf', x + math.cos(a) * 0.075 * s, y + math.sin(a) * 0.075 * s, rng.uniform(0.18, 0.28) * s, r, rng.choice(LEAF), seg=8)
        sph('leaf', x, y, 0.33 * s, 0.065 * s, c, seg=8)
        top = 0.4 * s
    collide(x, y, 0.18 * s, 0.18 * s, top)

def lamp(x, y):
    cyl('metal', x, y, 0.006, 0.007, 0.22, lin('#2f3338'), seg=6)
    box('metal', x, y, 0.22, 0.05, 0.016, 0.008, lin('#2f3338'))
    box('lit', x + 0.02, y, 0.212, 0.022, 0.014, 0.008)

def bench(x, y, rz):
    frame(x, y, rz)
    box('wood', 0, 0, 0.022, 0.12, 0.035, 0.006)
    box('wood', 0, 0.016, 0.03, 0.12, 0.006, 0.03)
    for s_ in (-1, 1):
        box('metal', s_ * 0.05, 0, 0.006, 0.006, 0.035, 0.018, lin('#2f3338'))
    frame()

# ------------------------------------------------------------------ buildings
def roof_on(w, d, z, kind, c):
    if kind == 'gable':
        gable('roof', 0, 0, z, w, d, 0.07 + d * 0.25, c, over=0.012)
        return 0.07 + d * 0.25
    if kind == 'hip':
        m('roof').pyramid(0, 0, z, w + 0.02, d + 0.02, 0.05 + min(w, d) * 0.3, c)
        return 0.05 + min(w, d) * 0.3
    if kind == 'mansard':
        box('roof', 0, 0, z, w - 0.02, d - 0.02, 0.1, c)
        box('flatroof', 0, 0, z + 0.1, w - 0.1, d - 0.1, 0.004)
        return 0.1
    # flat roof with a parapet and rooftop plant
    box('flatroof', 0, 0, z, w - 0.02, d - 0.02, 0.006)
    for sx, sy, bw, bd in ((0, d / 2 - 0.006, w, 0.012), (0, -d / 2 + 0.006, w, 0.012), (w / 2 - 0.006, 0, 0.012, d), (-w / 2 + 0.006, 0, 0.012, d)):
        box('concrete', sx, sy, z, bw, bd, 0.025, lin('#d8d2c6'))
    if w > 0.25 and rng.random() < 0.7:
        box('metal', w * 0.15, d * 0.1, z, 0.08, 0.06, 0.05, lin('#9aa0a6'))
        cyl('metal', -w * 0.2, -d * 0.1, z, 0.025, 0.06, lin('#7d848b'), seg=10)
    return 0.025

def apartment(x, y, rz, w, d, floors, mat=None, shop=True, roof=None):
    """a city house, its front (local -y) on the street: shop ground floor, plastered or brick storeys,
    cornice, balconies, a pitched, mansard or flat roof"""
    mat = mat or rng.choice(('plaster', 'plaster', 'plaster', 'brick', 'stone'))
    tint = rng.choice(PLASTER if mat == 'plaster' else BRICK if mat == 'brick' else STONE)
    roof = roof or rng.choice(('gable', 'gable', 'mansard', 'flat', 'hip'))
    frame(x, y, rz)
    H = GF + floors * ST
    if shop:
        box('shop', 0, 0, 0.006, w, d, GF - 0.006, tint)
        # awning over the shop windows
        if rng.random() < 0.6:
            box('paint', 0, -d / 2 - 0.03, GF - 0.035, w * 0.8, 0.06, 0.008, rng.choice([lin(c) for c in ('#7a2f2a', '#2f4a5f', '#3f5a3a', '#6a5a3a', '#30302f')]))
    else:
        box(mat, 0, 0, 0.006, w, d, GF - 0.006, tint)
    box(mat, 0, 0, GF, w, d, floors * ST, tint)
    box('concrete', 0, 0, GF - 0.008, w + 0.012, d + 0.012, 0.014, lin('#e6e0d4'))       # string course
    box('concrete', 0, 0, H - 0.012, w + 0.02, d + 0.02, 0.018, lin('#ece6da'))          # cornice
    # balconies on the street front, every other bay column
    if mat != 'stone' and rng.random() < 0.5 and floors >= 2:
        bay = UV[mat][0] / 8
        n = int(w / bay)
        for f in range(1, floors):
            z = GF + f * ST
            for k in range(1, n, 2):
                bx = -w / 2 + (k + 0.5) * bay
                if abs(bx) > w / 2 - bay * 0.6:
                    continue
                box('concrete', bx, -d / 2 - 0.022, z - 0.006, bay * 1.1, 0.044, 0.008, lin('#e9e4da'))
                box('glass', bx, -d / 2 - 0.043, z + 0.002, bay * 1.1, 0.003, 0.04)
    rh = roof_on(w, d, H, roof, rng.choice(ROOFC))
    if roof in ('gable', 'hip') and rng.random() < 0.6:
        box('brick', w * 0.25, d * 0.15, H, 0.04, 0.04, rh + 0.05, rng.choice(BRICK))
    frame()
    collide(x, y, w, d, H + rh, rz)
    return H

def tower(x, y, w, d, h, style=None):
    """an office tower: stone or concrete podium with a shop floor, a curtain-wall or punched-window
    shaft with setbacks, a crown and rooftop plant"""
    style = style or rng.choice(('office', 'office', 'office2', 'stone'))
    tint = rng.choice(OFFICE if style != 'stone' else STONE)
    frame(x, y, 0)
    pod = GF + ST * rng.randint(1, 2)
    box('shop', 0, 0, 0.006, w + 0.04, d + 0.04, GF - 0.006, WHITE)
    box('stone', 0, 0, GF, w + 0.04, d + 0.04, pod - GF, rng.choice(STONE))
    box('flatroof', 0, 0, pod, w + 0.03, d + 0.03, 0.006)
    z = pod
    cw, cd = w, d
    steps = 1 if h < 1.4 else rng.choice((1, 2, 3))
    seg_h = (h - pod) / steps
    for k in range(steps):
        box(style, 0, 0, z, cw, cd, seg_h, tint)
        z += seg_h
        box('metal', 0, 0, z - 0.01, cw + 0.012, cd + 0.012, 0.02, lin('#c9ced4'))
        if k < steps - 1:
            box('flatroof', 0, 0, z + 0.01, cw, cd, 0.004)
            cw, cd = cw * 0.78, cd * 0.78
    # crown: fins or a stepped cap, rooftop plant
    if rng.random() < 0.5:
        for s_ in (-1, 1):
            box('metal', s_ * cw * 0.48, 0, z, 0.012, cd, 0.12, lin('#d5d9de'))
            box('metal', 0, s_ * cd * 0.48, z, cw, 0.012, 0.12, lin('#d5d9de'))
    box('metal', 0, 0, z, cw * 0.45, cd * 0.45, 0.07, lin('#9aa0a6'))
    if h > 2.0:
        cyl('metal', 0, 0, z + 0.07, 0.008, 0.3, lin('#c0c4c8'), seg=6)
        box('lit', 0, 0, z + 0.36, 0.016, 0.016, 0.016)
    frame()
    collide(x, y, w + 0.04, d + 0.04, z + 0.1)

def villa(x, y, rz):
    frame(x, y, rz)
    box('grass', 0, 0, 0.0065, 0.62, 0.56, 0.002, lin('#8fb86a'))
    box('plaster', -0.06, 0.06, 0.008, 0.36, 0.26, ST, lin('#f6f3ee'))
    box('plaster', 0.06, 0.02, 0.008 + ST, 0.3, 0.24, ST * 0.95, lin('#f2efe9'))
    box('wood', -0.06, -0.075, 0.008, 0.36, 0.006, ST * 0.9)
    box('flatroof', -0.06, 0.06, 0.008 + ST, 0.37, 0.27, 0.006)
    box('flatroof', 0.06, 0.02, 0.008 + 2 * ST - 0.01, 0.32, 0.26, 0.01)
    box('glass', 0.06, -0.102, 0.03 + ST, 0.26, 0.004, ST * 0.7)
    box('concrete', 0.12, -0.2, 0.0065, 0.26, 0.12, 0.012, lin('#e9e4da'))
    box('paint', 0.12, -0.2, 0.0185, 0.22, 0.09, 0.002, lin('#4fb8d8'))
    for k in range(5):
        box('leaf', -0.3 + k * 0.15, 0.27, 0.0065, 0.14, 0.03, 0.05, lin('#4f7f3a'))
    frame()
    tree(x + math.cos(rz) * 0.24, y + math.sin(rz) * 0.24, 1.0)
    collide(x, y, 0.42, 0.34, 2 * ST + 0.02, rz)

def car_static(x, y, a):
    frame(x, y, a)
    c = rng.choice(CARC)
    box('paint', 0, 0, 0.018, 0.15, 0.07, 0.026, c)
    box('paint', -0.01, 0, 0.044, 0.08, 0.062, 0.024, c)
    box('glass', -0.01, 0, 0.046, 0.082, 0.064, 0.018)
    for sx in (-0.047, 0.047):
        for sy in (-0.034, 0.034):
            cyl('metal', sx, sy, 0.02, 0.014, 0.012, lin('#1d1d1f'), seg=10, axis='y')
    frame()

# ================================================================== ground, streets, park
box('sidewalk', 0, 0, 0, 2 * E, 2 * E, 0.006, lin('#d9d4ca'))
for sx, sy, w, d in ((0, E - 0.04, 2 * E, 0.08), (0, -E + 0.04, 2 * E, 0.08), (E - 0.04, 0, 0.08, 2 * E), (-E + 0.04, 0, 0.08, 2 * E)):
    box('concrete', sx, sy, 0, w, d, 0.009, lin('#cfc9bd'))
# ring road with curbs and lane markings
m('sidewalk').ring(0, 0, ROAD_R0 - 0.06, ROAD_R0, 0.0084, WHITE, seg=120)
m('sidewalk').ring(0, 0, ROAD_R1, ROAD_R1 + 0.07, 0.0084, WHITE, seg=120)
m('asphalt').ring(0, 0, ROAD_R0, ROAD_R1, 0.0082, WHITE, seg=120)
for i in range(60):
    a = i / 60 * math.tau
    r = (ROAD_R0 + ROAD_R1) / 2
    box('paint', math.cos(a) * r, math.sin(a) * r, 0.0083, 0.08, 0.008, 0.0004, lin('#f4f1e8'), rz=a + math.pi / 2)

def street(x0, y0, x1, y1, hw=AVE, dash=True):
    L = math.hypot(x1 - x0, y1 - y0)
    a = math.atan2(y1 - y0, x1 - x0)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    box('sidewalk', mx, my, 0.0080, L, 2 * hw + 0.12, 0.0004, rz=a)
    box('asphalt', mx, my, 0.0081, L, 2 * hw, 0.0004, rz=a)
    if dash:
        s = 0.15
        while s < L - 0.1:
            box('paint', x0 + math.cos(a) * s, y0 + math.sin(a) * s, 0.0083, 0.1, 0.008, 0.0004, lin('#f4f1e8'), rz=a)
            s += 0.24

for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    street(ca * (ROAD_R1 - 0.02), sa * (ROAD_R1 - 0.02), ca * LIMIT, sa * LIMIT)
    # zebra crossing where the avenue meets the ring
    for j in range(7):
        o = -AVE + 0.03 + j * (2 * AVE - 0.06) / 6
        box('paint', ca * (ROAD_R1 + 0.12) - sa * o, sa * (ROAD_R1 + 0.12) + ca * o, 0.0084, 0.07 if k % 2 == 0 else 0.022, 0.022 if k % 2 == 0 else 0.07, 0.0004, lin('#f4f1e8'))
DT_ST = (1.52, 2.78)
DT_HW = 0.11
for v in DT_ST:
    y0 = math.sqrt(max(0.0, (ROAD_R1 - 0.02) ** 2 - v * v)) if v < ROAD_R1 else AVE
    street(v, max(AVE, y0), v, LIMIT, DT_HW)
    street(max(AVE, y0), v, LIMIT, v, DT_HW)

# park: lawn, paths, trees, benches, the fountain plinth for the piggy bank
m('grass').disc(0, 0, PARK_R, 0.0072, WHITE, seg=96)
m('plaza').ring(0, 0, 0.9, 1.04, 0.0078, WHITE, seg=72)
for rz in (0, math.pi / 2):
    box('plaza', 0, 0, 0.0074, 2 * PARK_R - 0.05, 0.2, 0.0004, rz=rz)
cyl('stone', 0, 0, 0.007, 0.86, 0.03, lin('#d8d2c4'), seg=64)
cyl('stone', 0, 0, 0.037, 0.8, 0.04, WHITE, seg=64)
cyl('stone', 0, 0, 0.07, 0.62, 0.05, WHITE, seg=56)
cyl('metal', 0, 0, 0.12, 0.6, 0.012, lin('#c9a24a'), seg=56)
for k in range(8):
    a = (k + 0.5) / 8 * math.tau
    cyl('stone', math.cos(a) * 0.7, math.sin(a) * 0.7, 0.07, 0.025, 0.06, WHITE, seg=8)
collide(0, 0, 1.7, 1.7, 0.13)
for (fx, fy), c in zip(((0.92, 0.92), (-0.92, 0.92), (-0.92, -0.92), (0.92, -0.92)), ('#d75a8a', '#e8c04a', '#9d7cc8', '#d2463a')):
    m('grass').disc(fx, fy, 0.2, 0.0079, lin('#6c9c48'), seg=24)
    for k in range(9):
        a = k / 9 * math.tau
        sph('leaf', fx + math.cos(a) * 0.12, fy + math.sin(a) * 0.12, 0.018, 0.026, lin(c), sz=0.7, seg=6)
for k in range(4):
    for da in (-0.3, 0.3):
        a = k * math.pi / 2 + math.pi / 4 + da
        bench(math.cos(a) * 1.1, math.sin(a) * 1.1, a + math.pi / 2)
for i in range(22):
    a = (i + 0.5) / 22 * math.tau
    if min(abs(((a + math.pi / 4) % (math.pi / 2)) - math.pi / 4), 9) < 0.13:
        continue
    tree(math.cos(a) * (1.55 + rng.uniform(-0.04, 0.06)), math.sin(a) * (1.55 + rng.uniform(-0.04, 0.06)), rng.uniform(1.2, 1.5), conifer=i % 5 == 0)
for k in range(8):
    a = k / 8 * math.tau + 0.2
    lamp(math.cos(a) * 1.08, math.sin(a) * 1.08)

# ================================================================== the deck squares
for k in range(2):
    hl, hw = PL_OUT[k]
    if k == 1:
        m('sand').poly(plaza_rect(k, hl, hw), 0.0076, WHITE)
    hl, hw = PL_IN[k]
    m('concrete').poly(plaza_rect(k, hl + 0.05, hw + 0.05), 0.0077, lin('#cfc8b8'))
    m('plaza').poly(plaza_rect(k, hl, hw), 0.0079, WHITE if k == 0 else lin('#efe6d6'))
    for su in (-1, 1):
        for sv in (-1, 0, 1):
            p = plaza_pt(k, su * (hl - 0.05), sv * (hw - 0.05))
            if inside(p):
                lamp(*p)
# beach umbrellas and palms round the community square
for i in range(14):
    u, v = rng.uniform(-1.3, 1.3), rng.choice((-1, 1)) * rng.uniform(0.95, 1.1)
    p = plaza_pt(1, u, v)
    if not inside(p, 0.1):
        continue
    cyl('metal', p[0], p[1], 0.008, 0.004, 0.12, lin('#e8e6e1'), seg=5)
    cyl('paint', p[0], p[1], 0.11, 0.07, 0.03, rng.choice([lin(c) for c in ('#d2463a', '#2d5f9a', '#f2c14e', '#ffffff', '#3f8a55')]), seg=10, r2=0.004)
    box('paint', p[0] + 0.05, p[1], 0.008, 0.12, 0.04, 0.012, lin('#f4f1e8'))

# ================================================================== downtown (back right)
cells_x = [(AVE + 0.13, DT_ST[0] - DT_HW - 0.08), (DT_ST[0] + DT_HW + 0.08, DT_ST[1] - DT_HW - 0.08), (DT_ST[1] + DT_HW + 0.08, LIMIT - 0.04)]
for (x0, x1) in cells_x:
    for (y0, y1) in cells_x:
        cw, ch = x1 - x0, y1 - y0
        nx = max(1, round(cw / 0.5))
        ny = max(1, round(ch / 0.5))
        for i in range(nx):
            for j in range(ny):
                bx0, bx1 = x0 + cw * i / nx, x0 + cw * (i + 1) / nx
                by0, by1 = y0 + ch * j / ny, y0 + ch * (j + 1) / ny
                w, d = bx1 - bx0 - 0.06, by1 - by0 - 0.06
                cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
                if w < 0.25 or d < 0.25 or not fits(cx, cy, w, d):
                    continue
                claim(cx, cy, w, d)
                r = math.hypot(cx, cy)
                # tallest in the middle of downtown, lower towards the ring and the edge
                h = 1.0 + 2.2 * math.exp(-((cx - 2.3) ** 2 + (cy - 2.3) ** 2) / 1.6) + rng.uniform(-0.25, 0.35)
                tower(cx, cy, w - 0.04, d - 0.04, max(0.7, h))
# the landmark tower
frame(3.42, 3.42, 0)
box('stone', 0, 0, 0.006, 0.5, 0.5, 0.3, WHITE)
for k, (s_, hh) in enumerate(((0.4, 1.4), (0.32, 1.0), (0.24, 0.7))):
    z0 = 0.3 + sum(x[1] for x in ((0.4, 1.4), (0.32, 1.0), (0.24, 0.7))[:k])
    box('office', 0, 0, z0, s_, s_, hh, lin('#f0e2c8'))
    box('metal', 0, 0, z0 + hh - 0.01, s_ + 0.02, s_ + 0.02, 0.025, lin('#d9b45a'))
cyl('metal', 0, 0, 3.4, 0.05, 0.5, lin('#d9b45a'), seg=12, r2=0.004)
box('lit', 0, 0, 3.88, 0.02, 0.02, 0.02)
frame()
collide(3.42, 3.42, 0.5, 0.5, 3.9)

# ================================================================== old town (back left) and the rest of the rows
def row(ax, ay, bx, by, face, floors, mats=None, shop=0.8, depth=(0.34, 0.5)):
    """a closed row of houses along the line a-b, fronts towards `face`"""
    L = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / L, (by - ay) / L
    t = 0.0
    while t < L - 0.2:
        w = min(rng.uniform(0.26, 0.42), L - t)
        d = rng.uniform(*depth)
        cx, cy = ax + ux * (t + w / 2), ay + uy * (t + w / 2)
        rz = face(cx, cy)
        nx, ny = math.sin(rz), -math.cos(rz)
        hx, hy = cx - nx * d / 2, cy - ny * d / 2
        if fits(hx, hy, w - 0.01, d, rz):
            claim(hx, hy, w, d, rz)
            apartment(hx, hy, rz, w - 0.004, d, rng.randint(*floors), rng.choice(mats) if mats else None, rng.random() < shop)
        t += w

def toward(px, py):
    return lambda x, y: math.atan2(px - x, -(py - y))

# rows round the ring road, facing the park (stepped by angle: one house after the other)
a = 0.0
r = ROAD_R1 + 0.11
while a < math.tau - 0.05:
    w = rng.uniform(0.24, 0.36)
    d = rng.uniform(0.3, 0.42)
    am = a + w / r / 2
    rz = math.atan2(-math.cos(am), math.sin(am))  # front towards the park
    hx, hy = math.cos(am) * (r + d / 2), math.sin(am) * (r + d / 2)
    if fits(hx, hy, w - 0.01, d, rz):
        claim(hx, hy, w, d, rz)
        apartment(hx, hy, rz, w - 0.004, d, rng.randint(3, 5), shop=True)
    a += w / r
# rows round the market square, facing it
hl, hw = PL_OUT[0]
pts = plaza_rect(0, hl + 0.06, hw + 0.06)
for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
    row(ax, ay, bx, by, toward(*DECKS[0]), (3, 4), mats=('plaster', 'brick'))
# the church on the old town square's far side
frame(-1.12, 3.45, 0)
box('stone', 0, 0, 0.006, 0.36, 0.7, 0.42, lin('#e9e1d0'))
gable('roof', 0, 0, 0.426, 0.36, 0.7, 0.2, lin('#6e6a68'), rz=0, over=0.015)
box('stone', 0, -0.42, 0.006, 0.2, 0.2, 0.95, lin('#e9e1d0'))
m('roof').pyramid(0, -0.42, 0.956, 0.22, 0.22, 0.45, lin('#6f9a88'))
box('lit', 0, -0.521, 0.72, 0.06, 0.004, 0.06)
frame()
collide(-1.12, 3.45, 0.36, 0.9, 1.4)
claim(-1.12, 3.45, 0.4, 1.0)

# ================================================================== stadium (front right)
SX, SY = 3.1, -0.9
frame(SX, SY, 0)
# outer wall in segments (open bowl), stepped seat tiers inside, the pitch with its lines
NSEG = 36
for i in range(NSEG):
    a = (i + 0.5) / NSEG * math.tau
    box('concrete', math.cos(a) * 0.81, math.sin(a) * 0.81, 0.006, 0.15, 0.03, 0.3, lin('#dcd6ca'), rz=a + math.pi / 2)
m('concrete').ring(0, 0, 0.79, 0.84, 0.306, lin('#ece7dd'), seg=NSEG)
for k in range(7):
    r0 = 0.5 + k * 0.042
    z = 0.03 + k * 0.038
    m('seats').ring(0, 0, r0, r0 + 0.044, z, lin('#b8312a') if k % 3 else lin('#e8e6e1'), seg=NSEG)
    m('concrete').ring(0, 0, r0, r0 + 0.006, z - 0.019, lin('#cfc9bd'), seg=NSEG)
m('grass').disc(0, 0, 0.5, 0.012, lin('#5f9a45'), seg=40)
box('paint', 0, 0, 0.013, 0.62, 0.004, 0.0005, WHITE)
m('paint').ring(0, 0, 0.08, 0.09, 0.0135, WHITE, seg=24)
for k in range(4):
    a = k / 4 * math.tau + math.pi / 4
    cyl('metal', math.cos(a) * 0.86, math.sin(a) * 0.86, 0.006, 0.012, 0.7, lin('#c9ced4'), seg=6)
    box('lit', math.cos(a) * 0.84, math.sin(a) * 0.84, 0.7, 0.12, 0.03, 0.06, rz=a + math.pi / 2)
frame()
collide(SX, SY, 1.64, 1.64, 0.32)
claim(SX, SY, 1.8, 1.8)

# city blocks in the three outer quarters: local streets every ~1 unit, each block closed by a row of
# houses along its streets (fronts outwards), trees in the courtyard
LINES = [AVE + 0.06, 1.28, 2.34, 3.38, LIMIT - 0.02]
LS = 0.075  # half width of a local street
def local_street(x0, y0, x1, y1):
    L = math.hypot(x1 - x0, y1 - y0)
    n = max(1, int(L / 0.18))
    for i in range(n):
        ax, ay = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
        bx, by = x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * (i + 1) / n
        mx, my = (ax + bx) / 2, (ay + by) / 2
        if math.hypot(mx, my) < ROAD_R1 + 0.05 or in_plaza(mx, my, 0.02) or in_water(mx, my, 0.1) or not inside((mx, my), 0.0):
            continue
        a = math.atan2(by - ay, bx - ax)
        box('sidewalk', mx, my, 0.0080, L / n + 0.002, 2 * LS + 0.08, 0.0004, rz=a)
        box('asphalt', mx, my, 0.0081, L / n + 0.002, 2 * LS, 0.0004, rz=a)
        if i % 2 == 0:
            box('paint', mx, my, 0.0083, L / n * 0.5, 0.007, 0.0004, lin('#f4f1e8'), rz=a)

for qx, qy in ((-1, 1), (-1, -1), (1, -1)):
    for v in LINES[1:-1]:
        local_street(qx * v, qy * (AVE + 0.06), qx * v, qy * (LIMIT - 0.02))
        local_street(qx * (AVE + 0.06), qy * v, qx * (LIMIT - 0.02), qy * v)
    for i in range(len(LINES) - 1):
        for j in range(len(LINES) - 1):
            x0 = LINES[i] + (0.08 if i == 0 else LS + 0.04)
            x1 = LINES[i + 1] - (LS + 0.04 if i + 1 < len(LINES) - 1 else 0.02)
            y0 = LINES[j] + (0.08 if j == 0 else LS + 0.04)
            y1 = LINES[j + 1] - (LS + 0.04 if j + 1 < len(LINES) - 1 else 0.02)
            X0, X1 = sorted((qx * x0, qx * x1))
            Y0, Y1 = sorted((qy * y0, qy * y1))
            cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
            low = qx > 0  # the villa quarter is lower
            floors = (2, 3) if low else (3, 6)
            # four sides, each front facing away from the block centre
            for (ax, ay, bx, by) in ((X0, Y0, X1, Y0), (X1, Y0, X1, Y1), (X1, Y1, X0, Y1), (X0, Y1, X0, Y0)):
                mxs, mys = (ax + bx) / 2, (ay + by) / 2
                fx, fy = mxs - cx, mys - cy
                if abs(fx) > abs(fy):
                    fx, fy = math.copysign(1, fx), 0.0
                else:
                    fx, fy = 0.0, math.copysign(1, fy)
                rz = math.atan2(fx, -fy)
                # the line is the street front; houses go inwards from it
                row(ax, ay, bx, by, lambda x, y, rz=rz: rz, floors, shop=0.3 if low else 0.6)
            # courtyard trees
            for k in range(3):
                tx, ty = rng.uniform(X0 + 0.3, X1 - 0.3) if X1 - X0 > 0.6 else cx, rng.uniform(Y0 + 0.3, Y1 - 0.3) if Y1 - Y0 > 0.6 else cy
                if fits(tx, ty, 0.16, 0.16):
                    claim(tx, ty, 0.16, 0.16)
                    tree(tx, ty, rng.uniform(0.9, 1.2))
# infill: wherever a gap is left between the rows, more houses (turned square to the streets)
for i in range(900):
    x, y = rng.uniform(-3.95, 3.95), rng.uniform(-3.95, 3.95)
    if x > 0 and y > 0:
        continue
    w, d = rng.uniform(0.22, 0.34), rng.uniform(0.24, 0.36)
    rz = rng.choice((0, math.pi / 2, math.pi, -math.pi / 2))
    if math.hypot(x, y) < 3.0:
        rz = round(math.atan2(-x, y) / (math.pi / 2)) * (math.pi / 2)
    if fits(x, y, w, d, rz):
        claim(x, y, w, d, rz)
        apartment(x, y, rz, w, d, rng.randint(2, 3) if (x > 0 and y < 0) else rng.randint(3, 5), shop=rng.random() < 0.3)

# villas wherever the front-right quarter still has room
for i in range(160):
    x, y = rng.uniform(0.4, 3.9), rng.uniform(-3.9, -0.4)
    rz = rng.choice((0, math.pi / 2, math.pi, -math.pi / 2))
    if fits(x, y, 0.62, 0.58, rz):
        claim(x, y, 0.62, 0.58, rz)
        villa(x, y, rz)

# ================================================================== harbour (front left)
WATER = B()
WATER.poly(basin_outline(), 0.0066, lin('#2f6f8f'))
# quay walls
outline = basin_outline(-0.04)
for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1]):
    L = math.hypot(bx - ax, by - ay)
    if L < 1e-4:
        continue
    box('concrete', (ax + bx) / 2, (ay + by) / 2, 0.0, L + 0.01, 0.06, 0.012, lin('#bdb7aa'), rz=math.atan2(by - ay, bx - ax))
# container cranes on the inner quay, stacks of containers
for i, cx in enumerate((-2.0, -2.6)):
    frame(cx, -1.42, 0)
    for sx in (-0.12, 0.12):
        for sy in (-0.1, 0.1):
            box('metal', sx, sy, 0.0, 0.025, 0.025, 0.75, lin('#c23a2e'))
    box('metal', 0, -0.25, 0.75, 0.05, 0.9, 0.06, lin('#c23a2e'))
    box('metal', 0, 0.05, 0.81, 0.18, 0.16, 0.1, lin('#e8e6e1'))
    box('glass', 0, -0.06, 0.82, 0.12, 0.004, 0.06)
    frame()
    collide(cx, -1.42, 0.3, 0.3, 0.9)
for j in range(3):
    for i in range(5):
        x, y = -3.75 + i * 0.36, -1.0 + j * 0.0
        if not fits(x, -1.12, 0.3, 0.1):
            continue
        for lvl in range(rng.randint(1, 3)):
            box('container', x, -1.12 + (j - 1) * 0.0, 0.008 + lvl * 0.07, 0.3, 0.1, 0.07, rng.choice([lin(c) for c in ('#b8452e', '#2d5f9a', '#3f7a4a', '#c9a24a', '#7d8590', '#e8e6e1')]))
# warehouses with saw-tooth roofs on the outer quays
for cx, cy, rz in ((-3.55, -1.9, math.pi / 2), (-3.55, -2.6, math.pi / 2), (-1.95, -3.62, 0), (-2.65, -3.62, 0)):
    if not fits(cx, cy, 0.6, 0.36, rz):
        continue
    claim(cx, cy, 0.6, 0.36, rz)
    frame(cx, cy, rz)
    box('brick', 0, 0, 0.006, 0.6, 0.36, 0.24, rng.choice(BRICK))
    for k in range(4):
        gable('roof', -0.225 + k * 0.15, 0, 0.246, 0.15, 0.36, 0.07, lin('#7d848b'), rz=math.pi / 2, over=0.0)
    frame()
    collide(cx, cy, 0.6, 0.36, 0.32, rz)
# the ship
frame(-2.75, -2.55, 0.25)
m('paint').box(0, 0, 0.0, 1.1, 0.24, 0.07, lin('#1f2a3a'))
m('paint').box(0.1, 0, 0.07, 0.8, 0.22, 0.012, lin('#b8312a'))
for k in range(3):
    box('plaster', 0.05 - k * 0.06, 0, 0.082 + k * 0.07, 0.6 - k * 0.15, 0.2, 0.07, lin('#f4f1ec'))
    box('glass', 0.05 - k * 0.06, -0.101, 0.1 + k * 0.07, 0.56 - k * 0.15, 0.003, 0.03)
cyl('paint', -0.15, 0, 0.29, 0.04, 0.12, lin('#b8312a'), seg=12)
frame()
collide(-2.75, -2.55, 1.1, 0.24, 0.4, 0.25)
# the pier with the Ferris wheel and the lighthouse
box('wood', -3.0, -3.25, 0.006, 0.8, 0.22, 0.012, rz=0.0)
wheel = B()
WX, WY, WH_ = -2.6, -3.25, 0.62
for i in range(24):
    a0, a1 = i / 24 * math.tau, (i + 1) / 24 * math.tau
    for r in (0.5, 0.47):
        x0, z0, x1, z1 = math.cos(a0) * r, math.sin(a0) * r, math.cos(a1) * r, math.sin(a1) * r
        L = math.hypot(x1 - x0, z1 - z0)
        wheel.M = Matrix.Translation(((x0 + x1) / 2, 0, (z0 + z1) / 2)) @ Matrix.Rotation(-math.atan2(z1 - z0, x1 - x0), 4, 'Y')
        wheel.box(0, 0, -0.006, L, 0.012 if r > 0.49 else 0.008, 0.012, lin('#e8e6e1'))
for i in range(12):
    a = i / 12 * math.tau
    wheel.M = Matrix.Rotation(-a, 4, 'Y')
    wheel.box(0.25, 0, -0.004, 0.5, 0.006, 0.008, lin('#c9ced4'))
    wheel.M = Matrix.Translation((math.cos(a) * 0.5, 0, math.sin(a) * 0.5 - 0.06))
    wheel.box(0, 0, 0, 0.07, 0.05, 0.06, lin(('#d2463a', '#2d5f9a', '#f2c14e', '#3f8a55')[i % 4]))
wheel.M = None
for s_ in (-1, 1):
    frame(WX, WY + s_ * 0.05, 0)
    for sx in (-1, 1):
        box('metal', sx * 0.17, 0, 0.006, 0.02, 0.02, WH_ + 0.03, lin('#c9ced4'))
frame()
collide(WX, WY, 1.1, 0.2, 1.15)
frame(-3.72, -3.7, 0)
cyl('stone', 0, 0, 0.006, 0.07, 0.5, WHITE, seg=14, r2=0.05)
for k in range(3):
    cyl('paint', 0, 0, 0.1 + k * 0.14, 0.068 - k * 0.006, 0.05, lin('#c23a2e'), seg=14)
cyl('glass', 0, 0, 0.5, 0.045, 0.06, seg=12)
box('lit', 0, 0, 0.51, 0.04, 0.04, 0.04)
m('roof').pyramid(0, 0, 0.56, 0.1, 0.1, 0.07, lin('#c23a2e'))
frame()
collide(-3.72, -3.7, 0.16, 0.16, 0.65)

# trees along the avenues where there is room
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    s = ROAD_R1 + 0.35
    while s < LIMIT - 0.15:
        for side in (-1, 1):
            o = side * (AVE + 0.0)
            x, y = ca * s - sa * o, sa * s + ca * o
            lamp(x, y) if int(s * 10) % 3 == 0 else None
        s += 0.5
# parked cars along the avenues
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    s = ROAD_R1 + 0.4
    while s < LIMIT - 0.2:
        if rng.random() < 0.5:
            side = rng.choice((-1, 1))
            o = side * (AVE - 0.045)
            car_static(ca * s - sa * o, sa * s + ca * o, a)
        s += 0.36

# ================================================================== moving cars and people (models)
CB, CD = B(), B()
CB.box(0, 0, 0.016, 0.16, 0.072, 0.028, WHITE)
CB.box(-0.012, 0, 0.044, 0.088, 0.064, 0.026, WHITE)
CD.box(-0.012, 0, 0.046, 0.09, 0.066, 0.02, lin('#25303c'))
for sx in (-0.05, 0.05):
    for sy in (-0.035, 0.035):
        CD.cyl(sx, sy, 0.016, 0.016, 0.014, lin('#1d1d1f'), seg=10, axis='y')
for sy in (-0.025, 0.025):
    CD.box(0.081, sy, 0.028, 0.004, 0.014, 0.01, lin('#fff1c4'))
    CD.box(-0.081, sy, 0.028, 0.004, 0.014, 0.01, lin('#c23a2e'))
PB, PD = B(), B()
PB.box(0, 0, 0.032, 0.022, 0.014, 0.03, WHITE)
PD.box(-0.006, 0, 0, 0.009, 0.01, 0.032, lin('#2a3442'))
PD.box(0.006, 0, 0, 0.009, 0.01, 0.032, lin('#2a3442'))
PD.sphere(0, 0, 0.072, 0.011, lin('#e8b896'), seg=8)

# ================================================================== export
col = bpy.data.collections.get('city') or bpy.data.collections.new('city')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)
made = []
for key, bl in MB.items():
    bl.M = None
    if UV.get(key):
        uv_map(bl, key)
    made.append(bl.done('city_m_' + key, col))
made += [wheel.done('city_wheel', col), WATER.done('city_water', col)]
made[-2].location = (WX, WY, WH_)
life = [CB.done('city_car_body', col), CD.done('city_car_detail', col), PB.done('city_person_body', col), PD.done('city_person_detail', col)]
for o in life:
    o.location = (0, 0, -5)
made += life
bpy.ops.object.select_all(action='DESELECT')
for o in made:
    o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT_GLB), use_selection=True, export_materials='NONE', export_yup=True,
                          export_apply=True, export_vertex_color='ACTIVE', export_normals=False, export_texcoords=True)

lines = ['// Generated by assets/city_real.py: static dice colliders for the centre city (boxes standing on the',
         '// board). [x, z, halfWidth, halfDepth, height, yaw] in board units, three.js coordinates.',
         'export const CITY_COLLIDERS: readonly (readonly [number, number, number, number, number, number])[] = [']
for x, y, hw, hd, h, rz in COLL:
    if math.hypot(x, y) < ROAD_R1 + 1.2 or (abs(x) < 4.2 and abs(y) < 4.2 and h > 0.3):
        lines.append(f'  [{x:.3f}, {-y:.3f}, {hw:.3f}, {hd:.3f}, {h:.3f}, {rz:.3f}],')
lines.append('];')
with open(os.path.abspath(OUT_TS), 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(lines) + '\n')

def ring_pts(r, n=72, rev=False):
    pts = [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r) for i in range(n)]
    return pts[::-1] if rev else pts
CAR_ROUTES = [('loop', ring_pts(ROAD_R0 + 0.075)), ('loop', ring_pts(ROAD_R1 - 0.075, rev=True))]
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    for side in (-1, 1):
        o = side * 0.07
        p0 = (ca * (ROAD_R1 - 0.02) - sa * o, sa * (ROAD_R1 - 0.02) + ca * o)
        p1 = (ca * (LIMIT - 0.05) - sa * o, sa * (LIMIT - 0.05) + ca * o)
        CAR_ROUTES.append(('line', [p0, p1] if side < 0 else [p1, p0]))
for v in DT_ST:
    for side in (-1, 1):
        o = side * 0.05
        CAR_ROUTES.append(('line', [(v + o, LIMIT - 0.05), (v + o, AVE + 0.06)][::side]))
        CAR_ROUTES.append(('line', [(LIMIT - 0.05, v + o), (AVE + 0.06, v + o)][::side]))
WALK_ROUTES = [('loop', ring_pts(0.97, 56)), ('loop', ring_pts(0.97, 56, rev=True)), ('loop', ring_pts(ROAD_R0 - 0.03)),
               ('loop', ring_pts(ROAD_R1 + 0.035, rev=True))]
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    for side in (-1, 1):
        o = side * (AVE + 0.035)
        p0 = (ca * (ROAD_R1 + 0.05) - sa * o, sa * (ROAD_R1 + 0.05) + ca * o)
        p1 = (ca * (LIMIT - 0.05) - sa * o, sa * (LIMIT - 0.05) + ca * o)
        WALK_ROUTES.append(('line', [p0, p1] if side > 0 else [p1, p0]))

def ts_routes(name, routes):
    out = [f'export const {name}: readonly {{ loop: boolean; pts: readonly (readonly [number, number])[] }}[] = [']
    for kind, pts in routes:
        out.append(f"  {{ loop: {'true' if kind == 'loop' else 'false'}, pts: [{', '.join(f'[{x:.3f}, {-y:.3f}]' for x, y in pts)}] }},")
    out.append('];')
    return out
life_ts = ['// Generated by assets/city_real.py: routes of the moving cars and pedestrians in the centre city,',
           '// [x, z] in city units (three.js coordinates, before CITY_K).'] + ts_routes('CAR_ROUTES', CAR_ROUTES) + ts_routes('WALK_ROUTES', WALK_ROUTES)
with open(os.path.abspath(OUT_LIFE), 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(life_ts) + '\n')
RESULT = {o.name: len(o.data.polygons) for o in made}
