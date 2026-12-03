# Bauland asset kit: a tiny mesh builder for Blender that works in THREE.js coordinates
# (x right, y up, z towards the viewer; 1 unit = 1 metre) and converts on output
# (blender = (x, -z, y), so the glTF exporter's +Y-up turns it back into exactly these coords).
#
# Geometry is accumulated per object and per material, UVs are box-mapped in metres
# (the client sets texture.repeat = 1 / tile size per material), then written with from_pydata.
import bpy, math, random

# ---------- materials ----------
# name -> (base colour hex, roughness, metallic, emission strength)
MAT = {
    'brick': ('#a3523b', 0.85, 0, 0), 'brick_dark': ('#6e3a2c', 0.85, 0, 0), 'brick_yellow': ('#c9a36b', 0.85, 0, 0),
    'plaster_cream': ('#e9dcc0', 0.9, 0, 0), 'plaster_white': ('#f1efe8', 0.9, 0, 0), 'plaster_terra': ('#c7745a', 0.9, 0, 0),
    'plaster_blue': ('#8fa9bf', 0.9, 0, 0), 'plaster_sage': ('#a9b994', 0.9, 0, 0), 'plaster_beige': ('#d8c3a0', 0.9, 0, 0),
    'plaster_grey': ('#b9b6ae', 0.9, 0, 0),
    'concrete': ('#b8b4ab', 0.9, 0, 0), 'concrete_dark': ('#7e7b75', 0.9, 0, 0), 'stone': ('#cfc6b2', 0.85, 0, 0),
    'glass': ('#5f7e95', 0.06, 0.6, 0), 'glass_teal': ('#4f8a8a', 0.06, 0.6, 0), 'glass_gold': ('#a8915a', 0.08, 0.8, 0),
    'window': ('#26323c', 0.12, 0.3, 0), 'window_lit': ('#ffd79a', 0.4, 0, 1.6),
    'frame': ('#e8e6e0', 0.6, 0, 0), 'frame_dark': ('#33363a', 0.5, 0.4, 0),
    'metal': ('#9aa1a8', 0.35, 0.9, 0), 'metal_dark': ('#4a4f55', 0.4, 0.8, 0), 'steel_red': ('#b23a2e', 0.45, 0.6, 0),
    'roof_slate': ('#4d525a', 0.8, 0, 0), 'roof_tile': ('#a8553a', 0.8, 0, 0), 'roof_flat': ('#6d6a66', 0.9, 0, 0),
    'wood': ('#8a6240', 0.7, 0, 0), 'wood_light': ('#c29a6b', 0.7, 0, 0),
    'asphalt': ('#3c3d40', 0.95, 0, 0), 'sidewalk': ('#b9b2a6', 0.9, 0, 0), 'marking': ('#f2f0e6', 0.7, 0, 0),
    'grass': ('#5f8a3c', 0.95, 0, 0), 'grass_dark': ('#4a7432', 0.95, 0, 0), 'hedge': ('#3f6a2e', 0.95, 0, 0),
    'foliage': ('#4f7f35', 0.9, 0, 0), 'foliage_light': ('#76a046', 0.9, 0, 0), 'foliage_dark': ('#2f5a2a', 0.9, 0, 0),
    'trunk': ('#5a4330', 0.9, 0, 0), 'palm': ('#5d8a33', 0.85, 0, 0), 'palm_trunk': ('#8a6f4c', 0.9, 0, 0),
    'sand': ('#e3cf9f', 0.95, 0, 0), 'water': ('#2d6f8f', 0.1, 0, 0), 'pitch': ('#4f9a3d', 0.9, 0, 0), 'pitch_line': ('#f4f4ee', 0.7, 0, 0),
    'dirt': ('#7a5a3c', 0.95, 0, 0), 'gravel': ('#a69a86', 0.95, 0, 0), 'rebar': ('#7a4a32', 0.6, 0.5, 0),
    'fence': ('#e3ddd0', 0.7, 0.3, 0), 'barrier': ('#d8432f', 0.6, 0, 0), 'crane': ('#f2b632', 0.5, 0.3, 0),
    'rail': ('#6d7178', 0.4, 0.9, 0), 'sleeper': ('#5a4634', 0.9, 0, 0), 'ballast': ('#8d877e', 0.95, 0, 0),
    'awning_red': ('#b8392e', 0.8, 0, 0), 'awning_green': ('#2f6b4a', 0.8, 0, 0), 'awning_blue': ('#2f5f9a', 0.8, 0, 0),
    'awning_yellow': ('#e0b23a', 0.8, 0, 0), 'canvas_white': ('#f3efe4', 0.8, 0, 0),
    'paint_red': ('#c8402f', 0.5, 0, 0), 'paint_blue': ('#2f6fb0', 0.5, 0, 0), 'paint_yellow': ('#f0c13a', 0.5, 0, 0),
    'paint_green': ('#3c9a5a', 0.5, 0, 0), 'paint_white': ('#f4f2ec', 0.5, 0, 0), 'paint_pink': ('#e58fb6', 0.5, 0, 0),
    'light_warm': ('#ffe2a0', 0.4, 0, 3.0), 'light_cold': ('#e6f2ff', 0.4, 0, 3.0), 'neon_pink': ('#ff5fa2', 0.4, 0, 3.0),
    'neon_blue': ('#55c8ff', 0.4, 0, 3.0), 'sign': ('#f6f2ea', 0.6, 0, 0.4), 'seat_red': ('#b8392e', 0.7, 0, 0),
    'seat_blue': ('#2f5f9a', 0.7, 0, 0), 'seat_grey': ('#8c8f94', 0.7, 0, 0), 'tyre': ('#1d1e20', 0.9, 0, 0),
    'car_red': ('#b33a30', 0.3, 0.5, 0), 'car_blue': ('#2d5a8a', 0.3, 0.5, 0), 'car_white': ('#eceae4', 0.3, 0.5, 0),
    'car_black': ('#222428', 0.3, 0.5, 0), 'car_silver': ('#a7acb2', 0.3, 0.7, 0), 'car_green': ('#3c6b4a', 0.3, 0.5, 0),
    'car_yellow': ('#e2b43a', 0.3, 0.5, 0), 'piggy': ('#f2a7b5', 0.25, 0, 0), 'piggy_dark': ('#c76f84', 0.35, 0, 0),
    'piggy_eye': ('#1c1416', 0.15, 0, 0), 'marble': ('#ece8e0', 0.25, 0, 0), 'gold': ('#d6a73a', 0.25, 1.0, 0),
    'train_red': ('#c8402f', 0.35, 0.4, 0), 'train_white': ('#eef0f2', 0.35, 0.3, 0),
}
CAR_MATS = ['car_red', 'car_blue', 'car_white', 'car_black', 'car_silver', 'car_green', 'car_yellow']
PLASTERS = ['plaster_cream', 'plaster_white', 'plaster_terra', 'plaster_blue', 'plaster_sage', 'plaster_beige', 'plaster_grey', 'brick', 'brick_yellow']

