# Farbblitz player character, PREVIEW. Run headless:
#   blender -b --factory-startup --python assets/fb_character.py -- <outdir> [still|all]
# Builds one low-poly seated character (own design, same stylised hands as the table), keeps
# the pieces apart so they can move (head, pupils, chest), adds an idle loop, and renders:
#   turnaround.png, lineup.png (the six seat colours), closeup.png, table.png, idle.mp4 (with `all`)
# Metres, z up, the character sits at the origin and looks towards -y (Blender's front view sees the face).
# Colours: skin, blue turtleneck and shoes are fixed; overalls, cuffs and the chair cushion take the seat colour.
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0]) if argv else os.getcwd()
MODE = argv[1] if len(argv) > 1 else 'still'
os.makedirs(OUT, exist_ok=True)


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)


COL = {
    'skin': '#d99c68', 'skin2': '#c4875a', 'cheek': '#e58a6c', 'eye': '#fbfbf6', 'pupil': '#1b1a22',
    'sweater': '#3f4c93', 'sweater2': '#34407d', 'shoe': '#2b2430', 'brass': '#c9a45c', 'teeth': '#f4f1e8',
    'brow': '#5a3a22', 'mouth': '#4a2a2a', 'nail': '#f2d3b8',
    'wood': '#8a5a3b', 'wood2': '#6e452c', 'felt': '#1f6b5c', 'cardback': '#2c3f86', 'cardrim': '#e9e3d2',
}
SEATS = ['#e07a2f', '#7b4fa3', '#2a9d8f', '#d6457a', '#4a6fa5', '#8d6e4f']  # FB_SEAT_COLORS

_mats = {}


def mat(name, hexcol):
    key = (name, hexcol)
    if key not in _mats:
        m = bpy.data.materials.new(f'{name}_{hexcol}')
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = lin(hexcol)
        b.inputs['Roughness'].default_value = 0.85
        _mats[key] = m
    return _mats[key]


class Mesh:
    def __init__(self):
        self.bm = bmesh.new()

    def _fin(self, verts, p=None, squash=None):
        if squash and p is not None:
            bmesh.ops.scale(self.bm, vec=squash, space=Matrix.Translation((-p[0], -p[1], -p[2])), verts=verts)

    def cyl(self, p, r, h, r2=None, seg=14, squash=None):
        """upright cylinder/cone whose bottom centre is p"""
        m = Matrix.Translation((p[0], p[1], p[2] + h / 2))
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m)
        self._fin(res['verts'], (p[0], p[1], p[2] + h / 2), squash)

    def box(self, p, size, rot=None):
        m = Matrix.Translation(p) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((size[0], size[1], size[2], 1))
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)

    def ball(self, p, r, scale=(1, 1, 1), rot=None, seg=12):
        m = Matrix.Translation(p) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*scale, 1))
        bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r, matrix=m)

    def capsule(self, a, b, r, r2=None, seg=10):
        a, b = Vector(a), Vector(b)
        d = b - a
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        m = Matrix.Translation((a + b) / 2) @ rot
        bmesh.ops.create_cone(self.bm, cap_ends=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=m)
        self.ball(a, r, seg=seg)
        self.ball(b, r if r2 is None else r2, seg=seg)


class Parts:
    """group -> colour name -> Mesh"""

    def __init__(self):
        self.g = {}

    def m(self, group, col):
        return self.g.setdefault(group, {}).setdefault(col, Mesh())


def hand(P, group, sx, wrist, tip_dir):
    """a small stylised hand at `wrist` reaching along tip_dir (unit-ish), sx = +1 right / -1 left of the character"""
    w = Vector(wrist)
    d = Vector(tip_dir).normalized()
    side = Vector((sx, 0, 0))
    up = Vector((0, 0, 1))
    skin, skin2, nail = P.m(group, 'skin'), P.m(group, 'skin2'), P.m(group, 'nail')
    palm = w + d * 0.045
    skin.ball(palm, 0.04, scale=(0.95, 1.0, 0.62), seg=10)
    for i, off in enumerate((-0.021, -0.007, 0.007, 0.021)):
        r = 0.0092 - abs(i - 1.5) * 0.0006
        base = palm + d * 0.02 + side * off * -sx * 1.0 + up * 0.012
        mid = base + d * 0.03 + up * 0.012
        tip = mid + d * 0.012 - up * 0.026
        skin.capsule(base, mid, r)
        skin2.capsule(mid, tip, r * 0.9, r * 0.82)
        nail.ball(tip + d * 0.002 - up * 0.004, r * 0.5, scale=(1, 0.8, 0.5), seg=8)
    th0 = palm - side * sx * 0.0 + side * (-sx) * 0.03 + up * -0.012
    skin.capsule(palm + side * (-sx) * 0.02 - up * 0.012, th0 + d * 0.03 + up * 0.012, 0.012)
    skin2.capsule(th0 + d * 0.03 + up * 0.012, th0 + d * 0.052 + up * 0.026, 0.0105, 0.0095)


