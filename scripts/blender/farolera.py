"""
Modelo de la farolera, generado por código. Uso:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \\
        -P scripts/blender/farolera.py -- public/models/farolera.glb

Low-poly y con sombreado plano, como el resto del juego. Cada pieza que se anima
es un nodo con su punto de giro (Head, Arm, Lantern, FootL, FootR, Cape). El
juego sustituye los materiales por los de su paleta según el nombre del material
(cape, trim, skin, boots, glass), así que aquí los colores solo sirven para verlo
en Blender.

Ejes: Blender usa Z hacia arriba; la farolera mira hacia -Y (vista frontal).
Al exportar a glTF, -Y pasa a ser +Z, que es el «adelante» del juego.
"""
import math
import sys

import bpy
import bmesh

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'farolera.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)

COLORS = {
    'cape': (0.18, 0.37, 0.45, 1),
    'trim': (0.89, 0.70, 0.36, 1),
    'skin': (0.97, 0.91, 0.85, 1),
    'boots': (0.23, 0.16, 0.16, 1),
    'glass': (1.0, 0.82, 0.54, 1),
    'scarf': (0.88, 0.46, 0.35, 1),
    'eye': (0.16, 0.11, 0.11, 1),
    'blush': (0.95, 0.64, 0.6, 1),
}


def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.diffuse_color = COLORS[name]
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Base Color'].default_value = COLORS[name]
            bsdf.inputs['Roughness'].default_value = 1.0
    return m


def finish(obj, name, mat, parent=None, smooth=False):
    obj.name = name
    obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(material(mat))
    for p in obj.data.polygons:
        p.use_smooth = smooth
    if parent:
        world = obj.matrix_world.copy()
        obj.parent = parent
        obj.matrix_world = world
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
        e.location = loc  # relativo al padre
    bpy.context.view_layer.update()
    return e


def active():
    return bpy.context.active_object


root = empty('Farolera', (0, 0, 0))

# ---------- Capa: cono de 9 lados, algo más larga y abierta por detrás ----------
bpy.ops.mesh.primitive_cone_add(vertices=9, radius1=0.215, radius2=0.075, depth=0.5, location=(0, 0, 0.27))
cape = active()
bm = bmesh.new()
bm.from_mesh(cape.data)
for v in bm.verts:
    if v.co.z < 0:  # dobladillo
        back = max(0.0, v.co.y / 0.215)
        v.co.y += 0.03 * back
        v.co.z -= 0.025 * back
bm.to_mesh(cape.data)
bm.free()
finish(cape, 'Cape', 'cape', root)

# Ribete de latón en el dobladillo y broche en el pecho
bpy.ops.mesh.primitive_torus_add(major_segments=9, minor_segments=4, major_radius=0.212, minor_radius=0.014, location=(0, 0, 0.03))
finish(active(), 'Hem', 'trim', cape)

# Esclavina: una segunda capa corta sobre los hombros (silueta escalonada)
bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.165, radius2=0.07, depth=0.15, location=(0, 0, 0.44))
finish(active(), 'Capelet', 'cape', cape)
bpy.ops.mesh.primitive_torus_add(major_segments=10, minor_segments=4, major_radius=0.162, minor_radius=0.011, location=(0, 0, 0.368))
finish(active(), 'CapeletTrim', 'trim', cape)

# Bufanda de color cálido, con una cola que ondea hacia atrás
scarf = empty('Scarf', (0, 0.05, 0.49), root)
bpy.ops.mesh.primitive_torus_add(major_segments=10, minor_segments=5, major_radius=0.072, minor_radius=0.03, location=(0, 0, 0.495))
finish(active(), 'ScarfRing', 'scarf', scarf)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0.045, 0.13, 0.43))
tail = active()
tail.scale = (0.055, 0.17, 0.018)
tail.rotation_euler = (math.radians(-38), 0, math.radians(-12))
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
finish(tail, 'ScarfTail', 'scarf', scarf)

# ---------- Botas ----------
for side, x in (('L', -0.07), ('R', 0.07)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.05, location=(x, -0.03, 0.03))
    foot = active()
    foot.scale = (1, 1.35, 0.8)
    bpy.ops.object.transform_apply(scale=True)
    finish(foot, f'Foot{side}', 'boots', root)

