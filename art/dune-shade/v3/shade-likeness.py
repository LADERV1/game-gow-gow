"""Build the editable V3 likeness study in Blender. Run with -b --python."""
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent
OUT = ROOT
REFERENCE = OUT / "Dune-Shade-Character-Sheet-v3.png"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 720
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Warm gray studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.23,.18,.25,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .34

def linear(value):
    return value / 12.92 if value <= .04045 else ((value+.055)/1.055)**2.4

def rgb(hexcode):
    return tuple(linear(int(hexcode[i:i+2],16)/255) for i in (0,2,4))+(1,)

def material(name, shade, light=None, rough=.5, metallic=0, fibers=0):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=rgb(shade)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bs=nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=rgb(shade)
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=rough
    if light:
        fine=nodes.new('ShaderNodeTexNoise')
        fine.inputs['Scale'].default_value=42 if fibers else 10
        fine.inputs['Detail'].default_value=3
        spectrum=nodes.new('ShaderNodeValToRGB')
        spectrum.color_ramp.elements[0].position=.16
        spectrum.color_ramp.elements[0].color=rgb(shade)
        spectrum.color_ramp.elements[1].position=.84
        spectrum.color_ramp.elements[1].color=rgb(light)
        links.new(fine.outputs['Fac'],spectrum.inputs[0])
        links.new(spectrum.outputs[0],bs.inputs['Base Color'])
        if fibers:
            bump=nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value=fibers
            bump.inputs['Distance'].default_value=.018
            links.new(fine.outputs['Fac'],bump.inputs['Height'])
            links.new(bump.outputs[0],bs.inputs['Normal'])
            bs.inputs['Sheen Weight'].default_value=.15
    return mat

hood=material("Hood | raised wool nap","2D203B","45314E",.78,fibers=.075)
jacket=material("Quilted tunic","21172A","382A42",.82,fibers=.16)
coat=material("Wine coat | woven wool","3D1C3B","63324F",.78,fibers=.10)
lining=material("Warm salmon binding","944D41","DA9679",.73,fibers=.12)
binding=material("Hood | purple piping","69305F","B359A1",.66,fibers=.11)
silk=material("Violet scarf | woven surface","531079","B32CC6",.54,fibers=.09)
scarf_back=material("Scarf underside","351341","672681",.65,fibers=.12)
dye=material("Scarf end | coral dye","8F365E","D97E85",.58,fibers=.13)
wrap=material("Dusty linen","735046","AA8065",.88,fibers=.10)
wrap_edge=material("Linen edge","966F59","D2A68A",.8,fibers=.19)
pants=material("Charcoal trousers","1D1723","3A2D40",.83,fibers=.14)
leather=material("Oiled leather","38212A","815848",.59,fibers=.17)
glove=material("Supple plum leather","38243E","4F3554",.48,fibers=.045)
thread=material("Copper thread","B3765C","EBB088",.76)
brass=material("Antique brass","B47839","D5A259",.31,.69)
plate=material("Blued shoulder plate","303347","6A637F",.47,.43)
steel=material("Forged steel","B091AA","C6ADC2",.27,.71)
edge=material("Polished blade edge","DEC9D0","FFF1DE",.24,.58)
ink=material("Face shadow","07050B",rough=1)
ivory=material("Eyes","FFF1D9",rough=.69)
eye_shader=ivory.node_tree.nodes.get('Principled BSDF')
eye_shader.inputs['Emission Color'].default_value=rgb('FFD7C3')
eye_shader.inputs['Emission Strength'].default_value=.4

def collection(name):
    col=bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col

costume=collection("01 Costume")
head=collection("02 Hood and veil")
arms=collection("03 Arms and hand poses")
legs=collection("04 Legs and boots")
gear=collection("05 Matched jambiyas and throwing spike")
cloth=collection("06 Scarf")
review=collection("07 Review studio and reference")
current=costume

def assign(obj, name, mat):
    obj.name=name
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    current.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj

def mesh(name, vertices, faces, mat, smooth=True, subdiv=0):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    current.objects.link(obj)
    data.materials.append(mat)
    for p in data.polygons:
        p.use_smooth=smooth
    if subdiv:
        mod=obj.modifiers.new("Smooth shaped surface","SUBSURF")
        mod.levels=subdiv
        mod.render_levels=subdiv
    return obj