def build():
    """one character (+ chair), returns Parts"""
    P = Parts()
    # ---- chair (cushion takes the seat colour) ----
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.m('chair', 'wood2').box((sx * 0.2, sy * 0.2 + 0.02, 0.22), (0.04, 0.04, 0.44))
    P.m('chair', 'wood').box((0, 0.02, 0.45), (0.46, 0.46, 0.04))
    P.m('chair', 'tint').box((0, 0.0, 0.485), (0.40, 0.40, 0.03))
    P.m('chair', 'wood').box((0, 0.24, 0.80), (0.46, 0.04, 0.40))
    P.m('chair', 'wood2').box((0, 0.24, 1.03), (0.50, 0.05, 0.06))

    # ---- legs and overalls (seat colour) ----
    P.m('body', 'tint').cyl((0, 0.01, 0.46), 0.18, 0.10, seg=16, squash=(1, 0.80, 1))
    for sx in (-1, 1):
        x = sx * 0.095
        P.m('body', 'tint').capsule((x, 0.0, 0.53), (x * 1.05, -0.33, 0.53), 0.088, 0.078)
        P.m('body', 'tint').capsule((x * 1.05, -0.33, 0.53), (x * 1.08, -0.40, 0.14), 0.068, 0.062)
        P.m('body', 'sweater2').cyl((x * 1.08, -0.40, 0.095), 0.058, 0.06)           # sock / rolled hem
        P.m('body', 'shoe').ball((x * 1.1, -0.45, 0.045), 0.065, scale=(0.95, 1.55, 0.7), seg=10)

    # ---- chest: turtleneck sweater, bib and straps ----
    P.m('chest', 'sweater').cyl((0, 0.0, 0.50), 0.18, 0.37, r2=0.205, seg=16, squash=(1, 0.78, 1))
    P.m('chest', 'tint').box((0, -0.155, 0.66), (0.20, 0.04, 0.24))                   # bib
    P.m('chest', 'tint').box((0, -0.148, 0.52), (0.31, 0.05, 0.06))                   # waistband
    for sx in (-1, 1):
        # flat straps lying on the sweater: up the chest, over the top of the shoulder, down the back
        P.m('chest', 'tint').box((sx * 0.095, -0.148, 0.815), (0.034, 0.016, 0.12))
        P.m('chest', 'tint').box((sx * 0.095, -0.005, 0.874), (0.034, 0.27, 0.012))
        P.m('chest', 'tint').box((sx * 0.095, 0.138, 0.78), (0.034, 0.016, 0.2))
        P.m('chest', 'brass').ball((sx * 0.095, -0.172, 0.775), 0.0155, scale=(1, 0.6, 1), seg=10)
    P.m('chest', 'sweater2').box((0, -0.178, 0.69), (0.10, 0.012, 0.06))              # bib pocket
    for sx in (-1, 1):
        P.m('chest', 'sweater').ball((sx * 0.19, 0.0, 0.82), 0.07, seg=10)            # shoulders

    # ---- arms: sweater sleeves, tinted cuffs, hands ----
    for sx, g in ((-1, 'armL'), (1, 'armR')):
        sh = (sx * 0.2, 0.0, 0.82)
        el = (sx * 0.27, -0.11, 0.62)
        wr = (sx * 0.095, -0.33, 0.80)
        P.m(g, 'sweater').capsule(sh, el, 0.055, 0.05)
        P.m(g, 'sweater').capsule(el, wr, 0.05, 0.043)
        a, b = Vector(el), Vector(wr)
        d = (b - a).normalized()
        P.m(g, 'tint').capsule(b - d * 0.008, b + d * 0.004, 0.044)                  # cuff
        hand(P, g, sx, b + d * 0.01, (-sx * 0.75, -1.0, 0.15))

    # ---- head: tall bald egg, turtleneck collar, huge eyes ----
    P.m('chest', 'skin').cyl((0, -0.005, 0.84), 0.052, 0.10, seg=12)
    P.m('chest', 'sweater').cyl((0, -0.005, 0.845), 0.084, 0.075, r2=0.072, seg=14)
    P.m('chest', 'sweater2').cyl((0, -0.005, 0.915), 0.088, 0.028, seg=14)             # folded collar
    H = (0, -0.01, 1.07)
    P.m('head', 'skin').ball(H, 0.112, scale=(1.0, 1.04, 1.40), seg=12)
    P.m('head', 'skin').ball((0, -0.03, 0.97), 0.085, scale=(1.0, 0.95, 0.9), seg=10)  # fuller cheeks and jaw
    for sx in (-1, 1):
        P.m('head', 'skin2').ball((sx * 0.114, 0.0, 1.05), 0.03, scale=(0.5, 0.8, 1.1), seg=8)     # ears
        P.m('head', 'eye').ball((sx * 0.058, -0.112, 1.115), 0.055, seg=12)
        P.m('head', 'brow').capsule((sx * 0.026, -0.11, 1.192), (sx * 0.088, -0.098, 1.178), 0.0085)
        P.m('pupil' + ('L' if sx < 0 else 'R'), 'pupil').ball((sx * 0.058, -0.163, 1.115), 0.0185, scale=(1, 0.45, 1), seg=8)
    P.m('head', 'skin2').ball((0, -0.128, 1.045), 0.024, scale=(0.8, 1.1, 1.5), seg=8)      # nose
    P.m('head', 'mouth').capsule((-0.034, -0.116, 0.978), (0.034, -0.116, 0.982), 0.0058)
    P.m('head', 'mouth').capsule((-0.034, -0.116, 0.978), (-0.046, -0.112, 0.992), 0.0055)
    P.m('head', 'mouth').capsule((0.034, -0.116, 0.982), (0.046, -0.112, 0.994), 0.0055)
    P.m('head', 'teeth').box((0, -0.117, 0.9725), (0.05, 0.004, 0.011))

    # ---- the fan of cards between the hands ----
    for i in range(7):
        a = (i - 3) * 0.19
        rot = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(a, 4, 'Y')
        P.m('cards', 'cardback').box(Vector((0, -0.44 - i * 0.002, 0.77)) + rot @ Vector((0, 0, 0.07)), (0.08, 0.003, 0.11), rot=Matrix.Rotation(a, 4, 'Y'))
        P.m('cards', 'cardrim').box(Vector((0, -0.44 - i * 0.002 + 0.0015, 0.77)) + rot @ Vector((0, 0, 0.07)), (0.087, 0.0015, 0.117), rot=Matrix.Rotation(a, 4, 'Y'))
    return P


