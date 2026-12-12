"""RicPanel industrial compass, Blender 5.3.
blender -b --factory-startup --python-exit-code 1 --python \
  src/components/three/model/compass.py -- public/instrument/compass.glb [compass.blend]
All parts share the Z spindle. Keep the node names in sync with instrument.ts.
"""
from collections import defaultdict
from math import cos, sin, tau
from pathlib import Path
import sys

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
args = sys.argv[sys.argv.index('--') + 1:]
palette = {
    'Grip': ('232322', .48, .44),
    'Steel': ('dfdcd5', .89, .29),
    'Carbon': ('42413e', .81, .34),
    'Face': ('1e1e1c', .18, .54),
    'Orange': ('ff5100', .36, .29),
    'Print': ('f8f7f2', .16, .35),
    'Recess': ('0a0908', .12, .56),
    'Etch': ('aca99f', .43, .48),
    'Jewel': ('ff5a13', .25, .12),
}
materials = {}
for name, (rgb, metal, rough) in palette.items():
    mat = bpy.data.materials.new(name)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    color = tuple((int(rgb[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)) + (1,)
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    mat.diffuse_color = color
    materials[name] = mat

parts = defaultdict(list)


def add(part, finish, vertices, faces, smooth=False):
    parts[part].append((finish, vertices, faces, smooth))


def lathe(part, finish, profile, count=None, center=(0, 0), *, fluted=False, closed=True):
    # Radial section, counter-clockwise from the outer lower corner.
    if count is None:
        # Keep the outside silhouette round, without tessellating tiny washers
        # as densely as the full bezel.
        count = max(32, round(max(r for r, _ in profile) * 20) * 4)
    vertices, faces = [], []
    for i in range(count):
        a = tau*i/count
        for r, h in profile:
            radius = r - .018 if fluted and i % 4 in (0, 1) else r
            vertices.append((center[0]+radius*cos(a), center[1]+radius*sin(a), h))
    stride = len(profile)
    for i in range(count):
        j = (i+1) % count
        for k in range(stride if closed else stride-1):
            t = (k+1) % stride
            faces.append((i*stride+k, j*stride+k, j*stride+t, i*stride+t))
    add(part, finish, vertices, faces, not fluted)


def ring(part, finish, inner, outer, low, high, bevel=.012, **kwargs):
    b = min(bevel, (outer-inner)/3, (high-low)/3)
    lathe(part, finish, [
        (outer, low+b), (outer, high-b), (outer-b, high),
        (inner+b, high), (inner, high-b), (inner, low+b),
        (inner+b, low), (outer-b, low),
    ], **kwargs)


def grip(part, inner, outer, low, high, teeth):
    # Only the knurled outer wall needs four vertices per tooth per level.
    # Its bevels meet the much coarser circular core just inside the grooves.
    ring(part, 'Grip', inner, outer-.021, low, high, .005)
    lathe(part, 'Grip', [
        (outer-.025, low+.004), (outer, low+.025),
        (outer, high-.025), (outer-.025, high-.004),
    ], count=4*teeth, fluted=True, closed=False)


def engraving(part, finish, radius, width, z):
    # Flush inlays have no visible underside or vertical walls.
    lathe(part, finish, [(radius+width, z), (radius, z)], closed=False)


def polar(angle, radius):
    return (cos(angle)*radius, sin(angle)*radius)


def index_mark(part, finish, angle, inner, outer, half_width, height):
    vertices = [(r*cos(angle)-s*sin(angle), r*sin(angle)+s*cos(angle), height)
                for r, s in [(inner, -half_width), (outer, -half_width),
                             (outer, half_width), (inner, half_width)]]
    add(part, finish, vertices, [(0, 1, 2, 3)])


def dome(part, finish, center, radius, base, height, count=16):
    vertices = []
    faces = []
    for row in range(5):
        t = row*tau/20
        for i in range(count):
            x, y = polar(i*tau/count, radius*cos(t))
            vertices.append((center[0]+x, center[1]+y, base+height*sin(t)))
            if row:
                u, v = (row-1)*count+i, (row-1)*count+(i+1)%count
                faces.append((u, v, v+count, u+count))
    tip = len(vertices)
    vertices.append((*center, base+height))
    for i in range(count):
        faces.append((4*count+i, 4*count+(i+1)%count, tip))
    add(part, finish, vertices, faces, True)


def bolt(part, x, y, z, size=.072):
    pos = (x, y)
    ring(part, 'Carbon', size*.55, size*1.14, z, z+size*.24, count=16, center=pos)
    ring(part, 'Steel', size*.42, size, z+size*.12, z+size*.84, size*.09, count=20, center=pos)
    ring(part, 'Recess', .0001, size*.55, z+size*.44, z+size*.76, .001, count=6, center=pos)


# Base, its machined grooves, feet and socket head screws.
grip('Base', .02, 1.695, -1.06, -.86, 160)
ring('Base', 'Carbon', .14, 1.704, -.873, -.806)
ring('Base', 'Carbon', .10, 1.51, -1.088, -1.044)
ring('Base', 'Steel', .16, .57, -.82, -.765)
for r in (.69, .72, 1.36, 1.38, 1.45):
    engraving('Base', 'Recess', r, .008, -.801)
for i in range(8):
    bolt('Base', *polar(i*tau/8+.19, 1.56), -.808)
ring('Base', 'Steel', .31, .34, -.766, -.748)
ring('Base', 'Carbon', .143, .225, -.77, -.679)
for i in range(48):
    index_mark('Base', 'Etch', i*tau/48, 1.20 if i % 4 == 0 else 1.28, 1.33, .008, -.802)

# Open-web orange bridge with curved spokes and concentric bearing seats.
ring('Bridge', 'Orange', 1.30, 1.59, -.571, -.36, .022)
ring('Bridge', 'Orange', .34, .75, -.571, -.36, .022)
for i in range(12):
    a = tau*i/12
    vertices, faces = [], []
    for r, w in [(.70, .21), (.77, .16), (.84, .122), (1.19, .076), (1.27, .097), (1.32, .135)]:
        for angle, h in [(a-w, -.57), (a+w, -.57), (a+w, -.362), (a-w, -.362)]:
            vertices.append((*polar(angle, r), h))
    for j in range(0, len(vertices)-4, 4):
        for k in range(4):
            u, v = j+k, j+(k+1)%4
            faces.append((u, v, v+4, u+4))
    add('Bridge', 'Orange', vertices, faces)
    if i % 2 == 0:
        bolt('Bridge', *polar(a, 1.43), -.363, .056)
ring('Bridge', 'Carbon', .51, .54, -.366, -.354, .003)
ring('Bridge', 'Steel', 1.583, 1.594, -.518, -.498, .005)
ring('Bridge', 'Steel', .24, .44, -.59, -.337)
ring('Bridge', 'Carbon', .12, .29, -.60, -.298)

# Ground guide posts remain attached to the base when separated.
for i in range(6):
    pos = polar(i*tau/6+.48, 1.46)
    ring('Base', 'Steel', .008, .064, -.817, .17, count=28, center=pos)
    for z in (-.81, -.365, .046):
        ring('Base', 'Carbon', .05, .085, z, z+.028, .006, count=24, center=pos)
ring('Base', 'Steel', .015, .14, -.81, .39)
ring('Bearing', 'Steel', 1.23, 1.77, .055, .218, .018)
ring('Bearing', 'Carbon', .32, 1.31, .068, .25)
ring('Bearing', 'Steel', .17, .42, .045, .31)
for i in range(10):
    bolt('Bearing', *polar(i*tau/10+.18, 1.63), .214)
for i in range(16):
    ring('Bearing', 'Recess', .0001, .085, .242, .254, .003, count=24, center=polar(i*tau/16, 1.05))

# A recessed ball race is revealed when the dial lifts.
ring('Bearing', 'Recess', .518, .896, .249, .275)
ring('Bearing', 'Steel', .452, .571, .246, .322, .016)
ring('Bearing', 'Steel', .813, .914, .248, .322, .015)
ring('Bearing', 'Carbon', .466, .49, .318, .326, .002)
for i in range(18):
    dome('Bearing', 'Steel', polar(i*tau/18, .69), .094, .272, .111)

# Deeply fluted grip, bright turned bezel and gasket.
grip('Bezel', 1.73, 1.96, .435, .824, 192)
ring('Bezel', 'Carbon', 1.68, 1.937, .402, .458)
ring('Bezel', 'Steel', 1.742, 1.928, .795, .884, .024)
ring('Bezel', 'Carbon', 1.925, 1.942, .818, .846, .006)
ring('Bezel', 'Recess', 1.717, 1.751, .745, .831)
ring('Bezel', 'Steel', 1.918, 1.948, .43, .46, .007)
for r in (1.776, 1.875):
    engraving('Bezel', 'Carbon', r, .007, .887)
for i in range(72):
    a = i*tau/72
    if i % 18 == 0:
        index_mark('Bezel', 'Orange' if i == 18 else 'Recess', a, 1.769, 1.892, .016, .889)
    elif i % 18 == 9:
        bolt('Bezel', *polar(a, 1.826), .883, .044)
    else:
        index_mark('Bezel', 'Carbon', a, 1.79 if i % 3 == 0 else 1.831, 1.868, .007, .888)

# Dial markings are geometry, so the type stays crisp at any magnification.
ring('Dial', 'Face', .008, 1.73, .63, .763, .008)
engraving('Dial', 'Carbon', 1.682, .010, .766)
for i in range(180):
    major, medium = i % 15 == 0, i % 5 == 0
    start = 1.386 if major else 1.445 if medium else 1.544
    width = .018 if major else .012 if medium else .006
    index_mark('Dial', 'Orange' if i == 45 else 'Print', i*tau/180, start, 1.65, width, .767)

# Two-tone facets on a sixteen-point compass rose.
for i in range(16):
    a = i*tau/16
    radius = .978 if i % 4 == 0 else .863 if i % 2 == 0 else .603
    left, right = polar(a+.15, .345), polar(a-.15, .345)
    points = [(*polar(a, .23), .768), (*right, .768),
              (*polar(a, radius), .768), (*left, .768)]
    add('Dial', 'Carbon', points, [(0, 1, 2)])
    add('Dial', 'Etch' if i % 2 == 0 else 'Carbon', points, [(0, 2, 3)])
    if i % 2 == 0:
        index_mark('Dial', 'Etch', a, .34, radius, .00525, .77)
engraving('Dial', 'Carbon', .985, .009, .768)
engraving('Dial', 'Etch', .313, .009, .773)
for i in range(24):
    index_mark('Dial', 'Etch', i*tau/24, .938, .978, .005, .771)


def letter(symbol, x, y, size=.345, rotation=0, finish='Print'):
    font = bpy.data.curves.new(symbol, 'FONT')
    font.body, font.size, font.offset = symbol, size, size*.022
    font.align_x, font.align_y, font.resolution_u = 'CENTER', 'CENTER', 5
    obj = bpy.data.objects.new(symbol, font)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    data = obj.to_mesh()
    points = [(v.co.x*cos(rotation)-v.co.y*sin(rotation)+x,
               v.co.y*cos(rotation)+v.co.x*sin(rotation)+y, .769) for v in data.vertices]
    add('Dial', finish, points, [tuple(poly.vertices) for poly in data.polygons])
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)


for i, symbol in enumerate('ENWS'):
    letter(symbol, *polar(i*tau/4, 1.18))
for degrees in range(30, 360, 30):
    if degrees % 90:
        a = tau/4 - degrees*tau/360
        letter(str(degrees), *polar(a, 1.211), size=.158,
               rotation=a-tau/4 if sin(a) >= 0 else a+tau/4, finish='Etch')

# Diamond section of the two enamelled needle halves.
for side, color in [(1, 'Orange'), (-1, 'Print')]:
    vertices = [(0, -.188*side, .859), (1.574*side, 0, .874),
                (0, .188*side, .859), (0, 0, .925),
                (0, -.188*side, .832), (1.574*side, 0, .845), (0, .188*side, .832)]
    add('Needle', color, vertices, [(0,1,3), (3,1,2), (4,5,1,0), (5,6,2,1), (6,5,4)])
    # A narrow polished ridge follows the changing height of each facet.
    ridge = [(.21, -.012), (1.41, -.002), (1.41, .002), (.21, .012)]
    add('Needle', 'Steel', [(x*side, y*side, .929 - .0324*x) for x, y in ridge], [(0,1,2,3)])
ring('Needle', 'Carbon', .012, .193, .782, .88)
ring('Needle', 'Steel', .0001, .198, .88, .937)
ring('Needle', 'Steel', .081, .154, .934, 1.032)
ring('Needle', 'Carbon', .14, .158, .94, .955, .003)
ring('Needle', 'Recess', .052, .108, 1.018, 1.04, .004)
ring('Needle', 'Steel', .054, .077, 1.028, 1.048, .004)
dome('Needle', 'Jewel', (0, 0), .057, 1.037, .046, count=24)


for name, shapes in parts.items():
    verts, faces, slots, smooth = [], [], [], []
    for material, vertices, polygons, soft in shapes:
        offset = len(verts)
        verts.extend(vertices)
        faces.extend(tuple(i+offset for i in f) for f in polygons)
        slots.extend([list(materials).index(material)]*len(polygons))
        smooth.extend([soft]*len(polygons))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for material in materials.values():
        mesh.materials.append(material)
    for polygon, slot, soft in zip(mesh.polygons, slots, smooth):
        polygon.material_index = slot
        polygon.use_smooth = soft
    # Harden the wide machined faces without losing the cylindrical highlights.
    mesh.set_sharp_from_angle(angle=.65)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if name == 'Dial':
        obj.rotation_euler.z = -.52
    if name == 'Needle':
        obj.rotation_euler.z = .36

if len(args) > 1:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()))
bpy.ops.export_scene.gltf(
    filepath=str(Path(args[0]).resolve()), export_format='GLB', export_yup=False,
    export_meshopt_compression_enable=True, export_animations=False, export_texcoords=False,
)