_mats = {}


def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def material(name):
    if name in _mats:
        return _mats[name]
    col, rough, metal, emit = MAT[name]
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = hexrgb(col)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = hexrgb(col)
        p.inputs['Emission Strength'].default_value = emit
    _mats[name] = m
    return m


# ---------- builder ----------

class Mesh:
    """Accumulates geometry in three.js coordinates with a transform stack (translate + yaw)."""

    def __init__(self, name):
        self.name = name
        self.v = []
        self.f = []
        self.fm = []
        self.mats = []
        self.stack = [(0.0, 0.0, 0.0, 0.0)]  # x, y, z, yaw

    # transform ----
    def push(self, x=0, y=0, z=0, yaw=0):
        tx, ty, tz, ta = self.stack[-1]
        c, s = math.cos(ta), math.sin(ta)
        self.stack.append((tx + c * x + s * z, ty + y, tz - s * x + c * z, ta + yaw))
        return self

    def pop(self):
        self.stack.pop()

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.pop()

    def at(self, x=0, y=0, z=0, yaw=0):
        return self.push(x, y, z, yaw)

    def P(self, x, y, z):
        tx, ty, tz, ta = self.stack[-1]
        c, s = math.cos(ta), math.sin(ta)
        return (tx + c * x + s * z, ty + y, tz - s * x + c * z)

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def poly(self, pts, mat):
        i0 = len(self.v)
        self.v.extend(self.P(*p) for p in pts)
        self.f.append(tuple(range(i0, i0 + len(pts))))
        self.fm.append(self.mi(mat))

    # primitives ----
    def box(self, cx, y0, cz, w, h, d, mat, bottom=False, top=True, mats=None):
        """axis-aligned (local) box, centre cx/cz, from y0 up by h; mats = dict side->mat (top, side, front)"""
        x0, x1, z0, z1, y1 = cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, y0 + h
        side = (mats or {}).get('side', mat)
        front = (mats or {}).get('front', side)
        topm = (mats or {}).get('top', mat)
        if top:
            self.poly([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], topm)
        if bottom:
            self.poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], mat)
        self.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], front)  # +z front
        self.poly([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], side)  # -z
        self.poly([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], side)  # +x
        self.poly([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], side)  # -x

    def quadh(self, x0, z0, x1, z1, y, mat):
        """flat horizontal quad (ground decals, roads), facing up"""
        self.poly([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], mat)

    def gable(self, cx, y0, cz, w, d, h, mat, wall, along_x=True, over=0.35):
        """gable roof over a w x d footprint at height y0, ridge height h"""
        if not along_x:
            with self.at(cx, 0, cz, math.pi / 2):
                self.gable(0, y0, 0, d, w, h, mat, wall, True, over)
            return
        x0, x1 = cx - w / 2 - over, cx + w / 2 + over
        z0, z1 = cz - d / 2 - over, cz + d / 2 + over
        yr = y0 + h
        self.poly([(x0, y0 - 0.15, z1), (x1, y0 - 0.15, z1), (x1, yr, cz), (x0, yr, cz)], mat)
        self.poly([(x1, y0 - 0.15, z0), (x0, y0 - 0.15, z0), (x0, yr, cz), (x1, yr, cz)], mat)
        zd0, zd1 = cz - d / 2, cz + d / 2
        self.poly([(cx + w / 2, y0, zd1), (cx + w / 2, y0, zd0), (cx + w / 2, yr - 0.1, cz)], wall)
        self.poly([(cx - w / 2, y0, zd0), (cx - w / 2, y0, zd1), (cx - w / 2, yr - 0.1, cz)], wall)

    def hip(self, cx, y0, cz, w, d, h, mat, inset=0.45, over=0.3):
        x0, x1, z0, z1 = cx - w / 2 - over, cx + w / 2 + over, cz - d / 2 - over, cz + d / 2 + over
        ix = max(0.1, w / 2 * inset)
        iz = max(0.1, d / 2 * inset)
        yt = y0 + h
        a = [(x0, y0, z1), (x1, y0, z1), (x1, y0, z0), (x0, y0, z0)]
        b = [(cx - ix, yt, cz + iz), (cx + ix, yt, cz + iz), (cx + ix, yt, cz - iz), (cx - ix, yt, cz - iz)]
        for k in range(4):
            self.poly([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], mat)
        self.poly(b, mat)

    def cyl(self, cx, y0, cz, r, h, mat, seg=12, top=True, r2=None, capmat=None):
        r2 = r if r2 is None else r2
        pts = [(math.cos(2 * math.pi * k / seg), math.sin(2 * math.pi * k / seg)) for k in range(seg)]
        for k in range(seg):
            (c0, s0), (c1, s1) = pts[k], pts[(k + 1) % seg]
            self.poly([(cx + c0 * r, y0, cz + s0 * r), (cx + c0 * r2, y0 + h, cz + s0 * r2), (cx + c1 * r2, y0 + h, cz + s1 * r2), (cx + c1 * r, y0, cz + s1 * r)], mat)
        if top and r2 > 0.001:
            self.poly([(cx + c * r2, y0 + h, cz + s * r2) for c, s in pts][::-1], capmat or mat)

    def hcyl(self, cx, cy, cz, r, length, mat, seg=10, axis='x'):
        """horizontal cylinder along local x (or z)"""
        yaw = 0 if axis == 'x' else math.pi / 2
        with self.at(cx, 0, cz, yaw):
            pts = [(math.cos(2 * math.pi * k / seg) * r, math.sin(2 * math.pi * k / seg) * r) for k in range(seg)]
            a, b = -length / 2, length / 2
            for k in range(seg):
                (y0, z0), (y1, z1) = pts[k], pts[(k + 1) % seg]
                self.poly([(a, cy + y0, z0), (a, cy + y1, z1), (b, cy + y1, z1), (b, cy + y0, z0)], mat)
            self.poly([(b, cy + y, z) for y, z in pts], mat)
            self.poly([(a, cy + y, z) for y, z in reversed(pts)], mat)

    def blob(self, cx, cy, cz, rx, ry, rz, mat, seg=8, rings=5, jitter=0.0, rng=None):
        rng = rng or random
        grid = []
        for i in range(rings + 1):
            th = math.pi * i / rings
            row = []
            for j in range(seg):
                ph = 2 * math.pi * j / seg
                k = 1 + (rng.uniform(-jitter, jitter) if 0 < i < rings else 0)
                row.append((cx + rx * k * math.sin(th) * math.cos(ph), cy + ry * math.cos(th), cz + rz * k * math.sin(th) * math.sin(ph)))
            grid.append(row)
        for i in range(rings):
            for j in range(seg):
                a, b = grid[i][j], grid[i][(j + 1) % seg]
                c, d = grid[i + 1][(j + 1) % seg], grid[i + 1][j]
                if i == 0:
                    self.poly([a, c, d], mat)
                elif i == rings - 1:
                    self.poly([a, b, d], mat)
                else:
                    self.poly([a, b, c, d], mat)

    def torus(self, cx, cy, cz, R, r, mat, seg=24, tube=6, vertical=False):
        for i in range(seg):
            for j in range(tube):
                def p(ii, jj):
                    u = 2 * math.pi * ii / seg
                    v = 2 * math.pi * jj / tube
                    rr = R + r * math.cos(v)
                    if vertical:
                        return (cx + rr * math.cos(u), cy + rr * math.sin(u), cz + r * math.sin(v))
                    return (cx + rr * math.cos(u), cy + r * math.sin(v), cz + rr * math.sin(u))
                self.poly([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], mat)

    def beam(self, a, b, t, mat):
        """square beam from point a to point b (local coords), thickness t"""
        ax, ay, az = a
        bx, by, bz = b
        dx, dy, dz = bx - ax, by - ay, bz - az
        L = math.sqrt(dx * dx + dy * dy + dz * dz) or 1e-6
        d = (dx / L, dy / L, dz / L)
        up = (0, 1, 0) if abs(d[1]) < 0.95 else (1, 0, 0)
        u = (d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0])
        ul = math.sqrt(sum(x * x for x in u))
        u = tuple(x / ul * t / 2 for x in u)
        w = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
        wl = math.sqrt(sum(x * x for x in w)) or 1
        w = tuple(x / wl * t / 2 for x in w)
        def q(p, su, sw):
            return (p[0] + su * u[0] + sw * w[0], p[1] + su * u[1] + sw * w[1], p[2] + su * u[2] + sw * w[2])
        corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
        for k in range(4):
            s0, s1 = corners[k], corners[(k + 1) % 4]
            self.poly([q(a, *s0), q(a, *s1), q(b, *s1), q(b, *s0)], mat)

    # ---------- output ----------
    def build(self, collection, parent=None):
        if not self.f:
            return None
        me = bpy.data.meshes.new(self.name)
        verts = [(x, -z, y) for x, y, z in self.v]
        me.from_pydata(verts, [], self.f)
        for m in self.mats:
            me.materials.append(material(m))
        me.polygons.foreach_set('material_index', self.fm)
        uv = me.uv_layers.new(name='UVMap')
        # box mapping in metres (three coords)
        for poly in me.polygons:
            n = poly.normal  # blender coords
            nx, ny, nz = abs(n.x), abs(n.z), abs(n.y)  # three x, y, z
            for li in poly.loop_indices:
                vx, vy, vz = verts[me.loops[li].vertex_index]
                X, Y, Z = vx, vz, -vy
                if ny >= nx and ny >= nz:
                    uv.data[li].uv = (X, Z)
                elif nx >= nz:
                    uv.data[li].uv = (Z if n.x < 0 else -Z, Y)
                else:
                    uv.data[li].uv = (X if n.y < 0 else -X, Y)
        me.validate(clean_customdata=False)
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        collection.objects.link(ob)
        if parent is not None:
            ob.parent = parent
        return ob


def empty(name, collection, loc=(0, 0, 0), parent=None):
    """an empty at three-coords loc"""
    e = bpy.data.objects.new(name, None)
    e.location = (loc[0], -loc[2], loc[1])
    collection.objects.link(e)
    if parent is not None:
        e.parent = parent
    return e


def set_loc(ob, loc):
    ob.location = (loc[0], -loc[2], loc[1])


def new_collection(name):
    old = bpy.data.collections.get(name)
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(old)
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def export(collection, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in collection.all_objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_texcoords=True, export_normals=True, export_materials='EXPORT', export_extras=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=8, export_draco_texcoord_quantization=12,
    )