def curve(name, coords, mat, radius=.012, closed=False, rounded=True):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'
    data.resolution_u=12
    data.bevel_depth=radius
    data.bevel_resolution=3
    data.use_fill_caps=True
    spline=data.splines.new('BEZIER' if rounded else 'POLY')
    if rounded:
        spline.bezier_points.add(len(coords)-1)
        for p, co in zip(spline.bezier_points,coords):
            p.co=co
            p.handle_left_type=p.handle_right_type='AUTO'
    else:
        spline.points.add(len(coords)-1)
        for p,co in zip(spline.points,coords):
            p.co=(*co,1)
    spline.use_cyclic_u=closed
    obj=bpy.data.objects.new(name,data)
    current.objects.link(obj)
    data.materials.append(mat)
    return obj

def ellipsoid(name, location, scale, mat, euler=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=location)
    obj=assign(bpy.context.object,name,mat)
    obj.scale=scale
    obj.rotation_euler=euler
    for p in obj.data.polygons:
        p.use_smooth=True
    return obj

def strip(name, rows, mat, thickness=.022, subdiv=1, underside=None):
    width=len(rows[0])
    vertices=[v for row in rows for v in row]
    faces=[]
    for i in range(len(rows)-1):
        for j in range(width-1):
            n=i*width+j
            faces.append((n,n+1,n+width+1,n+width))
    obj=mesh(name,vertices,faces,mat,True,subdiv)
    mod=obj.modifiers.new("Garment thickness",'SOLIDIFY')
    mod.thickness=thickness
    if underside:
        obj.data.materials.append(underside)
        mod.material_offset=1
        mod.material_offset_rim=1
    return obj

def loft(name, rings, mat, steps=36, folds=0, subdiv=1):
    vertices=[]
    for i,(x,y,z,rx,ry) in enumerate(rings):
        for j in range(steps):
            a=j*math.tau/steps
            f=1+folds*(.65*math.sin(5*a+i*1.1)+.35*math.sin(9*a-i*.6))
            vertices.append((x+rx*math.cos(a)*f,y+ry*math.sin(a)*f,z))
    faces=[tuple(reversed(range(steps)))]
    for i in range(len(rings)-1):
        for j in range(steps):
            n=i*steps+j
            k=i*steps+(j+1)%steps
            faces.append((n,k,k+steps,n+steps))
    faces.append(tuple(range((len(rings)-1)*steps,len(rings)*steps)))
    return mesh(name,vertices,faces,mat,True,subdiv)

def sleeve(name, a, b, profile, mat, flutes=0, steps=24):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    across=axis.cross(Vector((0,-1,0))).normalized()
    depth=across.cross(axis).normalized()
    vertices=[]
    for t, radius, flat in profile:
        mid=a.lerp(b,t)
        for j in range(steps):
            angle=j*math.tau/steps
            f=1+flutes*math.sin(5*angle+18*t)
            vertices.append(mid+across*(math.cos(angle)*radius*f)+depth*(math.sin(angle)*flat*radius*f))
    faces=[tuple(reversed(range(steps)))]
    for i in range(len(profile)-1):
        for j in range(steps):
            n=i*steps+j
            k=i*steps+(j+1)%steps
            faces.append((n,k,k+steps,n+steps))
    faces.append(tuple(range((len(profile)-1)*steps,len(profile)*steps)))
    return mesh(name,vertices,faces,mat,True,1)

def band(name, a, b, t, width, radius, mat, phase=.0):
    a,b=Vector(a),Vector(b)
    vector=b-a
    axis=vector.normalized()
    across=axis.cross(Vector((0,-1,0))).normalized()
    depth=across.cross(axis).normalized()
    rows=[]
    for i in range(33):
        u=i/32
        angle=math.tau*u+phase
        middle=a+vector*(t+.065*(u-.5))
        side=across*math.cos(angle)+depth*math.sin(angle)*.91
        rows.append([middle+side*(radius+off)+axis*(height*width) for height,off in [(-.52,-.003),(-.35,.005),(.05,.011),(.37,.006),(.52,-.002)]])
    return strip(name,rows,mat,.011,1)

# Fitted torso and offset breast seam. The torso narrows into the belt.
loft("Tailored torso",[(0,.07,.95,.20,.13),(0,.045,1.03,.312,.215),(0,.04,1.19,.303,.22),(0,.055,1.36,.33,.227),(0,.07,1.52,.39,.22),(0,.075,1.65,.34,.193),(0,.045,1.72,.21,.15),(0,.029,1.76,.16,.122)],jacket,folds=.047)
loft("Crossed fabric waistband",[(0,.05,1.03,.324,.23),(0,.05,1.055,.34,.244),(0,.051,1.17,.341,.244),(0,.051,1.21,.323,.218)],coat,folds=.022)
for i in range(3):
    z=1.085+i*.038
    curve("Sash fold",[(-.315,-.028,z),(-.215,-.165,z-.022),(0,-.202,z-.012),(.195,-.167,z+.021),(.305,-.038,z+.016)],hood,.013)