# ---------- Cabeza: cara y capucha con punta hacia atrás ----------
head = empty('Head', (0, 0, 0.57), root)
bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.094, location=(0, -0.035, 0.575))
finish(active(), 'Face', 'skin', head)
# Ojos y mejillas: lo que le da expresión
for sx in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.0145, location=(sx * 0.034, -0.122, 0.585))
    eye = active()
    eye.scale = (1, 0.6, 1.25)
    bpy.ops.object.transform_apply(scale=True)
    finish(eye, f'Eye{"L" if sx < 0 else "R"}', 'eye', head)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.017, location=(sx * 0.058, -0.112, 0.553))
    cheek = active()
    cheek.scale = (1, 0.4, 0.7)
    bpy.ops.object.transform_apply(scale=True)
    finish(cheek, f'Cheek{"L" if sx < 0 else "R"}', 'blush', head)

bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.128, location=(0, 0.022, 0.6))
hood = active()
bm = bmesh.new()
bm.from_mesh(hood.data)
# Abre la capucha por delante para que se vea la cara
gone = [f for f in bm.faces if f.calc_center_median().y < -0.07]
bmesh.ops.delete(bm, geom=gone, context='FACES')
bm.to_mesh(hood.data)
bm.free()
finish(hood, 'Hood', 'cape', head)

# Punta de la capucha: larga y caída hacia atrás, en dos tramos
bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=0.07, radius2=0.03, depth=0.14, location=(0, 0.12, 0.66), rotation=(math.radians(-62), 0, 0))
finish(active(), 'HoodTip', 'cape', head)
bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=0.032, radius2=0.0, depth=0.12, location=(0, 0.215, 0.665), rotation=(math.radians(-100), 0, 0))
finish(active(), 'HoodTipEnd', 'cape', head)
# Ribete en el borde de la capucha (el borde está en y = 0.022 - 0.07)
bpy.ops.mesh.primitive_torus_add(major_segments=12, minor_segments=4, major_radius=0.104, minor_radius=0.011, location=(0, -0.05, 0.6), rotation=(math.radians(90), 0, 0))
finish(active(), 'HoodTrim', 'trim', head)

# ---------- Brazo derecho con el farol colgando de la mano ----------
shoulder = (0.1, -0.02, 0.47)
hand = (0.17, -0.04, 0.36)
arm = empty('Arm', shoulder, root)
dx, dy, dz = (hand[i] - shoulder[i] for i in range(3))
length = math.sqrt(dx * dx + dy * dy + dz * dz)
mid = tuple((shoulder[i] + hand[i]) / 2 for i in range(3))
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.03, depth=length, location=mid)
sleeve = active()
# Orienta la manga de hombro a mano
sleeve.rotation_mode = 'QUATERNION'
from mathutils import Vector  # noqa: E402
sleeve.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((dx, dy, dz)).normalized())
bpy.context.view_layer.update()
finish(sleeve, 'Sleeve', 'cape', arm)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.032, location=hand)
finish(active(), 'Hand', 'skin', arm)

lantern = empty('Lantern', tuple(hand[i] - shoulder[i] for i in range(3)), arm)
hx, hy, hz = hand
bpy.ops.mesh.primitive_torus_add(major_segments=8, minor_segments=3, major_radius=0.022, minor_radius=0.005, location=(hx, hy, hz - 0.035), rotation=(math.radians(90), 0, 0))
finish(active(), 'Bail', 'trim', lantern)
bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.05, radius2=0.015, depth=0.035, location=(hx, hy, hz - 0.07))
finish(active(), 'LanternTop', 'trim', lantern)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.04, depth=0.08, location=(hx, hy, hz - 0.125))
finish(active(), 'LanternGlass', 'glass', lantern)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.05, depth=0.018, location=(hx, hy, hz - 0.174))
finish(active(), 'LanternBase', 'trim', lantern)

# ---------- Brazo izquierdo, suelto: se balancea al andar ----------
shoulder_l = (-0.1, -0.02, 0.46)
hand_l = (-0.155, -0.055, 0.335)
arm_l = empty('ArmL', shoulder_l, root)
dx, dy, dz = (hand_l[i] - shoulder_l[i] for i in range(3))
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.03, depth=math.sqrt(dx * dx + dy * dy + dz * dz),
                                    location=tuple((shoulder_l[i] + hand_l[i]) / 2 for i in range(3)))
sleeve_l = active()
sleeve_l.rotation_mode = 'QUATERNION'
sleeve_l.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((dx, dy, dz)).normalized())
bpy.context.view_layer.update()
finish(sleeve_l, 'SleeveL', 'cape', arm_l)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.031, location=hand_l)
finish(active(), 'HandL', 'skin', arm_l)

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
)
print('Exportado:', out)
