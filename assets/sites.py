# Stadtgold construction sites (Baustellen): what an unowned street, station or works shows until it
# is bought. Run in Blender (assets/props.blend): builds collection "sites" and exports
# client/src/scene/stadtgold/models/sites.glb. Reuses the mesh helpers of city.py.
#
# Every site is modelled on a unit lot (x, y in -1..1, Blender coords; ground at z 0) and is scaled in
# the game to the landmark's footprint (x by its half width, three z by its half depth, height by the
# smaller of the two):
#  - site_house: gravel, foundation slab with rebar, fence, brick pallets, mixer, scaffold, sign
#  - site_tower: deep excavation, concrete core stub, tower crane
#  - site_rail:  ballast bed, sleepers and rails half laid, platform footing, sleeper stacks
#  - site_util:  trench, stacked pipes, tank footing, small excavator
import bpy, math, random, os

ROOT = os.path.dirname(bpy.data.filepath)
src = open(os.path.join(ROOT, 'city.py'), encoding='utf8').read().split('rng = random.Random')[0]
exec(src)  # lin, P, B
OUT = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'sites.glb')
rng = random.Random(5)
C = {k: lin(v) for k, v in dict(
    gravel='#a99c87', dirt='#8a6a4a', dirt2='#6e5238', conc='#c9c5bc', rebar='#7a4a32', fence='#e6e2d8', fred='#d2463a',
    yellow='#f2b632', yel2='#d99a1c', steel='#5d6670', brick='#b55a3e', pallet='#a07848', blue='#2f6fb0', sign='#f6f2ea',
    pipe='#5f8fb0', pipe2='#9aa3ab', rail='#6d7178', sleeper='#7a5a3c', ballast='#9b958c', orange='#f08a3a', glass='#3d4f66',
).items()}

def fence(b, inset=0.94, h=0.13, gap=None):
    """construction fence round the lot: posts, mesh panels and a red/white band; gap = open side (x) for a gate"""
    for side in range(4):
        a = side * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        for k in range(9):
            t = -inset + 2 * inset * k / 8
            x, y = ca * inset - sa * t, sa * inset + ca * t
            if gap is not None and side == gap and abs(t) < 0.28:
                continue
            b.box(x, y, 0, 0.025, 0.025, h, C['steel'])
        for t0 in (-1, 1):
            # two panels per side half, leaving the gate open
            for k in range(4):
                u0 = t0 * (k * inset / 4)
                u1 = t0 * ((k + 1) * inset / 4)
                if gap is not None and side == gap and min(abs(u0), abs(u1)) < 0.28:
                    continue
                m = (u0 + u1) / 2
                x, y = ca * inset - sa * m, sa * inset + ca * m
                L = abs(u1 - u0)
                b.box(x, y, 0.015, L if side % 2 else 0.008, 0.008 if side % 2 else L, h * 0.8, C['fence'], rz=0)
                b.box(x, y, h * 0.55, (L if side % 2 else 0.012), (0.012 if side % 2 else L), 0.03, C['fred'] if k % 2 else C['sign'])

def mixer(b, x, y, rz=0.0):
    b.box(x, y, 0.02, 0.16, 0.1, 0.03, C['orange'], rz)
    for dx in (-0.05, 0.05):
        b.cyl(x + dx, y, 0.025, 0.025, 0.02, C['steel'], seg=10, axis='y')
    b.cyl(x, y, 0.1, 0.06, 0.12, C['yellow'], seg=14, r2=0.03, axis='x')

def pallet(b, x, y, c, n=3):
    b.box(x, y, 0, 0.16, 0.12, 0.02, C['pallet'])
    for k in range(n):
        b.box(x, y, 0.02 + k * 0.03, 0.15, 0.11, 0.028, c)

def sign(b, x, y, rz=0.0):
    b.box(x, y, 0, 0.012, 0.012, 0.16, C['steel'], rz)
    b.box(x, y, 0.16, 0.2, 0.012, 0.12, C['blue'], rz)
    b.box(x, y - 0.007, 0.19, 0.16, 0.004, 0.02, C['sign'], rz)
    b.box(x, y - 0.007, 0.23, 0.12, 0.004, 0.015, C['sign'], rz)