loft("Waist leather belt",[(0,.048,1.052,.341,.249),(0,.048,1.06,.358,.257),(0,.048,1.127,.356,.256),(0,.048,1.136,.341,.249)],leather)
curve("Buckle",[(-.078,-.225,1.058),(.073,-.225,1.058),(.077,-.225,1.132),(-.073,-.225,1.134)],brass,.012,True,False)
curve("Buckle prong",[(-.062,-.238,1.1),(.043,-.236,1.1)],brass,.009)
strap=[(.33,-.105,1.626),(.235,-.177,1.564),(.09,-.202,1.445),(-.095,-.215,1.31),(-.273,-.151,1.174)]
strip("Leather shoulder harness",[[(x-.030,y,z+.028),(x,y-.008,z),(x+.030,y,z-.028)] for x,y,z in strap],leather,.023,2)
for d in [-1,1]:
    curve("Harness edge",[ (x+.029*d,y-.012,z-.023*d) for x,y,z in strap],thread,.0037)
curve("Harness keeper",[(.100,-.217,1.487),(.152,-.210,1.437),(.118,-.216,1.408),(.067,-.222,1.456)],brass,.006,True,False)
for t in [0,.35,.7]:
    x=-.13+.16*t
    ellipsoid("Punched strap hole",(x,-.225,1.29+.12*t),(.006,.003,.006),jacket)

back_strap=[(-.263,.239,1.619),(-.163,.277,1.524),(-.010,.279,1.425),(.154,.279,1.292),(.308,.204,1.12)]
strip("Rear cross-body harness",[[(x-.034,y,z-.030),(x,y+.006,z),(x+.034,y,z+.030)] for x,y,z in back_strap],leather,.019,2)
for d in [-1,1]:
    curve("Rear strap edge",[(x+d*.028,y+.009,z+d*.024) for x,y,z in back_strap],thread,.0038)

# Four separate panels with drafted contours, raised trim, and room around knees.
for side in [-1,1]:
    front_rows=[[(side*x,y,z) for x,y,z in row] for row in [
        [(.023,-.226,1.073),(.118,-.240,1.072),(.232,-.213,1.067),(.325,-.143,1.047)],
        [(.041,-.230,1.015),(.150,-.263,1.003),(.276,-.241,.987),(.381,-.164,.955)],
        [(.073,-.221,.869),(.201,-.292,.851),(.346,-.264,.819),(.451,-.165,.756)],
        [(.145,-.210,.733),(.274,-.280,.700),(.392,-.238,.681),(.499,-.157,.619)],
        [(.252,-.188,.566),(.315,-.229,.651),(.417,-.209,.663),(.508,-.147,.604)],
    ]]
    strip("Front coat panel",front_rows if side<0 else [row[::-1] for row in front_rows],coat,.027,2,hood)
    border=[row[0] for row in front_rows]+front_rows[-1][1:]+[row[-1] for row in front_rows[-2::-1]]
    curve("Coral hem",border,lining,.015,rounded=False)
    points=[(side*.27,-.270,.742),(side*.317,-.274,.790),(side*.367,-.262,.750),(side*.323,-.256,.702)]
    curve("Embroidered lozenge",points,lining,.008,True,False)
    rear_rows=[[(side*x,y,z) for x,y,z in row] for row in [
        [(.035,.259,1.071),(.161,.299,1.062),(.287,.253,1.053),(.325,.183,1.043)],
        [(.039,.265,.982),(.179,.315,.961),(.329,.271,.926),(.39,.195,.903)],
        [(.065,.296,.829),(.217,.369,.794),(.38,.326,.762),(.456,.229,.736)],
        [(.126,.314,.722),(.246,.361,.623),(.405,.309,.652),(.492,.215,.654)]
    ]]
    strip("Rear coat panel",rear_rows if side>0 else [row[::-1] for row in rear_rows],coat,.024,2,hood)
    rear_border=[row[0] for row in rear_rows]+rear_rows[-1][1:]+[row[-1] for row in rear_rows[-2::-1]]
    curve("Rear coral hem",rear_border,lining,.015,rounded=False)

