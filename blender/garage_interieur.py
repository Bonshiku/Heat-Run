# Intérieur du garage du choix de la voiture (Wanted: Blacklist).
# Lancer : python garage_interieur.py [sortie.glb]   (bpy 4.2 en module)  ou dans Blender.
# Repère : on écrit en coordonnées du JEU (x = longueur du garage, y = hauteur, z = largeur) ; G() convertit vers Blender (Z en haut).
# Garage : fond x=-12, porte x=10 (ouverture |z|<3,6), murs latéraux z=±8, plafond 5,2. Les murs, le sol, le plafond et la porte
# restent dans le code du jeu ; ce fichier ne contient que ce qu'il y a dedans.
import bpy, bmesh, math, sys, random
from mathutils import Vector, Matrix

random.seed(7)
OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else '/tmp/garage.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.data.collections.new('Garage')
bpy.context.scene.collection.children.link(COL)

def G(x, y, z):
    return Vector((x, -z, y))

# ---------- matériaux (noms lus par le jeu : Steel/Rail = brillant, Lamp = allumé) ----------
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c] + [1]

MATS = {}
def mat(name, hexc, rough=.7, metal=0., emit=None):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new('Gar' + name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(hexc)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = srgb(emit)
        b.inputs['Emission Strength'].default_value = 1
    MATS[name] = m
    return m

WOOD = mat('Bois', '#8a6a48')
WOODD = mat('BoisSombre', '#5a4430')
PEG = mat('Isorel', '#b9a888')
STEEL = mat('Steel', '#b8bcc2', .35, .8)
DARKST = mat('Fonte', '#3a3c42', .5, .6)
RUB = mat('Caoutchouc', '#16161a', .9)
RED = mat('Rouge', '#b0222a', .45)
REDD = mat('RougeSombre', '#6a1418', .5)
YEL = mat('Yellow', '#d8a91c', .4)
GREY = mat('Gris', '#7c7f86', .6)
GREYL = mat('GrisClair', '#c8c9c6', .6)
CARD = mat('Carton', '#a88a5c', .9)
BLUE = mat('Bleu', '#2a4f8a', .5)
GREEN = mat('Vert', '#3d6a3a', .5)
BLACK = mat('Noir', '#0e0e10', .6)
CHROME = mat('Rail', '#e4e6ea', .15, 1)
PAPER = mat('Papier', '#e8e2d2', .9)
OIL = mat('Bidon', '#c94a1a', .5)

OBJS = []
def put(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    for c in o.users_collection:
        c.objects.unlink(o)
    COL.objects.link(o)
    OBJS.append(o)
    return o

def bevel(o, w=.012, seg=1):
    md = o.modifiers.new('b', 'BEVEL')
    md.width = w
    md.segments = seg
    md.limit_method = 'ANGLE'
    return o

def box(x, y, z, sx, sy, sz, m, bv=.012, ry=0, rx=0, rz=0):
    """Pavé centré en (x,y,z) du jeu, tailles sx (long. x), sy (hauteur), sz (z). ry = rotation autour de la verticale."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=G(x, y, z))
    o = bpy.context.object
    o.scale = (sx, sz, sy)
    o.rotation_euler = (rx, rz, -ry)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bv:
        bevel(o, min(bv, sx / 3, sy / 3, sz / 3))
    return put(o, m)

def cyl(x, y, z, r, h, m, axis='y', v=16, bv=0, r2=None, rot=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=G(x, y, z))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=G(x, y, z))
    o = bpy.context.object
    if axis == 'x':
        o.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z':
        o.rotation_euler = (math.pi / 2, 0, 0)
    if rot:
        o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bv:
        bevel(o, bv)
    return put(o, m)

def tor(x, y, z, R, r, m, axis='y', v=24, mv=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=v, minor_segments=mv, location=G(x, y, z))
    o = bpy.context.object
    if axis == 'x':
        o.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z':
        o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return put(o, m)

# ---------- pneus ----------
def tire(x, y, z, axis='y', R=.36, w=.24, rim=False):
    """Pneu (torus aplati) ; axe = direction de l'essieu."""
    bpy.ops.mesh.primitive_torus_add(major_radius=R - .09, minor_radius=.11, major_segments=28, minor_segments=10, location=(0, 0, 0))
    o = bpy.context.object
    o.scale = (1, 1, w / .22)
    bpy.ops.object.transform_apply(scale=True)
    # sculptures : on creuse un sommet sur deux de l'anneau extérieur
    bm = bmesh.new(); bm.from_mesh(o.data)
    for vv in bm.verts:
        rr = math.hypot(vv.co.x, vv.co.y)
        if rr > R - .02:
            a = math.atan2(vv.co.y, vv.co.x)
            if int(a / (2 * math.pi) * 28 * 2) % 2:
                vv.co.x *= .975; vv.co.y *= .975
    bm.to_mesh(o.data); bm.free()
    if axis == 'x':
        o.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z':
        o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = G(x, y, z)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    put(o, RUB)
    if rim:
        cyl(x, y, z, R - .14, w * .7, GREYL, axis=axis, v=20)
        cyl(x, y, z, .06, w * .8, DARKST, axis=axis, v=10)

# ======================================================================
# 1. FOND (x=-12) : établi, panneau à outils, étagère murale, pneus
# ======================================================================
BX = -12
# établi : plateau en bois épais, pieds en acier, tablette basse, caisson à tiroirs
box(BX + .48, .93, 0, .9, .07, 4.6, WOOD, .01)
for zz in (-2.2, 2.2):
    for xx in (BX + .1, BX + .86):
        box(xx, .45, zz, .06, .9, .06, DARKST, .005)
box(BX + .48, .2, 0, .82, .04, 4.4, WOODD, .005)
box(BX + .48, .08, 0, .8, .04, .04, DARKST, 0)
box(BX + .5, .53, -1.4, .78, .7, 1.1, RED, .015)
for k in range(4):
    box(BX + .9, .3 + k * .16, -1.4, .02, .12, 1.0, REDD, .004)
    box(BX + .92, .32 + k * .16, -1.4, .02, .02, .3, CHROME, 0)
# étau au bout
box(BX + .75, 1.04, 1.95, .18, .14, .3, DARKST, .01)
box(BX + .93, 1.04, 1.95, .14, .12, .26, DARKST, .01)
cyl(BX + 1.1, 1.0, 1.95, .015, .3, CHROME, axis='z')
cyl(BX + 1.06, 1.0, 1.95, .03, .06, CHROME, axis='x')
# touret à meuler
cyl(BX + .45, 1.06, -2.0, .05, .26, GREY, axis='z')
for s in (-1, 1):
    cyl(BX + .45, 1.1, -2.0 + s * .17, .1, .04, GREYL, axis='z', v=20)
    box(BX + .45, 1.15, -2.0 + s * .17, .24, .02, .08, GREY, 0)
# caisse à outils, burette, chiffon, lampe articulée
box(BX + .45, 1.08, .6, .32, .22, .62, RED, .015)
box(BX + .45, 1.22, .6, .04, .04, .4, BLACK, 0)
cyl(BX + .55, 1.03, -.4, .06, .14, OIL, v=12)
cyl(BX + .55, 1.12, -.4, .012, .16, CHROME, v=6, rot=(0, .7, 0))
box(BX + .62, .975, .1, .3, .03, .24, PAPER, .01, ry=.4)
box(BX + .2, .99, 1.2, .14, .04, .14, DARKST, 0)
cyl(BX + .2, 1.25, 1.2, .015, .5, GREY, v=6)
cyl(BX + .38, 1.5, 1.2, .015, .45, GREY, v=6, rot=(0, 1.1, 0))
cyl(BX + .58, 1.45, 1.2, .09, .14, BLACK, v=14, r2=.04, rot=(0, -2.2, 0))
# panneau perforé + outils accrochés
PX = BX + .035
box(PX, 1.95, 0, .03, 1.4, 4.4, PEG, 0)
box(PX + .02, 1.25, 0, .04, .04, 4.5, WOODD, 0)
box(PX + .02, 2.66, 0, .04, .04, 4.5, WOODD, 0)
# clés plates, de la plus grande à la plus petite
for k in range(9):
    L = .34 - k * .025
    z0 = -2.05 + k * .14
    box(PX + .04, 2.2, z0, .012, L, .025, CHROME, 0)
    tor(PX + .04, 2.2 + L / 2, z0, .03, .01, CHROME, axis='x', v=10, mv=5)
    tor(PX + .04, 2.2 - L / 2, z0, .025, .009, CHROME, axis='x', v=10, mv=5)
# marteau, maillet
cyl(PX + .05, 1.8, -.7, .018, .38, WOODD, v=8)
box(PX + .06, 2.0, -.7, .05, .05, .16, DARKST, .008)
cyl(PX + .05, 1.78, -.45, .02, .34, WOODD, v=8)
cyl(PX + .07, 1.97, -.45, .05, .14, RUB, axis='z', v=12)
# tournevis
for k in range(6):
    z0 = -.15 + k * .1
    cyl(PX + .05, 1.62, z0, .016, .12, [RED, YEL, BLUE][k % 3], v=8)
    cyl(PX + .05, 1.46, z0, .005, .2 + (k % 3) * .04, CHROME, v=6)
# pinces
for k in range(3):
    z0 = .55 + k * .16
    box(PX + .05, 1.75, z0 - .015, .012, .3, .018, DARKST, 0, rz=0, rx=.12)
    box(PX + .05, 1.75, z0 + .015, .012, .3, .018, DARKST, 0, rx=-.12)
    box(PX + .055, 1.66, z0, .014, .12, .05, RED, 0)
# scie à métaux
box(PX + .04, 2.25, .95, .01, .02, .6, GREY, 0)
box(PX + .04, 2.38, .95, .01, .26, .02, GREY, 0, rx=0)
box(PX + .04, 2.38, .67, .01, .26, .02, GREY, 0)
box(PX + .04, 2.5, .81, .01, .02, .3, GREY, 0)
# rallonge enroulée, clé à molette, cliquet, douilles
tor(PX + .07, 1.9, 1.6, .2, .025, YEL, axis='x', v=24, mv=6)
tor(PX + .07, 1.9, 1.6, .16, .025, YEL, axis='x', v=24, mv=6)
box(PX + .05, 2.25, 1.95, .012, .36, .04, CHROME, 0)
box(PX + .05, 2.45, 1.95, .03, .08, .1, CHROME, .01)
for k in range(8):
    cyl(PX + .06, 1.4, -2.0 + k * .12, .02 + k * .002, .05, CHROME, axis='x', v=10)
box(PX + .05, 1.37, -1.58, .03, .02, .96, DARKST, 0)
# étagère murale au-dessus du panneau : bidons, boîtes, bocaux
box(BX + .2, 2.95, .9, .36, .04, 2.6, WOOD, .005)
for zz in (-.3, 2.1):
    box(BX + .06, 2.84, zz, .04, .2, .04, DARKST, 0)
for k in range(6):
    zz = -.25 + k * .42
    if k % 3 == 0:
        box(BX + .2, 3.12, zz, .22, .3, .14, OIL, .01)
        cyl(BX + .2, 3.3, zz + .03, .025, .05, BLACK, v=8)
    elif k % 3 == 1:
        cyl(BX + .2, 3.08, zz, .09, .22, BLUE, v=14)
    else:
        box(BX + .2, 3.06, zz, .26, .18, .3, CARD, .005)
# pneus empilés dans les coins
def stack(x, z, n, rim_top=False):
    for k in range(n):
        tire(x + random.uniform(-.04, .04), .13 + k * .25, z + random.uniform(-.04, .04), 'y', R=.38, w=.24, rim=(rim_top and k == n - 1))
stack(BX + .9, -7.1, 4)
stack(BX + .9, 7.1, 5, True)
stack(BX + 2.4, -7.1, 3, True)
tire(BX + 2.25, .38, -6.25, 'z', R=.38, w=.24, rim=True)   # un pneu debout contre la pile
# panneau « tags » : le jeu peint NO COPS sur le fond à gauche

# ======================================================================
# 2. MUR z=-8 : servante d'atelier, moteur sur support, fûts, pièces accrochées
# ======================================================================
WZ = -8
# servante rouge à roulettes
SX0 = -6
box(SX0, .5, WZ + .36, 1.2, .82, .56, RED, .02)
for k in range(5):
    box(SX0, .2 + k * .15, WZ + .65, 1.1, .12, .02, REDD, .003)
    box(SX0, .22 + k * .15, WZ + .67, .5, .02, .02, CHROME, 0)
box(SX0, .97, WZ + .36, 1.24, .1, .6, GREY, .01)
box(SX0 - .3, 1.12, WZ + .36, .5, .2, .4, RED, .015)
for xx in (SX0 - .52, SX0 + .52):
    for zz in (WZ + .14, WZ + .58):
        cyl(xx, .05, zz, .045, .04, BLACK, axis='z', v=10)
cyl(SX0 + .3, 1.05, WZ + .3, .05, .02, CHROME, axis='y', v=10)
box(SX0 + .3, 1.04, WZ + .45, .3, .01, .03, CHROME, 0, ry=.5)
# moteur sur support (bloc, culasse, collecteur, volant moteur)
EX, EZ = 2.0, WZ + .75
box(EX, .06, EZ, 1.0, .06, .08, DARKST, 0)
box(EX, .06, EZ, .08, .06, .9, DARKST, 0)
box(EX - .42, .55, EZ, .06, .95, .06, DARKST, .005)
for zz in (-.38, .38):
    cyl(EX + .3, .04, EZ + zz, .04, .04, BLACK, axis='z', v=10)
cyl(EX - .42, .04, EZ, .04, .04, BLACK, axis='z', v=10)
box(EX - .2, .9, EZ, .4, .06, .06, DARKST, 0)
box(EX + .15, .95, EZ, .62, .5, .42, GREY, .03)
box(EX + .15, 1.28, EZ, .66, .16, .5, GREYL, .02)
box(EX + .15, 1.4, EZ, .6, .06, .3, RED, .015)
for k in range(4):
    cyl(EX - .05 + k * .14, 1.0, EZ - .27, .03, .12, CHROME, axis='z', v=8)
box(EX + .15, .98, EZ - .33, .62, .05, .05, CHROME, 0)
cyl(EX - .18, .92, EZ, .2, .04, DARKST, axis='x', v=24)
cyl(EX + .5, .88, EZ + .1, .07, .1, BLACK, axis='x', v=12)
# fûts d'huile (coin près de la porte)
for j, (dx, dz) in enumerate([(-.5, .55), (.2, .55), (-.15, 1.25)]):
    x0, z0 = 9 + dx, WZ + dz
    cyl(x0, .45, z0, .3, .88, [OIL, BLUE, GREY][j], v=24)
    for yy in (.28, .62):
        tor(x0, yy, z0, .3, .015, DARKST, v=24, mv=4)
    cyl(x0, .9, z0, .29, .02, DARKST, v=24)
    cyl(x0 + .15, .92, z0 + .05, .035, .03, DARKST, v=8)
cyl(8.8, 1.18, WZ + .55, .015, .5, GREY, v=6)
cyl(8.8, 1.45, WZ + .55, .1, .12, YEL, v=12, r2=.02)
# pièces accrochées au mur : pare-chocs, échappement, jantes, plaques
HZ = WZ + .05
box(-2.0, 3.2, HZ + .08, 2.0, .26, .12, GREY, .03)
box(-2.0, 3.06, HZ + .1, 1.6, .04, .1, BLACK, 0)
for xx in (-2.8, -1.2):
    cyl(xx, 3.4, HZ + .02, .015, .2, DARKST, v=6)
cyl(1.8, 2.55, HZ + .14, .05, 1.8, CHROME, axis='x', v=12)
cyl(2.9, 2.55, HZ + .14, .13, .5, CHROME, axis='x', v=16)
cyl(.6, 2.4, HZ + .14, .05, .5, CHROME, axis='x', v=12, rot=(0, math.pi / 2, .0))
for xx in (1.2, 2.5):
    box(xx, 2.68, HZ + .06, .03, .16, .12, DARKST, 0)
for k, xx in enumerate((-4.6, -3.85)):
    cyl(xx, 1.9 + k * .15, HZ + .1, .3, .16, GREYL, axis='z', v=24)
    cyl(xx, 1.9 + k * .15, HZ + .19, .08, .03, DARKST, axis='z', v=12)
    for a in range(5):
        aa = a * 2 * math.pi / 5
        box(xx + .16 * math.cos(aa), 1.9 + k * .15 + .16 * math.sin(aa), HZ + .19, .08, .1, .02, BLACK, 0, rz=0)
for k in range(3):
    box(-9.4 + k * .65, 2.2 + (k % 2) * .25, HZ + .02, .52, .12, .02, PAPER, .005, rx=0, rz=0)
    box(-9.4 + k * .65, 2.2 + (k % 2) * .25, HZ + .035, .4, .05, .01, BLACK, 0)
# enrouleur de tuyau d'air
cyl(6.4, 2.2, HZ + .16, .32, .18, YEL, axis='z', v=24)
cyl(6.4, 2.2, HZ + .26, .34, .02, DARKST, axis='z', v=24)
cyl(6.4, 2.2, HZ + .06, .34, .02, DARKST, axis='z', v=24)
bpy.ops.curve.primitive_bezier_curve_add()
cu = bpy.context.object
sp = cu.data.splines[0]
sp.bezier_points[0].co = G(6.4, 1.9, HZ + .18); sp.bezier_points[0].handle_left = G(6.4, 2.1, HZ + .18); sp.bezier_points[0].handle_right = G(6.45, 1.2, HZ + .3)
sp.bezier_points[1].co = G(6.9, .04, HZ + .9); sp.bezier_points[1].handle_left = G(6.6, .1, HZ + .8); sp.bezier_points[1].handle_right = G(7.2, 0, HZ + 1.0)
cu.data.bevel_depth = .02
cu.data.bevel_resolution = 2
cu.data.resolution_u = 10
bpy.ops.object.convert(target='MESH')
put(bpy.context.object, YEL)

# ======================================================================
# 3. MUR z=+8 : étagères métalliques, cric et chandelles, compresseur, capot et pare-chocs au mur
# ======================================================================
WZ2 = 8
SH0, SHL, SHD = -1.5, 3.4, .7
for xx in (SH0 - SHL / 2 + .03, SH0 + SHL / 2 - .03, SH0):
    for zz in (WZ2 - .05, WZ2 - SHD + .03):
        box(xx, 1.2, zz, .05, 2.4, .05, DARKST, 0)
for yy in (.12, .72, 1.32, 1.92, 2.38):
    box(SH0, yy, WZ2 - SHD / 2, SHL, .04, SHD, GREY, .005)
# contenu des étagères (rangée par rangée)
def shelf_row(y0):
    x = SH0 - SHL / 2 + .15
    while x < SH0 + SHL / 2 - .3:
        kind = random.random()
        if kind < .3:
            w = random.uniform(.35, .6); h = random.uniform(.22, .4)
            box(x + w / 2, y0 + h / 2, WZ2 - .36, w, h, random.uniform(.35, .5), CARD, .006)
            box(x + w / 2, y0 + h * .6, WZ2 - .59 + .0, w * .6, .06, .01, PAPER, 0)
            x += w + .05
        elif kind < .55:
            for k in range(3):
                cyl(x + .07 + k * .14, y0 + .13, WZ2 - .45 + (k % 2) * .08, .06, .26, [OIL, BLUE, GREEN][(k + int(y0 * 10)) % 3], v=12)
                cyl(x + .07 + k * .14, y0 + .28, WZ2 - .45 + (k % 2) * .08, .018, .05, BLACK, v=6)
            x += .45
        elif kind < .7:
            box(x + .18, y0 + .2, WZ2 - .38, .36, .4, .18, RED, .02)
            cyl(x + .18, y0 + .43, WZ2 - .38, .03, .1, BLACK, v=8)
            box(x + .25, y0 + .44, WZ2 - .38, .14, .03, .05, BLACK, 0)
            x += .45
        elif kind < .85:
            for k in range(2):
                cyl(x + .14, y0 + .02 + k * .04, WZ2 - .38, .14, .03, GREYL, v=24)
                cyl(x + .14, y0 + .05 + k * .04, WZ2 - .38, .06, .035, DARKST, v=12)
            x += .35
        else:
            for k in range(4):
                cyl(x + .05 + k * .09, y0 + .1, WZ2 - .35, .035, .2, [GREYL, RED, BLACK, YEL][k], v=8)
                cyl(x + .05 + k * .09, y0 + .22, WZ2 - .35, .02, .04, BLACK, v=6)
            x += .4
for yy in (.14, .74, 1.34, 1.94):
    shelf_row(yy)
# cric rouleur et chandelles
JX, JZ = -5.6, WZ2 - .45
box(JX, .12, JZ, .9, .12, .34, RED, .02)
for xx in (JX - .35, JX + .35):
    for zz in (JZ - .2, JZ + .2):
        cyl(xx, .05, zz, .05, .04, BLACK, axis='z', v=10)
box(JX + .5, .26, JZ, .5, .06, .1, RED, .01, rz=0, rx=0)
cyl(JX + .55, .3, JZ, .05, .08, DARKST, v=12)
cyl(JX - .7, .5, JZ, .015, 1.0, CHROME, v=6, rot=(0, -1.0, 0))
for k, xx in enumerate((JX - 1.2, JX - .9, JX + 1.0)):
    cyl(xx, .18, JZ - .05, .12, .36, YEL, v=4, r2=.05)
    cyl(xx, .42, JZ - .05, .025, .2, CHROME, v=8)
    box(xx, .53, JZ - .05, .08, .03, .05, DARKST, 0)
# capot et pare-chocs accrochés au mur (au-dessus du cric)
HZ2 = WZ2 - .07
box(-7.2, 2.4, HZ2 - .04, 1.6, 1.1, .05, GREYL, .04, rx=0)
box(-7.2, 2.4, HZ2 - .08, 1.2, .05, .02, GREY, 0)
box(-7.2, 2.0, HZ2 - .08, .5, .12, .02, BLACK, 0)
for xx in (-7.8, -6.6):
    box(xx, 3.0, HZ2 - .03, .04, .1, .08, DARKST, 0)
box(-4.6, 2.9, HZ2 - .08, .26, 1.8, .1, GREY, .03)
# compresseur (cuve couchée, moteur, manomètre, tuyau enroulé)
CX, CZ = 8.8, WZ2 - 1.1
cyl(CX, .42, CZ, .32, 1.1, RED, axis='x', v=24, bv=.03)
for xx in (CX - .4, CX + .4):
    box(xx, .08, CZ, .06, .14, .5, DARKST, 0)
box(CX - .15, .86, CZ, .45, .28, .3, DARKST, .02)
cyl(CX + .25, .86, CZ, .1, .2, BLACK, axis='x', v=16)
cyl(CX + .25, .86, CZ - .14, .16, .03, GREYL, axis='z', v=20)
cyl(CX + .4, .78, CZ + .15, .05, .02, PAPER, axis='z', v=12)
tor(CX - .1, .8, CZ + .42, .22, .02, BLACK, axis='z', v=24, mv=6)
tor(CX - .1, .8, CZ + .42, .18, .02, BLACK, axis='z', v=24, mv=6)
# tableau électrique et néon de sécurité près de la porte
box(9.88, 2.6, 6.0, .14, .8, .6, GREY, .02)
box(9.8, 2.6, 6.0, .02, .6, .02, BLACK, 0)
for k in range(3):
    cyl(9.85, 1.2 + k * .5, 5.72, .02, .02, GREY, v=6, axis='x')
cyl(9.9, 1.9, 5.72, .02, 1.4, GREY, v=6)

# ======================================================================
# 4. MUR DE LA PORTE (x=10) et plafond : extincteur, panneau, palan, câbles
# ======================================================================
cyl(9.86, .95, 4.4, .09, .55, RED, v=16)
cyl(9.86, 1.27, 4.4, .05, .1, DARKST, v=10)
box(9.86, 1.32, 4.33, .03, .03, .14, BLACK, 0)
box(9.92, .45, 4.4, .04, .02, .22, DARKST, 0)
box(9.9, 2.0, -5.5, .03, .6, .9, PAPER, .005)
box(9.88, 2.05, -5.5, .02, .16, .7, RED, 0)
box(9.88, 1.85, -5.5, .02, .05, .6, BLACK, 0)
# palan à chaîne pendu à une poutre (x=1), au-dessus du passage
for k in range(20):
    tor(1.0, 4.75 - k * .065, -.2, .025, .008, DARKST, axis='x' if k % 2 else 'z', v=8, mv=4)
box(1.0, 3.42, -.2, .2, .26, .14, YEL, .02)
tor(1.0, 3.18, -.2, .05, .012, DARKST, axis='z', v=12, mv=4)
for k in range(28):
    tor(1.1, 4.75 - k * .066, -.05, .02, .007, DARKST, axis='x' if k % 2 else 'z', v=8, mv=4)
# chemin de câbles et ampoule de chantier au-dessus de l'établi
box(-11.6, 4.95, 0, .12, .05, 15.4, DARKST, 0)
cyl(-11.6, 4.6, 1.2, .006, .7, BLACK, v=4)
cyl(-11.6, 4.18, 1.2, .06, .14, BLACK, v=10, r2=.03)


# ======================================================================
# 5. DE QUOI REMPLIR : armoire, rack à pneus, affiches, poste à souder, échelle, 2e étagère, grue d'atelier, établi d'angle
# ======================================================================
def poster(x, y, z, w, h, face, kind=0):
    """Affiche papier sur un mur ; face = 'x+' (mur du fond), 'z+' (mur z=-8), 'z-' (mur z=+8), 'x-' (mur de la porte)."""
    t = .01
    if face in ('x+', 'x-'):
        sx, sz = t, w
        dx, dz = (.012 if face == 'x+' else -.012), 0
    else:
        sx, sz = w, t
        dx, dz = 0, (.012 if face == 'z+' else -.012)
    box(x, y, z, sx, h, sz, PAPER, 0)
    def ink(u, v, uw, vh, m=BLACK):
        if face in ('x+', 'x-'):
            box(x + dx, y + v, z + u, t, vh, uw, m, 0)
        else:
            box(x + u, y + v, z + dz, uw, vh, t, m, 0)
    if kind == 0:      # affiche de course : bandeau, silhouette de voiture, damier
        ink(0, h * .34, w * .84, h * .14, RED)
        ink(0, -h * .02, w * .62, h * .12)
        ink(-w * .08, h * .09, w * .3, h * .1)
        for k in range(6):
            ink(-w * .3 + k * w * .12, -h * .36, w * .06, h * .06)
            ink(-w * .24 + k * w * .12, -h * .3, w * .06, h * .06)
    elif kind == 1:    # calendrier : en-tête + grille
        ink(0, h * .3, w * .8, h * .3, GREY)
        for r in range(4):
            ink(0, -h * .05 - r * h * .1, w * .8, h * .012)
    else:              # avis de recherche
        ink(0, h * .36, w * .7, h * .1)
        ink(0, h * .02, w * .5, h * .46, GREY)
        ink(0, -h * .38, w * .6, h * .06, RED)

# mur du fond, à gauche de l'établi : grande armoire métallique (portes, poignées, aération)
AZ = -4.4
box(BX + .3, 1.0, AZ, .55, 2.0, 1.3, GREY, .015)
box(BX + .58, 1.0, AZ, .01, 1.94, .01, BLACK, 0)
for s in (-1, 1):
    box(BX + .59, 1.05, AZ + s * .08, .03, .2, .02, CHROME, 0)
    for k in range(5):
        box(BX + .58, 1.75 - k * .05, AZ + s * .35, .01, .015, .3, DARKST, 0)
box(BX + .3, 2.1, AZ, .4, .2, .6, CARD, .005)
cyl(BX + .3, 2.17, AZ + .5, .1, .14, OIL, v=12)
poster(BX + .01, 3.0, AZ - 1.2, .7, 1.0, 'x+', 0)
# mur du fond, à droite : rack à pneus sur deux niveaux
RZ = 4.5
for zz in (RZ - 1.2, RZ + 1.2):
    box(BX + .3, 1.15, zz, .05, 2.3, .05, DARKST, 0)
    box(BX + .55, 1.15, zz, .05, 2.3, .05, DARKST, 0)
for yy in (.5, 1.55):
    for xx in (BX + .3, BX + .55):
        cyl(xx, yy, RZ, .025, 2.4, CHROME, axis='z', v=8)
    for k in range(4):
        tire(BX + .43, yy + .36, RZ - .9 + k * .6, 'z', R=.36, w=.22, rim=(k % 2 == 0))
poster(BX + .01, 3.0, RZ + .2, .6, .8, 'x+', 1)
box(BX + .01, 3.6, 0, .01, .05, 3.0, DARKST, 0)

# mur z=-8 : poste à souder sur chariot, échelle appuyée, affiches, bac de vidange
WX = -8.6
box(WX, .45, WZ + .4, .6, .5, .45, BLUE, .02)
box(WX, .17, WZ + .4, .7, .04, .5, DARKST, 0)
for xx in (WX - .3, WX + .3):
    cyl(xx, .1, WZ + .4, .1, .05, BLACK, axis='z', v=14)
cyl(WX - .15, 1.1, WZ + .25, .1, 1.1, GREEN, v=14)
cyl(WX - .15, 1.68, WZ + .25, .03, .08, CHROME, v=8)
tor(WX + .15, .85, WZ + .62, .14, .015, BLACK, axis='z', v=20, mv=5)
box(WX + .12, .76, WZ + .62, .05, .06, .12, GREY, .005)
box(WX + .1, .9, WZ + .2, .2, .25, .02, BLACK, .005)
# échelle
for s in (-.22, .22):
    box(4.4 + s, 1.45, WZ + .35, .05, 2.9, .04, GREYL, 0, rx=-.12)
for k in range(8):
    box(4.4, .3 + k * .34, WZ + .5 - k * .041, .44, .03, .04, GREYL, 0)
poster(-7.9, 2.3, WZ + .01, .7, 1.0, 'z+', 2)
poster(-.6, 1.9, WZ + .01, .55, .75, 'z+', 1)
poster(7.6, 2.0, WZ + .01, .8, 1.1, 'z+', 0)
box(-1.0, .03, WZ + .9, .8, .06, .5, DARKST, .01)
box(-1.0, .061, WZ + .9, .7, .005, .4, BLACK, 0)

# mur z=+8 : deuxième étagère (pare-brise, jantes, cartons), grue d'atelier, établi d'angle et étau
SH1 = 3.6
for xx in (SH1 - 1.15, SH1 + 1.15, SH1):
    for zz in (WZ2 - .05, WZ2 - .65):
        box(xx, 1.2, zz, .05, 2.4, .05, DARKST, 0)
for yy in (.12, .8, 1.5, 2.38):
    box(SH1, yy, WZ2 - .35, 2.3, .04, .7, GREY, .005)
random.seed(19)
for yy in (.14, .82, 1.52):
    x = SH1 - 1.0
    while x < SH1 + .9:
        if random.random() < .5:
            w = random.uniform(.35, .55); h = random.uniform(.25, .45)
            box(x + w / 2, yy + h / 2, WZ2 - .38, w, h, .5, CARD, .006)
            x += w + .06
        else:
            for k in range(2):
                cyl(x + .17, yy + .17 + k * .0, WZ2 - .25 - k * .25, .17, .1, GREYL, axis='z', v=20)
                cyl(x + .17, yy + .17, WZ2 - .2 - k * .25, .06, .11, DARKST, axis='z', v=10)
            x += .4
box(SH1, 2.55, WZ2 - .35, 1.9, .3, .55, CARD, .006)
# grue d'atelier (jaune)
GXc = 6.4
box(GXc, .08, WZ2 - .55, 1.3, .08, .08, YEL, .01)
for zz in (-.3, .3):
    box(GXc + .55, .08, WZ2 - .55 + zz, .08, .08, .08, YEL, 0)
    cyl(GXc + .6, .05, WZ2 - .55 + zz * 1.6, .05, .04, BLACK, axis='z', v=10)
box(GXc - .55, 1.0, WZ2 - .55, .1, 1.9, .1, YEL, .01)
box(GXc - .05, 1.9, WZ2 - .55, 1.2, .1, .1, YEL, .01, rz=0, ry=0)
box(GXc - .05, 1.85, WZ2 - .55, 1.2, .08, .08, YEL, .01)
cyl(GXc - .3, 1.3, WZ2 - .55, .04, .9, RED, v=10, rot=(0, -.6, 0))
for k in range(6):
    tor(GXc + .5, 1.75 - k * .06, WZ2 - .55, .02, .007, DARKST, axis='x' if k % 2 else 'z', v=8, mv=4)
tor(GXc + .5, 1.36, WZ2 - .55, .05, .012, DARKST, axis='z', v=12, mv=4)
# établi d'angle (fond / mur z=+8) avec étau, chiffons, lampe baladeuse
box(-9.6, .9, WZ2 - .4, 1.6, .07, .7, WOOD, .01)
for xx in (-10.35, -8.85):
    for zz in (WZ2 - .1, WZ2 - .7):
        box(xx, .44, zz, .06, .88, .06, DARKST, 0)
box(-9.6, .25, WZ2 - .4, 1.5, .04, .6, WOODD, 0)
for k in range(3):
    box(-10.1 + k * .5, .4, WZ2 - .4, .4, .26, .45, CARD, .005)
box(-9.0, 1.02, WZ2 - .5, .16, .14, .26, DARKST, .01)
box(-9.6, .955, WZ2 - .3, .3, .02, .2, PAPER, .008, ry=.5)
cyl(-10.1, 1.05, WZ2 - .3, .05, .22, GREY, v=10)
cyl(-10.1, 1.2, WZ2 - .3, .07, .08, PAPER, v=12)
poster(-9.6, 1.85, WZ2 - .01, .6, .8, 'z-', 2)
poster(-3.3, 2.2, WZ2 - .01, .7, .95, 'z-', 0)
# fils et câbles qui pendent du plafond, gaine électrique le long des murs
for (x0, z0, L) in ((-3.5, 2.5, .9), (5.0, -3.0, .7), (-7.0, -2.0, 1.1)):
    cyl(x0, 5.2 - L / 2, z0, .006, L, BLACK, v=4)
    cyl(x0, 5.2 - L - .1, z0, .07, .16, BLACK, v=10, r2=.03)
box(0, 4.6, WZ + .03, 21.5, .05, .05, DARKST, 0)
box(0, 4.6, WZ2 - .03, 21.5, .05, .05, DARKST, 0)


# ======================================================================
# 6. LE HAUT DES MURS : portières, ailes, enjoliveurs, jantes, pots d'échappement accrochés ; plots
# ======================================================================
def door_panel(x, y, z, face, flip=1):
    """Portière accrochée à plat sur un mur z (face 'z+' mur z=-8, 'z-' mur z=+8)."""
    dz = .05 if face == 'z+' else -.05
    box(x, y, z + dz, 1.1, .9, .06, GREYL, .02)
    box(x + .08 * flip, y + .2, z + dz * 1.6, .7, .35, .02, BLACK, .005)
    box(x - .4 * flip, y - .05, z + dz * 1.7, .12, .03, .03, CHROME, 0)
    box(x, y + .47, z + dz * .4, .06, .08, .06, DARKST, 0)

def hubcap(x, y, z, axis='z', r=.2):
    cyl(x, y, z, r, .04, GREYL, axis=axis, v=20)
    cyl(x, y, z, r * .55, .06, CHROME, axis=axis, v=16)
    cyl(x, y, z, r * .18, .08, BLACK, axis=axis, v=8)

# mur z=-8
door_panel(-10.0, 3.5, WZ, 'z+')
door_panel(-8.7, 3.6, WZ, 'z+', -1)
for k in range(4):
    hubcap(-.7 + k * .5, 3.95 - (k % 2) * .15, WZ + .04, 'z')
for k in range(3):
    xx = 7.4 + k * .75
    cyl(xx, 3.3, WZ + .1, .3, .16, GREYL, axis='z', v=24)
    cyl(xx, 3.3, WZ + .19, .1, .03, DARKST, axis='z', v=12)
    box(xx, 3.62, WZ + .05, .04, .08, .1, DARKST, 0)
box(-4.0, 3.75, WZ + .06, 1.4, .5, .08, GREY, .04)     # aile avant
box(-4.0, 3.75, WZ + .1, .9, .26, .02, BLACK, .005)
# mur z=+8
door_panel(-10.2, 3.3, WZ2, 'z-')
for k in range(3):
    cyl(.8 + k * .05, 3.4 + k * .28, WZ2 - .15, .045, 2.0, CHROME, axis='x', v=12)
cyl(2.0, 3.96, WZ2 - .15, .12, .45, CHROME, axis='x', v=16)
for xx in (0, 1.6):
    box(xx, 4.1, WZ2 - .07, .03, .9, .14, DARKST, 0)
for k in range(5):
    hubcap(7.3 + k * .5, 3.5 + (k % 2) * .25, WZ2 - .04, 'z', r=.19)
for k in range(2):
    tire(-2.4 + k * 1.0, 3.55, WZ2 - .18, 'z', R=.36, w=.22)
    box(-2.4 + k * 1.0, 3.95, WZ2 - .1, .05, .12, .2, DARKST, 0)
# mur du fond, en hauteur : enjoliveurs et affiche
for k in range(4):
    hubcap(BX + .04, 3.55 + (k % 2) * .3, -7.0 + k * .5, 'x', r=.18)
poster(BX + .01, 3.4, 6.7, .7, 1.0, 'x+', 2)
# mur de la porte : panneau à tuyaux et câbles de démarrage
box(9.93, 2.0, -6.8, .04, 1.2, 1.2, PEG, 0)
for k in range(3):
    tor(9.82, 2.1, -7.15 + k * .35, .14, .015, [BLACK, RED, YEL][k], axis='x', v=20, mv=5)
    box(9.85, 2.25, -7.15 + k * .35, .08, .04, .04, DARKST, 0)
# plots de chantier empilés près de la porte
for k in range(4):
    cyl(9.3, .3 + k * .09, -4.6, .18 - k * .005, .6, OIL, v=14, r2=.03)
box(9.3, .02, -4.6, .42, .04, .42, BLACK, 0)
cyl(8.7, .28, -5.1, .17, .56, OIL, v=14, r2=.03)
box(8.7, .02, -5.1, .4, .04, .4, BLACK, 0)

# ---------- sortie ----------
bpy.ops.object.select_all(action='DESELECT')
for o in OBJS:
    o.select_set(True)
bpy.context.view_layer.objects.active = OBJS[0]
for o in OBJS:
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
bpy.context.view_layer.objects.active = OBJS[0]
bpy.ops.object.join()
J = bpy.context.object
J.name = 'garage_interieur'
for p in J.data.polygons:
    p.use_smooth = False
bpy.ops.object.select_all(action='DESELECT')
J.select_set(True)
print('faces', len(J.data.polygons), 'matériaux', len(J.data.materials))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
print('écrit', OUT)