def emit(P, tint, name, loc=(0, 0, 0), rotz=0.0, parent=None):
    """objects for one character; returns dict of handy objects"""
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    root.rotation_euler.z = rotz
    pivots = {}

    def piv(n, p):
        e = bpy.data.objects.new(f'{name}.{n}', None)
        bpy.context.scene.collection.objects.link(e)
        e.parent = root
        e.location = p
        pivots[n] = e
        return e

    head = piv('head', (0, -0.005, 0.9))
    chest = piv('chest', (0, 0, 0.47))
    pl = piv('pupilL', (0, 0, 0))
    pr = piv('pupilR', (0, 0, 0))
    owner = {'head': head, 'chest': chest, 'pupilL': pl, 'pupilR': pr}
    for g, cols in P.g.items():
        for cn, mesh in cols.items():
            me = bpy.data.meshes.new(f'{name}.{g}.{cn}')
            mesh.bm.to_mesh(me)
            mesh.bm.free()
            ob = bpy.data.objects.new(f'{name}.{g}.{cn}', me)
            bpy.context.scene.collection.objects.link(ob)
            me.materials.append(mat(cn, tint if cn == 'tint' else COL[cn]))
            par = owner.get(g, root)
            ob.parent = par
            if par is not root:
                ob.matrix_parent_inverse = Matrix.Translation(par.location).inverted()
            # arms hang off the chest so the breathing moves them too
            if g in ('armL', 'armR'):
                ob.parent = chest
                ob.matrix_parent_inverse = Matrix.Translation(chest.location).inverted()
    return {'root': root, **pivots}