current=legs
for side in [-1,1]:
    thigh=(side*.202,.072,1.025)
    ankle=(side*.501,.061,.180)
    sleeve("Heavy trousers",thigh,ankle,[(0,.19,.94),(.12,.218,.86),(.34,.212,.94),(.49,.166,1.02),(.66,.124,.81),(.87,.105,.85),(1,.095,.86)],pants,.066)
    knee=(side*.367,.061,.603)
    sleeve("Linen wrapped shin",knee,ankle,[(0,.152,1),(.06,.166,.93),(.32,.172,.88),(.73,.148,.89),(.96,.136,.91),(1,.122,.86)],wrap,.035)
    for i in range(5):
        band("Overlapping shin wrap",knee,ankle,.19+i*.163,.102,.166-i*.006,wrap if i%2 else wrap_edge,i*.73)
    x=side*.545
    boot_parts_before=set(legs.objects)
    loft("Stitched boot upper",[(x,-.066,.043,.184,.259),(x,-.08,.058,.191,.266),(x,-.072,.095,.194,.259),(x,-.051,.145,.179,.241),(x,.012,.204,.146,.177),(x,.052,.252,.128,.137)],leather,folds=.019)
    loft("Rounded rubber sole",[(x,-.084,.004,.193,.268),(x,-.084,.012,.199,.275),(x,-.086,.061,.202,.277),(x,-.082,.078,.182,.260)],jacket)
    curve("Boot welt stitch",[(x-.18,-.145,.086),(x-.131,-.273,.086),(x,-.34,.089),(x+.139,-.269,.09),(x+.183,-.136,.09)],thread,.004)
    curve("Boot toe seam",[(x-.159,-.196,.131),(x-.091,-.232,.167),(x,-.237,.176),(x+.091,-.232,.167),(x+.158,-.192,.128)],leather,.009)
    quarter=[(x+side*.178,-.172,.12),(x+side*.153,-.075,.162),(x+side*.127,.026,.202)]
    curve("Boot quarter seam",quarter,thread,.0042)
    boot_axis=Vector((x,.053,0))
    rotation=Matrix.Translation(boot_axis) @ Matrix.Rotation(side*.48,4,'Z') @ Matrix.Translation(-boot_axis)
    for part in set(legs.objects)-boot_parts_before:
        part.matrix_world=rotation @ part.matrix_world

current=arms
hands={}
for side in [-1,1]:
    shoulder=(side*.331,.045,1.557)
    elbow=(side*.514,.011,1.343)
    wrist=(side*.654,-.061,1.160)
    sleeve("Tailored upper arm",shoulder,elbow,[(0,.14,1),(.12,.155,.92),(.38,.156,.91),(.72,.126,.93),(1,.116,.93)],jacket,.055)
    sleeve("Wrapped forearm",elbow,wrist,[(0,.109,.92),(.12,.129,.91),(.41,.123,.92),(.76,.094,.94),(.93,.088,.91),(1,.081,.91)],wrap,.059)
    for i in range(4):
        band("Forearm linen wrap",elbow,wrist,.10+i*.16,.061,.136-i*.008,wrap,side*i*.36)
    sleeve("Plum gauntlet",elbow,wrist,[(.63,.102,1),(.66,.115,1),(.76,.110,1),(1.03,.095,1),(1.11,.086,1)],hood)
    band("Gauntlet leather rim",elbow,wrist,.72,.031,.115,leather,.4)
    band("Gauntlet wrist binding",elbow,wrist,1.01,.021,.094,binding,.3)
    hands[side]=(side*.722,-.105,1.113)
# His right shoulder (camera left) carries its own shaped, brass-edged plate.
pauldron=[
    [(-.206,-.094,1.61),(-.267,-.138,1.674),(-.354,-.139,1.677),(-.423,-.115,1.602)],
    [(-.211,-.131,1.59),(-.293,-.158,1.708),(-.382,-.125,1.708),(-.471,-.084,1.606)],
    [(-.240,-.168,1.545),(-.335,-.183,1.612),(-.438,-.132,1.622),(-.488,-.065,1.55)],
    [(-.252,-.162,1.529),(-.335,-.171,1.558),(-.442,-.122,1.577),(-.481,-.052,1.54)]
]
strip("Blued shaped shoulder guard",pauldron,plate,.039,2,leather)
curve("Brass edge on guard",[pauldron[0][0],pauldron[0][1],pauldron[0][2],pauldron[1][-1],*pauldron[-1][::-1]],brass,.018)
curve("Brass inset lozenge",[(-.289,-.190,1.602),(-.339,-.176,1.658),(-.402,-.154,1.632),(-.358,-.181,1.585)],brass,.006,True,False)
for x,y,z in [(-.267,-.17,1.573),(-.455,-.113,1.568)]:
    ellipsoid("Guard rivet",(x,y,z),(.016,.011,.016),brass)