def scaffold(b, x0, x1, y, h, floors=3):
    n = max(2, int((x1 - x0) / 0.22) + 1)
    for k in range(n):
        x = x0 + (x1 - x0) * k / (n - 1)
        for dy in (0, 0.1):
            b.box(x, y + dy, 0, 0.012, 0.012, h, C['steel'])
    for f in range(1, floors + 1):
        z = h * f / floors
        b.box((x0 + x1) / 2, y + 0.05, z - 0.01, x1 - x0, 0.12, 0.012, C['pallet'])
        b.box((x0 + x1) / 2, y, z + 0.04, x1 - x0, 0.008, 0.008, C['yellow'])

def house():
    b = B()
    b.box(0, 0, 0, 1.96, 1.96, 0.012, C['gravel'])
    b.box(0.05, 0.12, 0.012, 1.25, 1.1, 0.05, C['conc'])
    for i in range(6):
        for j in range(5):
            b.box(-0.5 + i * 0.22, -0.35 + j * 0.24, 0.06, 0.012, 0.012, 0.09 + (i + j) % 2 * 0.05, C['rebar'])
    scaffold(b, -0.55, 0.65, 0.72, 0.42)
    fence(b, gap=3)
    pallet(b, -0.7, -0.62, C['brick'])
    pallet(b, -0.45, -0.68, C['brick'], 2)
    pallet(b, 0.72, -0.25, C['conc'], 2)
    mixer(b, 0.45, -0.65, 0.3)
    sign(b, -0.2, -0.98)
    # a little site hut
    b.box(0.7, 0.55, 0, 0.3, 0.2, 0.18, C['yellow'])
    b.box(0.7, 0.44, 0.06, 0.12, 0.005, 0.07, C['glass'])
    return b

def tower():
    b = B()
    b.box(0, 0, 0, 1.96, 1.96, 0.012, C['dirt'])
    # stepped excavation, dark at the bottom
    b.box(0, 0.05, 0.012, 1.4, 1.4, 0.004, C['dirt2'])
    b.box(0, 0.05, 0.016, 1.0, 1.0, 0.004, lin('#4f3b28'))
    # concrete core and first columns rising out of it
    b.box(-0.1, 0.1, 0.02, 0.36, 0.36, 0.42, C['conc'])
    for x in (-0.4, 0.2, 0.4):
        for y in (-0.25, 0.45):
            b.box(x, y, 0.02, 0.06, 0.06, 0.22, C['conc'])
    b.box(0.0, 0.1, 0.24, 0.9, 0.8, 0.025, C['conc'])
    # tower crane
    cx, cy = 0.55, 0.55
    b.box(cx, cy, 0.02, 0.22, 0.22, 0.05, C['conc'])
    H = 2.4
    for dx in (-0.045, 0.045):
        for dy in (-0.045, 0.045):
            b.box(cx + dx, cy + dy, 0.07, 0.018, 0.018, H, C['yellow'])
    for k in range(12):
        z = 0.1 + k * H / 12
        b.box(cx, cy - 0.045, z, 0.09, 0.01, 0.01, C['yel2'])
        b.box(cx - 0.045, cy, z + 0.1, 0.01, 0.09, 0.01, C['yel2'])
    top = 0.07 + H
    b.box(cx, cy, top, 0.16, 0.16, 0.1, C['yellow'])
    b.box(cx + 0.02, cy - 0.09, top, 0.08, 0.05, 0.08, C['glass'])
    b.pyramid(cx, cy, top + 0.1, 0.1, 0.1, 0.3, C['yellow'])
    # jib towards the lot centre, counter-jib with weights behind
    ang = math.atan2(-cy, -cx)
    L = 1.6
    jx, jy = cx + math.cos(ang) * L / 2, cy + math.sin(ang) * L / 2
    b.box(jx, jy, top + 0.08, L, 0.07, 0.07, C['yellow'], rz=ang)
    kx, ky = cx - math.cos(ang) * 0.35, cy - math.sin(ang) * 0.35
    b.box(kx, ky, top + 0.08, 0.6, 0.07, 0.05, C['yellow'], rz=ang)
    b.box(cx - math.cos(ang) * 0.55, cy - math.sin(ang) * 0.55, top - 0.05, 0.14, 0.12, 0.14, C['conc'], rz=ang)
    hx, hy = cx + math.cos(ang) * 1.15, cy + math.sin(ang) * 1.15
    b.box(hx, hy, 0.75, 0.006, 0.006, top - 0.67, C['steel'])
    b.box(hx, hy, 0.66, 0.05, 0.05, 0.09, C['fred'])
    b.box(hx, hy, 0.5, 0.2, 0.08, 0.06, C['steel'])
    fence(b, gap=3)
    pallet(b, -0.72, -0.7, C['conc'])
    sign(b, 0.25, -0.98)
    b.box(-0.7, 0.68, 0, 0.32, 0.22, 0.2, C['blue'])
    b.box(-0.7, 0.68, 0.2, 0.32, 0.22, 0.18, C['sign'])
    return b

