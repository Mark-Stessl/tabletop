# Builds every Bauland asset headless and writes it into the client:
#   D:\Blender\blender.exe -b --factory-startup --python assets/bauland/build.py -- <polyhaven staging dir>
# Outputs (client/src/scene/bauland/):
#   models/city.glb   districts, rail loop, ring road, corners, plaza decor, water, boats, Ferris wheel,
#                     gondolas, carousel, stadium screen, cars (car_v*), train (train_*)
#   models/lots.glb   bld_<i>_s0..s3, bld_<i>_yard, site_<i>, site_<i>_jib, house_<k>, hotel_<k>
#   models/props.glb  piggy, piggy_platform
#   tex/*.jpg         Poly Haven CC0 textures resized to 512 px (diffuse + normal), sky.hdr
import bpy, sys, os, math, random, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit, arch, lots, city  # noqa: E402
from kit import Mesh, new_collection, export, set_loc  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'client', 'src', 'scene', 'bauland')
os.makedirs(os.path.join(OUT, 'models'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
STAGING = argv[0] if argv else None

# clean scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

# ---------- city ----------
rng = random.Random(7)
col = new_collection('city')
city.railway(col)
city.ring_road(col, rng)
city.corners(col, rng)
city.plaza(col, rng)
city.residential(col, random.Random(11))
city.villas(col, random.Random(12))
city.beach(col, random.Random(13))
city.amusement(col, random.Random(14))
city.stadium(col, random.Random(15))
city.shopping(col, random.Random(16))
city.downtown(col, random.Random(17))
city.vehicles(col)
export(col, os.path.join(OUT, 'models', 'city.glb'))
print('city objects', len(col.objects), 'faces', sum(len(o.data.polygons) for o in col.objects if o.type == 'MESH'))

# ---------- lots ----------
col = new_collection('lots')
for (idx, arche, sk, h) in lots.LOTS:
    r = random.Random(1000 + idx)
    S = [Mesh(f'bld_{idx}_s{k}') for k in range(4)] + [Mesh(f'bld_{idx}_yard')]
    lots.BUILDERS[arche](S, r, h)
    for s in S:
        s.build(col)
    m = Mesh(f'site_{idx}')
    lots.site(m, sk, random.Random(2000 + idx), idx)
    m.build(col)
    if sk == 'tower':
        j = Mesh(f'site_{idx}_jib')
        lots.jib(j, r)
        ob = j.build(col)
        set_loc(ob, (-2.9, 42.6, 5.6))
for k in range(8):
    m = Mesh(f'house_{k}')
    lots.house(m, random.Random(300 + k), k)
    m.build(col)
for k in range(3):
    m = Mesh(f'hotel_{k}')
    lots.hotel(m, random.Random(400 + k), k)
    m.build(col)
export(col, os.path.join(OUT, 'models', 'lots.glb'))
print('lot objects', len(col.objects), 'faces', sum(len(o.data.polygons) for o in col.objects if o.type == 'MESH'))

# ---------- props: the piggy bank ----------
col = new_collection('props')
p = Mesh('piggy')
# body: smooth ellipsoid, ~15 m long, 11 m tall, standing on four legs; front (snout) +z
p.blob(0, 7.2, 0, 5.6, 5.0, 7.4, 'piggy', 28, 18)
p.hcyl(0, 7.0, 7.6, 2.0, 1.6, 'piggy', 20, 'z')
p.cyl(0, 7.0, 8.4, 2.0, 0.0, 'piggy', 20, top=False)
for sx in (-0.7, 0.7):
    p.blob(sx, 7.0, 8.45, 0.35, 0.55, 0.12, 'piggy_dark', 10, 6)  # nostrils
    p.blob(sx * 3.1, 9.6, 5.6, 0.55, 0.6, 0.35, 'piggy_eye', 10, 6)  # eyes
    p.blob(sx * 3.1 + sx * 0.15, 9.8, 5.85, 0.16, 0.16, 0.08, 'paint_white', 6, 4)  # eye shine
    with p.at(sx * 3.6, 11.4, 2.5, 0):
        p.poly([(-1.4, 0, 0.6), (1.4, 0, 0.6), (sx * 0.6, 3.0, 0.2)], 'piggy')
        p.poly([(1.4, 0, 0.6), (-1.4, 0, 0.6), (sx * 0.6, 3.0, 0.2)], 'piggy_dark')
        p.poly([(1.4, 0, -0.4), (-1.4, 0, -0.4), (sx * 0.6, 3.0, 0.2)], 'piggy')
for sx in (-3.2, 3.2):
    for sz in (-4.4, 4.2):
        p.cyl(sx, 0, sz, 1.5, 3.2, 'piggy', 16, r2=1.7)
        p.cyl(sx, 0, sz, 1.55, 0.6, 'piggy_dark', 16)
# curly tail
for k in range(18):
    a = k * 0.6
    a1 = (k + 1) * 0.6
    r0 = 0.9 - k * 0.03
    p.beam((math.cos(a) * r0, 8.0 + math.sin(a) * r0, -7.6 - k * 0.04), (math.cos(a1) * r0, 8.0 + math.sin(a1) * r0, -7.64 - k * 0.04), 0.32, 'piggy')
# coin slot on the back
p.box(0, 12.05, -0.5, 0.7, 0.2, 4.0, 'piggy_eye')
p.box(0, 11.95, -0.5, 1.4, 0.15, 4.8, 'piggy_dark')
ob = p.build(col)
plat = Mesh('piggy_platform')
plat.cyl(0, 0, 0, 13.5, 0.6, 'marble', 48)
plat.cyl(0, 0.6, 0, 12.0, 0.6, 'marble', 48)
plat.cyl(0, 1.2, 0, 10.4, 0.25, 'gold', 48)
for k in range(24):
    a = 2 * math.pi * k / 24
    plat.box(math.cos(a) * 12.9, 0.6, math.sin(a) * 12.9, 0.5, 0.5, 0.5, 'light_warm')
plat.build(col)
export(col, os.path.join(OUT, 'models', 'props.glb'))

# ---------- textures ----------
TEX = {
    'brick': 'red_brick_03', 'concrete': 'concrete_wall_003', 'asphalt': 'asphalt_01', 'sand': 'coast_sand_01',
    'plaster': 'beige_wall_001', 'slate': 'roof_slates_03', 'pavement': 'checkered_pavement_tiles', 'oak': 'oak_veneer_01',
}
if STAGING and os.path.isdir(STAGING):
    for short, pid in TEX.items():
        for m, suffix in (('Diffuse', 'd'), ('nor_gl', 'n')):
            src = os.path.join(STAGING, f'{pid}_{m}.jpg')
            if not os.path.exists(src):
                print('missing', src)
                continue
            img = bpy.data.images.load(src)
            size = 1024 if short == 'oak' else 512
            img.scale(size, size)
            img.filepath_raw = os.path.join(OUT, 'tex', f'{short}_{suffix}.jpg')
            img.file_format = 'JPEG'
            bpy.context.scene.render.image_settings.file_format = 'JPEG'
            bpy.context.scene.render.image_settings.quality = 80
            img.save_render(img.filepath_raw)
            bpy.data.images.remove(img)
    hdr = os.path.join(STAGING, 'sky_1k.hdr')
    if os.path.exists(hdr):
        shutil.copyfile(hdr, os.path.join(OUT, 'tex', 'sky.hdr'))
print('done')