current=head
# The aperture is deliberately tapered into the jaw. Cloth rings recede and
# narrow into a swept tail rather than using a sphere for the cowl shell.
hoop_profile=[
   (0,-.271,1.985,.268,.310), (0,-.245,2.003,.305,.324),
   (.006,-.163,2.025,.335,.331),(.016,-.036,2.039,.331,.326),
   (.037,.106,2.059,.298,.286),(.054,.247,2.085,.221,.218),
   (.095,.367,2.103,.129,.133),(.144,.445,2.096,.051,.061),
   (.179,.477,2.063,.008,.018),
]
vertices=[]
segments=64
for i,(cx,y,cz,rx,rz) in enumerate(hoop_profile):
    for j in range(segments):
        a=j*math.tau/segments
        s,c=math.sin(a),math.cos(a)
        width=.83+.17*(s+1)/2
        folds=(.017*math.sin(5*a-i*.55)+.011*math.sin(8*a+i*.3))*math.sin(i*math.pi/(len(hoop_profile)-1))
        # Give the front lip a tailored peak above the brow. The cheek pieces
        # fold back while the centre projects over the eyes.
        front=max(0,1-i/4)
        peak=max(s,0)**6*front
        vertices.append((cx+c*(rx*width+folds),y+.037*c*c*(1-i/8)-.042*peak,cz+s*(rz+folds)-.045*front*max(s,0)*(1-max(s,0)**9)))
faces=[]
for i in range(len(hoop_profile)-1):
    for j in range(segments):
        a=i*segments+j
        n=i*segments+(j+1)%segments
        faces.append((a,n,n+segments,a+segments))
faces.append(tuple(range((len(hoop_profile)-1)*segments,len(hoop_profile)*segments)))
hood_shell=mesh("Low swept hood | sculpted cloth shell",vertices,faces,hood,True,2)
solid=hood_shell.modifiers.new("Folded hood thickness","SOLIDIFY")
solid.thickness=.022
aperture=vertices[:segments]
curve("Continuous bound face opening",aperture,binding,.015,True)
ellipsoid("Face in shadow",(0,-.173,1.963),(.252,.145,.281),ink)
curve("Hood crest seam",[(0,-.251,2.304),(0,-.105,2.355),(.023,.038,2.362),(.049,.196,2.329),(.103,.345,2.232),(.163,.435,2.113)],thread,.0045)
for i in range(11):
    t=i/11
    x=.021+.114*t*t
    y=-.204+.61*t
    z=2.328+.121*t-.286*t*t
    curve("Crest stitch",[(x-.011,y,z),(x-.022,y+.018,z-.006)],thread,.0025)
# Veil has a center ridge and stitched dart. Its upper rim follows the cheeks.
veil_rows=[
  [(-.228,-.246,1.916),(-.147,-.309,1.886),(0,-.343,1.901),(.147,-.309,1.886),(.228,-.246,1.916)],
  [(-.214,-.243,1.841),(-.143,-.308,1.832),(0,-.355,1.834),(.143,-.308,1.832),(.214,-.243,1.841)],
  [(-.185,-.239,1.786),(-.121,-.294,1.755),(0,-.317,1.743),(.121,-.294,1.755),(.185,-.239,1.786)],
  [(-.149,-.211,1.759),(-.100,-.272,1.736),(0,-.290,1.721),(.100,-.272,1.736),(.149,-.211,1.759)],
]
strip("Veil | sewn cloth dart",veil_rows,coat,.019,2,hood)
curve("Veil folded hem",veil_rows[0],coat,.006)
curve("Veil panel stitch",[(0,-.344,1.894),(0,-.356,1.847),(0,-.343,1.802),(0,-.316,1.752)],thread,.0033)
for i in range(6):
    z=1.88-i*.02
    y=-.357+abs(i-1)*.006
    curve("Veil cross stitch",[(-.009,y,z),(.009,y,z-.009)],thread,.003,rounded=False)