def rail():
    b = B()
    b.box(0, 0, 0, 1.96, 1.96, 0.012, C['gravel'])
    for yy in (-0.3, 0.3):
        b.box(0, yy, 0.012, 1.9, 0.36, 0.03, C['ballast'])
        for k in range(16):
            x = -0.88 + k * 0.118
            b.box(x, yy, 0.042, 0.04, 0.3, 0.018, C['sleeper'])
        L = 1.9 if yy < 0 else 1.0  # the back track is only half laid
        for dy in (-0.09, 0.09):
            b.box(-0.95 + L / 2, yy + dy, 0.06, L, 0.02, 0.025, C['rail'])
    # platform footing between tracks, a canopy frame starting
    b.box(0, 0.75, 0.012, 1.6, 0.3, 0.08, C['conc'])
    for x in (-0.6, -0.2, 0.2, 0.6):
        b.box(x, 0.75, 0.09, 0.03, 0.03, 0.4, C['steel'])
    b.box(-0.2, 0.75, 0.49, 0.85, 0.36, 0.02, C['steel'])
    for k in range(3):
        b.box(0.7, -0.75 + k * 0.0, 0.012 + k * 0.02, 0.36, 0.25, 0.018, C['sleeper'])
    b.box(-0.75, -0.75, 0.012, 0.4, 0.06, 0.04, C['rail'])
    b.box(-0.75, -0.66, 0.012, 0.4, 0.06, 0.04, C['rail'])
    fence(b, gap=3)
    sign(b, 0.2, -0.98)
    return b

def util():
    b = B()
    b.box(0, 0, 0, 1.96, 1.96, 0.012, C['dirt'])
    b.box(-0.2, 0, 0.012, 1.5, 0.22, 0.004, C['dirt2'])
    # stacked pipes
    for row, n in ((0, 4), (1, 3), (2, 2)):
        for k in range(n):
            b.cyl(0.45, -0.55 + k * 0.13 + row * 0.065, 0.06 + row * 0.11, 0.06, 0.7, C['pipe'], seg=14, axis='x')
    for k in range(3):
        b.cyl(-0.55, 0.45 + k * 0.08, 0.035, 0.035, 0.5, C['pipe2'], seg=10, axis='x')
    # round tank footing with the first ring of the wall
    b.cyl(0.2, 0.5, 0.012, 0.42, 0.05, C['conc'], seg=32)
    b.cyl(0.2, 0.5, 0.06, 0.4, 0.12, C['pipe2'], seg=32)
    b.cyl(0.2, 0.5, 0.06, 0.36, 0.125, C['dirt2'], seg=32)
    # small excavator
    ex, ey = -0.55, -0.45
    b.box(ex, ey, 0.012, 0.3, 0.2, 0.05, C['steel'])
    b.box(ex, ey, 0.06, 0.22, 0.18, 0.12, C['yellow'])
    b.box(ex - 0.05, ey - 0.02, 0.18, 0.1, 0.12, 0.1, C['glass'])
    b.box(ex + 0.2, ey, 0.2, 0.3, 0.04, 0.04, C['yel2'], rz=-0.5)
    b.box(ex + 0.34, ey, 0.08, 0.04, 0.04, 0.16, C['yel2'])
    b.box(ex + 0.36, ey, 0.04, 0.1, 0.08, 0.06, C['steel'])
    fence(b, gap=3)
    sign(b, -0.1, -0.98)
    return b

col = bpy.data.collections.get('sites') or bpy.data.collections.new('sites')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)
made = [house().done('site_house', col), tower().done('site_tower', col), rail().done('site_rail', col), util().done('site_util', col)]
for i, o in enumerate(made):
    o.location = (i * 2.4 - 3.6, -8, 0)
bpy.ops.object.select_all(action='DESELECT')
for o in made:
    o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
# exported at the origin: the game places each site itself
locs = [o.location.copy() for o in made]
for o in made:
    o.location = (0, 0, 0)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), use_selection=True, export_materials='NONE', export_yup=True,
                          export_apply=True, export_vertex_color='ACTIVE', export_normals=False)
for o, l in zip(made, locs):
    o.location = l
col.hide_render = True
RESULT = {o.name: len(o.data.polygons) for o in made}