def idle(ch, fps=24, length=96, phase=0.0):
    """breathing, a small head bob and eyes that drift: a loop"""
    sc = bpy.context.scene
    sc.render.fps = fps
    sc.frame_start, sc.frame_end = 1, length
    q = length // 4
    frames = [1, 1 + q, 1 + 2 * q, 1 + 3 * q, length + 1]
    breath = [1.0, 1.014, 1.0, 1.014, 1.0]
    bob = [0.0, 0.004, 0.0, 0.004, 0.0]
    for f, b, h in zip(frames, breath, bob):
        ch['chest'].scale = (1.0, 1.0 + (b - 1) * 0.6, b)
        ch['chest'].keyframe_insert('scale', frame=f)
        ch['head'].location = (0, -0.005, 0.9 + h)
        ch['head'].keyframe_insert('location', frame=f)
    tilt = [0.0, 0.03, 0.0, -0.03, 0.0]
    for f, t in zip(frames, tilt):
        ch['head'].rotation_euler = (0.0, t, 0.0)
        ch['head'].keyframe_insert('rotation_euler', frame=f)
    look = [(0, 0), (-0.011, 0.002), (0, 0), (0.011, -0.002), (0, 0)]
    for f, (lx, lz) in zip(frames, look):
        for k in ('pupilL', 'pupilR'):
            ch[k].location = (lx, 0, lz)
            ch[k].keyframe_insert('location', frame=f)


def stage(bg='#cdd8d4', floor='#6e5a48'):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bgn = w.node_tree.nodes['Background']
    bgn.inputs['Color'].default_value = lin(bg)
    bgn.inputs['Strength'].default_value = 1.0
    bpy.ops.mesh.primitive_circle_add(radius=6, fill_type='NGON', location=(0, -1.5, 0))
    fl = bpy.context.active_object
    fl.data.materials.append(mat('floor', floor))
    # key + fill + rim
    for n, loc, e, size in (('key', (2.4, -3.2, 3.4), 300, 3.0), ('fill', (-3.4, -2.4, 1.8), 120, 4.0), ('rim', (0.4, 3.0, 2.6), 200, 2.0)):
        d = bpy.data.lights.new(n, 'AREA')
        d.energy, d.size = e, size
        o = bpy.data.objects.new(n, d)
        bpy.context.scene.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, -0.6, 0.9)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.scene.collection.objects.link(cam)
    sc.camera = cam
    return cam


def aim(cam, loc, target, lens=50):
    cam.location = loc
    cam.data.lens = lens
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def setup_render(w, h, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def table(tint_felt=True):
    P = Mesh()
    P.cyl((0, -1.0, 0.69), 0.82, 0.05, seg=64)
    wood = P
    F = Mesh()
    F.cyl((0, -1.0, 0.74), 0.72, 0.004, seg=64)
    D = Mesh()
    D.cyl((0, -1.0, 0.05), 0.07, 0.64, seg=24)
    D.cyl((0, -1.0, 0.0), 0.34, 0.05, r2=0.2, seg=32)
    for n, m_, c in (('table_top', wood, 'wood'), ('table_felt', F, 'felt'), ('table_leg', D, 'wood2')):
        me = bpy.data.meshes.new(n)
        m_.bm.to_mesh(me)
        m_.bm.free()
        o = bpy.data.objects.new(n, me)
        bpy.context.scene.collection.objects.link(o)
        me.materials.append(mat(c, COL[c]))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def hands_scene():
    """just the hands (and cuffs), no body, no cards"""
    import re
    reset()
    cam = stage()
    emit(build(), SEATS[0], 'h')
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH' and not re.match(r'h\.arm[LR]\.(skin2?|nail|tint)$', ob.name):
            ob.hide_render = True
    setup_render(1400, 900, 64)
    aim(cam, (0.0, -0.95, 1.22), (0.0, -0.40, 0.86), 50)
    shoot(os.path.join(OUT, 'hands.png'))
    aim(cam, (0.30, -0.72, 1.02), (0.10, -0.40, 0.84), 60)
    shoot(os.path.join(OUT, 'hand_single.png'))


def export_glb(path):
    """lean game model: a handful of vertex-coloured meshes (glTF y up, the character faces +z, seat centre at the origin).
    Arms and hands are not in it: the game stretches sleeves to the table's own hands.
      fbc_low / fbc_low_tint     shoes, socks | trousers          (static)
      fbc_chest / fbc_chest_tint sweater, neck, collar, buttons | bib, straps, waistband  (breathes)
      fbc_head                   head with eyes, brows, nose, mouth (bobs and turns)
      fbc_pupil_l / fbc_pupil_r  pupils (drift)
    'tint' meshes are white: the game multiplies them with the seat colour."""
    reset()
    P = build()
    plan = {
        'fbc_low': [('body', c) for c in ('sweater2', 'shoe')],
        'fbc_low_tint': [('body', 'tint')],
        'fbc_chest': [('chest', c) for c in ('sweater', 'sweater2', 'skin', 'brass')],
        'fbc_chest_tint': [('chest', 'tint')],
        'fbc_head': [('head', c) for c in ('skin', 'skin2', 'eye', 'brow', 'mouth', 'teeth', 'cheek')],
        'fbc_pupil_l': [('pupilL', 'pupil')],
        'fbc_pupil_r': [('pupilR', 'pupil')],
    }
    objs = []
    stats = {}
    for name, srcs in plan.items():
        parts = []
        for g, cn in srcs:
            mesh = P.g.get(g, {}).get(cn)
            if mesh is None:
                continue
            me = bpy.data.meshes.new(f'{name}.{g}.{cn}')
            mesh.bm.to_mesh(me)
            me.polygons.foreach_set('use_smooth', [False] * len(me.polygons))
            attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            col = (1.0, 1.0, 1.0, 1.0) if cn == 'tint' else lin(COL[cn])
            attr.data.foreach_set('color', [v for _ in me.loops for v in col])
            me.color_attributes.active_color = attr
            ob = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(ob)
            parts.append(ob)
        bpy.ops.object.select_all(action='DESELECT')
        for ob in parts:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = name
        ob.data.name = name
        objs.append(ob)
        stats[name] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_normals=False)
    print('EXPORT', path, os.path.getsize(path), 'bytes; triangles', stats, 'total', sum(stats.values()))