for side in [-1,1]:
    eye=[(side*.049,-.320,1.939),(side*.101,-.325,1.964),(side*.192,-.291,2.012),(side*.178,-.300,1.966),(side*.112,-.325,1.940)]
    eye_obj=mesh("Angled bright eye",[(x,y,z+.034) for x,y,z in eye],[(0,1,2,3,4)],ivory)
    bevel=eye_obj.modifiers.new("Eye thickness","SOLIDIFY")
    bevel.thickness=.007
    ellipsoid("Veil brass pin",(side*.213,-.260,1.853),(.026,.020,.027),brass,(0,.54,0))
crest=[(0,-.321,2.304),(.040,-.331,2.258),(0,-.347,2.211),(-.040,-.331,2.258),(0,-.362,2.261)]
mesh("Brow lozenge",crest,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],brass,False)

current=cloth
loft("Layered scarf collar",[(0,.012,1.599,.249,.204),(0,-.006,1.617,.313,.256),(0,.001,1.673,.346,.26),(0,.015,1.723,.312,.245),(0,.039,1.77,.266,.215),(0,.051,1.782,.24,.198)],silk,folds=.035)
for j in range(3):
    curve("Collar fold",[(-.313,-.034,1.698+j*.023),(-.203,-.195,1.665+j*.030),(.012,-.238,1.642+j*.027),(.215,-.182,1.669+j*.027),(.31,-.042,1.705+j*.017)],silk,.025-j*.005)
ellipsoid("Shoulder scarf clasp",(.290,-.165,1.702),(.052,.023,.052),brass)
ellipsoid("Clasp inset enamel",(.290,-.187,1.702),(.032,.014,.032),binding)

def ribbon(name, ridge, widths, twist):
    points=[Vector(p) for p in ridge]
    rows=[]
    for i,p in enumerate(points):
        tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        up=Vector((0,0,1))
        width_axis=(up-tangent*up.dot(tangent)).normalized()
        normal=tangent.cross(width_axis).normalized()
        axis=width_axis*math.cos(twist[i])+normal*math.sin(twist[i])
        normal=tangent.cross(axis).normalized()
        rows.append([p+axis*u*widths[i]+normal*widths[i]*(.12*math.cos(u*math.pi)+.095*math.sin(u*math.pi+i*.83)) for u in (-1,-.64,-.3,0,.3,.64,1)])
    obj=strip(name,rows,silk,.013,2,scarf_back)
    obj.data.materials.append(dye)
    for poly in obj.data.polygons:
        if poly.index//6==len(rows)-3:
            poly.material_index=2
    return obj

ribbon("Scarf tail | high fold",[(.21,.055,1.711),(.331,.126,1.732),(.470,.223,1.831),(.648,.326,1.938),(.819,.390,1.973),(.973,.378,1.944),(1.102,.331,1.864)],[.066,.089,.112,.114,.096,.055,.006],[1.1,1.04,.94,.82,.62,.54,.36])
ribbon("Scarf tail | falling fold",[(.203,.083,1.670),(.354,.186,1.682),(.522,.275,1.697),(.676,.363,1.678),(.820,.441,1.637),(.921,.448,1.565),(1.007,.412,1.497)],[.060,.085,.094,.100,.088,.055,.007],[1.07,.88,.69,.63,.58,.43,.32])

current=gear
def knife_mesh():
    # Hand-drafted crescent with the same fuller and bevel on both daggers.
    stations=[
        (.0,.0,.093),(.052,.001,.112),(.110,.004,.133),(.174,.013,.144),
        (.237,.030,.144),(.300,.056,.136),(.358,.091,.122),
        (.414,.137,.099),(.458,.191,.073),(.492,.252,.046),(.514,.318,.022),(.526,.377,.002)
    ]
    vertices=[]
    for i,(rise, sweep, breadth) in enumerate(stations):
        thickness=.021*(1-i/len(stations))
        previous=stations[max(0,i-1)]
        following=stations[min(len(stations)-1,i+1)]
        normal=Vector((following[0]-previous[0],0,-(following[1]-previous[1]))).normalized()
        center=Vector((sweep,0,rise))
        for width,depth in [(-.56,0),(-.39,-.71),(.19,-1),(.48,0),(.19,1),(-.39,.71)]:
            vertices.append(center+normal*breadth*width+Vector((0,depth*thickness,0)))
    faces=[]
    for i in range(len(stations)-1):
        for j in range(6):
            a=i*6+j
            b=i*6+(j+1)%6
            faces.append((a,b,b+6,a+6))
    obj=mesh("Jambiya | shared curved blade",vertices,faces,steel,True)
    obj.data.materials.append(edge)
    for p in obj.data.polygons:
        if p.index%6 in (0,5):
            p.material_index=1
    mod=obj.modifiers.new("Forged edge glint","BEVEL")
    mod.width=.003
    mod.segments=2
    return obj.data