def main():
    if MODE == 'export':
        export_glb(os.path.join(OUT, 'fbchar.glb'))
        return
    if MODE == 'hands':
        hands_scene()
        return
    if MODE == 'idle':
        idle_scene()
        return
    q = MODE == 'still'
    S = 24 if MODE in ('still', 'fast') else 64
    # ---- turnaround: four copies, front / three-quarter / side / back ----
    reset()
    cam = stage()
    for i, ang in enumerate((0, 45, 90, 180)):
        ch = emit(build(), SEATS[0], f'c{i}', loc=(-1.65 + i * 1.1, 0, 0), rotz=math.radians(ang))
    aim(cam, (0.0, -4.4, 1.35), (0.0, 0.0, 0.72), 35)
    setup_render(1600, 560, S)
    shoot(os.path.join(OUT, 'turnaround.png'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'fb_character.blend'))
    if q:
        return
    # ---- lineup: the six seat colours ----
    reset()
    cam = stage()
    for i, c in enumerate(SEATS):
        emit(build(), c, f'l{i}', loc=(-2.75 + i * 1.1, 0, 0), rotz=math.radians(-12 + (i % 2) * 24))
    aim(cam, (0.0, -6.6, 1.35), (0.0, 0.0, 0.7), 35)
    setup_render(1800, 560, S)
    shoot(os.path.join(OUT, 'lineup.png'))
    # ---- close-up of the face ----
    reset()
    cam = stage()
    emit(build(), SEATS[2], 'f', rotz=math.radians(-18))
    aim(cam, (0.45, -1.15, 1.2), (0.0, -0.02, 1.06), 60)
    setup_render(1100, 1100, S)
    shoot(os.path.join(OUT, 'closeup.png'))
    # ---- at the table, as the other players see it ----
    reset()
    cam = stage()
    table()
    emit(build(), SEATS[3], 't')
    aim(cam, (0.0, -2.9, 1.5), (0.0, 0.0, 0.92), 40)
    setup_render(1400, 900, S)
    shoot(os.path.join(OUT, 'table.png'))
    if MODE == 'fast':
        return
    idle_scene()


def idle_scene():
    # ---- idle loop (close-up on the upper body) ----
    reset()
    cam = stage()
    ch = emit(build(), SEATS[1], 'i')
    idle(ch)
    aim(cam, (0.0, -1.7, 1.12), (0.0, 0.0, 0.92), 50)
    setup_render(960, 720, 20)
    sc = bpy.context.scene
    sc.render.image_settings.media_type = 'VIDEO'
    sc.render.image_settings.file_format = 'FFMPEG'
    sc.render.ffmpeg.format = 'MPEG4'
    sc.render.ffmpeg.codec = 'H264'
    sc.render.filepath = os.path.join(OUT, 'idle.mp4')
    bpy.ops.render.render(animation=True)


main()