dagger_mesh=knife_mesh()
shared=bpy.data.objects.get("Jambiya | shared curved blade")

# Cross sections follow each finger around the handle. Varying the radius,
# joint height and last segment makes the palm side and knuckle side distinct.
def glove_digit(name, path, radius, side):
    points=[Vector((side*x,y,z)) for x,y,z in path]
    vertices=[]
    for i,p in enumerate(points):
        tangent=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        broad=tangent.cross(Vector((0,0,1))).normalized()
        thin=tangent.cross(broad).normalized()
        for j in range(12):
            a=j*math.tau/12
            vertices.append(p+radius[i]*(math.cos(a)*broad+math.sin(a)*thin*.84))
    faces=[tuple(reversed(range(12)))]
    for i in range(len(points)-1):
        for j in range(12):
            k=i*12+j
            l=i*12+(j+1)%12
            faces.append((k,l,l+12,k+12))
    faces.append(tuple(range(len(vertices)-12,len(vertices))))
    return mesh(name,vertices,faces,glove,True,2)

for side in [-1,1]:
    x,y,z=hands[side]
    empty=bpy.data.objects.new(("Left" if side>0 else "Right")+" jambiya assembly",None)
    current.objects.link(empty)
    empty.location=(x,y,z)
    empty.rotation_euler=(.04,side*.99,0)
    def local(obj):
        obj.parent=empty
        return obj
    current=arms
    hand_root=bpy.data.objects.new(("Left" if side>0 else "Right")+" posed glove",None)
    current.objects.link(hand_root)
    hand_root.location=empty.location
    hand_root.rotation_euler=empty.rotation_euler
    def hand_part(obj):
        obj.parent=hand_root
        return obj
    hand_part(loft("Metacarpals and heel of glove",[
        (side*-.031,.008,-.084,.014,.025),(side*-.042,.012,-.068,.038,.039),
        (side*-.055,.012,-.026,.054,.053),(side*-.060,.013,.022,.055,.058),
        (side*-.051,.013,.061,.043,.056),(side*-.044,.012,.082,.025,.039)
    ],glove))
    for i,(digit,z,rad) in enumerate([("Index",.059,.027),("Middle",.016,.028),("Ring",-.027,.026),("Little",-.065,.022)]):
        lift=.002*i
        outline=[(-.072,.013,z+.009),(-.066,-.022,z+.008),(-.049,-.047,z+.002),
                 (-.014,-.055,z-.004),(.019,-.050,z-.008),(.042,-.029,z-.010),
                 (.050,.004,z-.009),(.040,.029-lift,z-.007),(.032,.037-lift,z-.005)]
        hand_part(glove_digit(digit+" | wrapped glove",outline,[rad*v for v in (.52,1.00,1.10,.96,1.03,1,.89,.81,.39)],side))
        hand_part(curve(digit+" | knuckle topstitch",[(side*x,y,z+offset) for x,y,offset in
            [(-.051,-.068,.004),(-.045,-.071,.009),(-.038,-.072,.010)]],binding,.0014))
    thumb=[(-.098,.012,.011),(-.104,-.014,.035),(-.09,-.034,.063),
           (-.066,-.053,.076),(-.044,-.070,.074),(-.022,-.076,.060),(-.016,-.075,.046)]
    hand_part(glove_digit("Opposed thumb | folded over index",thumb,[.025,.036,.037,.034,.032,.028,.016],side))
    current=gear
    local(loft("Leather-wrapped handle",[(0,0,-.151,.041,.036),(0,0,-.138,.047,.04),(0,0,.099,.043,.038),(0,0,.111,.041,.037)],glove))
    for i in range(6):
        t=i*.040
        loop=[(.046*math.cos(a*math.tau/20),.041*math.sin(a*math.tau/20),-.133+t+.008*math.sin(a*math.tau/20)) for a in range(20)]
        local(curve("Raised grip winding",loop,binding,.004,True))
    local(loft("Cast oval guard",[(0,0,.094,.057,.051),(0,0,.098,.095,.071),(0,0,.105,.106,.077),(0,0,.128,.106,.077),(0,0,.136,.097,.070),(0,0,.140,.059,.048)],brass))
    local(loft("Gold end cap",[(0,0,-.167,.039,.036),(0,0,-.163,.052,.045),(0,0,-.135,.052,.046),(0,0,-.129,.047,.042)],brass))
    blade=bpy.data.objects.new("Matching crescent blade",dagger_mesh)
    current.objects.link(blade)
    local(blade)
    blade.location.z=.137
    blade.rotation_euler.z=math.pi if side>0 else 0
bpy.data.objects.remove(shared,do_unlink=True)
for side in [-1,1]:
    x=side*.314
    sleeve("Hip scabbard",(x,.122,1.11),(side*.451,.16,.706),[(0,.086,.78),(.12,.083,.73),(.69,.061,.63),(1,.022,.65)],leather)
    sleeve("Brass sheath throat",(x,.122,1.115),(side*.345,.132,1.026),[(0,.089,.83),(.14,.095,.84),(.79,.091,.82),(1,.084,.80)],brass)
# A forward-hung carrier follows the outer coat panel and shows at the waist.
carrier_top=(-.286,-.185,1.095)
carrier_end=(-.461,-.189,.834)
sleeve("Hip carrier | leather body",carrier_top,carrier_end,[(0,.044,.70),(.10,.060,.70),(.24,.056,.72),(.72,.053,.72),(.94,.035,.7),(1,.018,.7)],leather)
for t in [.16,.65]:
    band("Carrier brass collar",carrier_top,carrier_end,t,.029,.059,brass)
sleeve("Throwing spike grip",(-.286,-.160,1.105),(-.132,-.230,1.062),[(0,.023,1),(.2,.027,1),(.8,.026,1),(1,.022,1)],glove)
mesh("Straight throwing spike",[(-.135,-.231,1.065),(-.104,-.235,1.087),(-.032,-.251,1.027),(-.123,-.249,1.032),(-.107,-.264,1.058)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],steel,False)

current=review
# Model source includes the original image as a packed Blender reference.
reference=bpy.data.objects.new("V3 source art (viewport reference)",None)
review.objects.link(reference)
reference.empty_display_type='IMAGE'
reference.data=bpy.data.images.load(str(REFERENCE),check_existing=True)
reference.data.pack()
reference.empty_display_size=3.8
reference.location=(-3.55,0,1.35)
reference.rotation_euler=(math.pi/2,0,0)
reference.hide_render=True
floor=material("Neutral blue gray ground","262532",rough=.91)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006))
assign(bpy.context.object,"Neutral studio floor",floor)
def point_at(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name, xyz, power, color, size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=size
    obj=bpy.data.objects.new(name,data)
    review.objects.link(obj)
    obj.location=xyz
    point_at(obj,(0,0,1.23))
light("Warm key",(-3.3,-4.2,6.1),520,(1,.77,.61),4.2)
light("Soft face fill",(3.0,-4.2,3.25),240,(.76,.72,1),3.9)
light("Purple rim",(2.7,3.7,5.2),650,(.75,.55,1),3.4)
light("Warm rear fill",(-3.5,2.7,3),230,(1,.69,.54),3.0)
cam_data=bpy.data.cameras.new("Turnaround")
cam_data.type='ORTHO'
cam_data.ortho_scale=3.12
cam=bpy.data.objects.new("Turnaround camera",cam_data)
review.objects.link(cam)
scene.camera=cam
def angle(name, degrees, elevation=1.5):
    theta=math.radians(degrees)
    cam.location=(4.7*math.sin(theta),-4.7*math.cos(theta),elevation)
    point_at(cam,(.075,0,1.177))
    scene.render.filepath=str(OUT / ("Shade-V3-Study-"+name+".png"))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.type='MATERIAL'
bpy.context.preferences.filepaths.save_version = 0
angle("Grip-Revision",0,1.51)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"Dune-Shade-V3-Grip-Revision.blend"),compress=True)
bpy.ops.render.render(write_still=True)
for side,label in [(-1,"Right"),(1,"Left")]:
    focus=Vector((side*.81,-.11,1.17))
    cam.location=focus+Vector((side*.70,-4.5,1.05))
    point_at(cam,focus)
    scene.render.resolution_x=760
    scene.render.resolution_y=540
    cam_data.ortho_scale=.91
    scene.render.filepath=str(OUT/("Shade-V3-"+label+"-Grip.png"))
    bpy.ops.render.render(write_still=True)
