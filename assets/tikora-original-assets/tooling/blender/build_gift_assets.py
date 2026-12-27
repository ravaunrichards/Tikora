"""Build original TIKORA LIVE gift prototypes with Blender.
Run: blender -b --python tooling/blender/build_gift_assets.py
Outputs: build/gifts/<asset-id>/{source.blend,model.glb,preview.png,manifest.json}
These are original procedural prototype models, not final human-art-directed hero assets.
"""
import bpy, math, json, os, hashlib, platform
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "build", "gifts")
os.makedirs(OUT, exist_ok=True)

ASSETS = [
    ("gift-abyssal-sovereign", "Abyssal Sovereign", "leviathan"),
    ("gift-veloce-aether-gt", "Veloce Aether GT", "hypercar"),
    ("gift-embermane-crown", "Embermane Crown", "lion"),
    ("gift-astral-meridian", "Astral Meridian", "portal"),
    ("gift-tempest-regent", "Tempest Regent", "storm"),
]

def mat(name, color, metallic=0.0, rough=0.35, emission=None, strength=0.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metallic
    p.inputs["Roughness"].default_value=rough
    if emission:
        socket = "Emission Color" if "Emission Color" in p.inputs else "Emission"
        p.inputs[socket].default_value=(*emission,1)
        if "Emission Strength" in p.inputs: p.inputs["Emission Strength"].default_value=strength
    return m

GRAPHITE=mat("TIKORA | Obsidian Graphite",(0.018,0.025,0.04),.72,.24)
GOLD=mat("TIKORA | Champagne Titanium",(0.72,.48,.19),.82,.22)
CYAN=mat("TIKORA | Abyssal Biolume",(.015,.35,.48),.35,.24,(.01,.55,.85),2.2)
LIME=mat("TIKORA | Aether Lime",(.42,.72,.045),.58,.2)
BLUE=mat("TIKORA | Astral Prism",(.12,.22,.58),.38,.18,(.12,.25,.9),1.5)
EMBER=mat("TIKORA | Ember Core",(.72,.13,.025),.28,.28,(1,.12,.01),1.7)
WHITE=mat("TIKORA | Ceramic Silver",(.58,.68,.78),.62,.2)
CLOUD=mat("TIKORA | Storm Alloy",(.075,.105,.17),.8,.26)
FUR=mat("TIKORA | Burnished Umber",(.19,.075,.025),.1,.55)
BLACK=mat("TIKORA | Deep Rubber",(.008,.01,.014),.05,.72)

def apply(obj, material):
    if material: obj.data.materials.append(material)
    return obj

def smooth(obj):
    if obj.type=="MESH":
        for p in obj.data.polygons: p.use_smooth=True
    return obj

def uv(name, loc, scale, material, seg=48, rings=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; apply(o,material); smooth(o); return o

def cube(name, loc, scale, material, bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    apply(o,material)
    if bevel:
        mod=o.modifiers.new("Machined edge highlights","BEVEL"); mod.width=bevel; mod.segments=4
        o.modifiers.new("Weighted studio normals","WEIGHTED_NORMAL")
    return o

def cyl(name, loc, radius, depth, material, rot=(0,0,0), vertices=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    o=bpy.context.object; o.name=name; apply(o,material); smooth(o); return o

def torus(name, loc, major, minor, material, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=16, location=loc, major_radius=major, minor_radius=minor, rotation=rot)
    o=bpy.context.object; o.name=name; apply(o,material); smooth(o); return o

def curve(name, points, bevel, material, cyclic=False):
    c=bpy.data.curves.new(name,"CURVE"); c.dimensions="3D"; c.bevel_depth=bevel; c.bevel_resolution=4
    s=c.splines.new("POLY"); s.points.add(len(points)-1)
    for p,co in zip(s.points,points): p.co=(*co,1)
    s.use_cyclic_u=cyclic
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); apply(o,material); return o

def fin(name, verts, faces, material):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); apply(ob,material)
    bevel=ob.modifiers.new("Soft sculpted edge","BEVEL"); bevel.width=.06; bevel.segments=3
    ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL"); return ob

def setup(title, target=(0,0,0), distance=9):
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    scene=bpy.context.scene; scene.render.engine="BLENDER_WORKBENCH"
    scene.display.shading.light="STUDIO"; scene.display.shading.color_type="MATERIAL"
    scene.display.shading.show_shadows=True; scene.display.shading.show_cavity=True
    scene.display.shading.show_specular_highlight=True; scene.display.shading.background_type="WORLD"
    scene.render.resolution_x=768; scene.render.resolution_y=768; scene.render.resolution_percentage=100
    scene.render.image_settings.color_mode="RGBA"
    scene.render.image_settings.file_format="PNG"; scene.render.film_transparent=True
    scene.view_settings.view_transform="Standard"
    world=bpy.data.worlds.new(title+" | Studio World") if not bpy.data.worlds else bpy.data.worlds[0]
    scene.world=world; world.use_nodes=True; world.node_tree.nodes["Background"].inputs[0].default_value=(.018,.025,.04,1)
    world.node_tree.nodes["Background"].inputs[1].default_value=.28
    bpy.ops.object.camera_add(location=(distance*.72,-distance,distance*.52))
    cam=bpy.context.object; cam.name="TIKORA | Hero Camera"; direction=Vector(target)-cam.location
    cam.rotation_euler=direction.to_track_quat("-Z","Y").to_euler(); cam.data.type="ORTHO"; cam.data.ortho_scale=7.8
    scene.camera=cam
    for name,loc,power,size,color in [
        ("Key softbox",(4,-5,7),1500,5,(1,.82,.64)),
        ("Cool fill",(-5,-2,2),1100,4,(.28,.55,1)),
        ("Gold rim",(1,4,5),1800,3,(1,.58,.22))]:
        bpy.ops.object.light_add(type="AREA",location=loc); l=bpy.context.object; l.name=name
        l.data.energy=power; l.data.shape="DISK"; l.data.size=size; l.data.color=color
        l.rotation_euler=(Vector(target)-l.location).to_track_quat("-Z","Y").to_euler()
    return scene

def whale():
    uv("Abyssal | sculpted body",(0,0,0),(2.5,.95,1.05),GRAPHITE,96,48)
    uv("Abyssal | crown",(1.45,-.04,.22),(.72,.82,.72),GRAPHITE)
    uv("Abyssal | lower jaw",(1.72,-.03,-.32),(.62,.68,.22),WHITE)
    fin("Abyssal | dorsal fin",[(.0,0,.8),(-.35,0,1.65),(.55,0,1.02),(.7,0,.78)],[(0,1,2,3)],GRAPHITE)
    for side in (-1,1):
        fin("Abyssal | pectoral fin",[(.1,side*.55,-.25),(-.75,side*1.8,-.72),(.75,side*1.4,-.42),(1,side*.65,-.2)],[(0,1,2,3)],GRAPHITE)
        uv("Abyssal | biolume eye",(1.82,side*.72,.28),(.12,.08,.12),CYAN,24,12)
        for i in range(6):
            uv("Abyssal | luminous pore",(.3+i*.28,side*.89,-.1+math.sin(i)*.18),(.045,.035,.045),CYAN,16,8)
    fin("Abyssal | tail left", [(-2.2,0,0),(-3.15,0,.95),(-2.75,0,.05),(-3.1,0,-.8)],[(0,1,2,3)],GRAPHITE)
    torus("Abyssal | crown halo",(-.2,0,1.2),.42,.035,GOLD,(math.pi/2,0,0))

def car():
    cube("Aether | lower chassis",(0,0,.45),(4.4,1.8,.42),GRAPHITE,.2)
    cube("Aether | sculpted hood",(1.25,0,.72),(1.65,1.72,.28),LIME,.22)
    cube("Aether | rear deck",(-1.55,0,.72),(1.1,1.68,.3),GRAPHITE,.18)
    uv("Aether | cockpit",(-.25,0,1.0),(1.05,.76,.52),BLUE)
    cube("Aether | roof spine",(-.25,0,1.35),(.82,1.05,.12),GOLD,.05)
    for x in (-1.45,1.35):
        for y in (-.98,.98):
            torus("Aether | performance tire",(x,y,.38),.36,.14,BLACK,(math.pi/2,0,0))
            cyl("Aether | forged wheel hub",(x,y*1.04,.38),.22,.1,GOLD,(math.pi/2,0,0))
            torus("Aether | rim detail",(x,y*1.1,.38),.14,.025,WHITE,(math.pi/2,0,0))
    for y in (-.58,.58):
        cube("Aether | signature headlamp",(2.03,y,.78),(.08,.3,.09),CYAN,.035)
        cube("Aether | tail lamp",(-2.18,y,.75),(.07,.34,.08),EMBER,.025)
    cube("Aether | rear aero wing",(-1.95,0,1.15),(.25,1.75,.09),GOLD,.035)
    for y in (-.65,.65): cube("Aether | wing strut",(-1.88,y,.94),(.08,.08,.32),GOLD,.02)

def lion():
    uv("Embermane | torso",(-.2,0,.0),(1.25,.68,.72),FUR)
    uv("Embermane | mane core",(.65,0,.7),(1.05,.88,1.12),GOLD)
    uv("Embermane | face",(.98,-.03,.85),(.62,.58,.7),FUR)
    uv("Embermane | muzzle",(1.4,-.04,.58),(.35,.42,.27),WHITE)
    uv("Embermane | nose",(1.65,-.04,.67),(.13,.18,.12),GRAPHITE)
    for side in (-1,1):
        uv("Embermane | eye",(1.3,side*.48,.98),(.075,.045,.08),CYAN,24,12)
        uv("Embermane | ear",(.62,side*.66,1.48),(.24,.18,.28),FUR)
        for i in range(9):
            a=(i/8)*math.pi*1.25-math.pi*.62
            uv("Embermane | mane lock",(.55+math.cos(a)*.8,side*(.58+abs(math.sin(a))*.18),.72+math.sin(a)*.92),(.22,.16,.48),EMBER,24,12)
        for x in (-.95,-.15):
            cyl("Embermane | foreleg",(x,side*.43,-.62),.19,.85,FUR)
            uv("Embermane | paw",(x,side*.43,-1.05),(.28,.25,.18),GRAPHITE)
    torus("Embermane | crown ring",(.6,0,1.72),.48,.055,GOLD,(math.pi/2,0,0))

def portal():
    torus("Astral | outer meridian",(0,0,0),2.0,.13,GOLD,(math.pi/2,0,0))
    torus("Astral | inner prism",(0,-.04,0),1.65,.07,CYAN,(math.pi/2,0,0))
    torus("Astral | orbital ring A",(0,0,0),2.3,.035,BLUE,(math.pi/2,.35,.15))
    torus("Astral | orbital ring B",(0,0,0),2.5,.028,GOLD,(math.pi/2,-.42,.3))
    uv("Astral | prism core",(0,0,0),(.8,.28,.8),BLUE)
    for i in range(12):
        a=i*math.tau/12
        uv("Astral | orbit node",(2.28*math.cos(a),-.02,2.28*math.sin(a)),(.09,.09,.09),CYAN,20,12)
    for i in range(32):
        a=i*2.399
        r=1.05+(i%7)*.18
        uv("Astral | star particle",(r*math.cos(a),.15,r*math.sin(a)),(.025,.025,.025),WHITE,12,8)

def storm():
    uv("Tempest | torso",(0,0,.1),(.65,.48,.95),CLOUD)
    uv("Tempest | head",(0,0,1.35),(.43,.4,.48),GRAPHITE)
    uv("Tempest | shoulder left",(-.72,0,.62),(.38,.48,.38),GOLD)
    uv("Tempest | shoulder right",(.72,0,.62),(.38,.48,.38),GOLD)
    for x in (-.38,.38):
        cyl("Tempest | greaves",(x,0,-.72),.19,.92,CLOUD)
        uv("Tempest | knee",(x,0,-.28),(.24,.25,.22),GOLD)
        uv("Tempest | boot",(x,-.06,-1.22),(.28,.4,.18),GRAPHITE)
    for side in (-1,1):
        pts=[(side*.2,0,1.7),(side*.55,0,2.15),(side*.88,0,1.92),(side*1.1,0,2.4)]
        curve("Tempest | lightning crown",pts,.055,CYAN)
    for i in range(8):
        a=i*math.tau/8
        pts=[(1.1*math.cos(a),0,1.0*math.sin(a)),(1.55*math.cos(a+.1),0,1.5*math.sin(a+.1)),(1.95*math.cos(a),0,1.8*math.sin(a))]
        curve("Tempest | branching arc",pts,.025,CYAN)
    torus("Tempest | storm sigil",(0,.05,.05),1.55,.045,GOLD,(math.pi/2,0,0))

BUILDERS={"leviathan":whale,"hypercar":car,"lion":lion,"portal":portal,"storm":storm}

def sha(path):
    h=hashlib.sha256()
    with open(path,"rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""): h.update(b)
    return h.hexdigest()

for asset_id, display, kind in ASSETS:
    folder=os.path.join(OUT,asset_id); os.makedirs(folder,exist_ok=True)
    scene=setup(display, target=(0,0,.25), distance=9 if kind!="hypercar" else 11)
    BUILDERS[kind]()
    scene.render.filepath=os.path.join(folder,"preview.png")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder,"source.blend"))
    bpy.ops.render.render(write_still=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder,"model.glb"),export_format="GLB",export_apply=True)
    files={}
    for fn in ("source.blend","model.glb","preview.png"):
        p=os.path.join(folder,fn)
        files[fn]={"bytes":os.path.getsize(p),"sha256":sha(p)}
    manifest={
      "schemaVersion":"1.0.0","assetId":asset_id,"displayName":display,
      "variant":"tikora-original","status":"prototype",
      "rightsStatus":"original-procedural-source-authored-for-tikora",
      "generator":"tooling/blender/build_gift_assets.py",
      "blenderVersion":bpy.app.version_string,"platform":platform.platform(),
      "deliverables":files,
      "qualityNote":"Procedural 3D prototype. Requires human art direction, visual QA, animation, audio and performance approval before production use."
    }
    with open(os.path.join(folder,"manifest.json"),"w") as f: json.dump(manifest,f,indent=2)
    print("BUILT",asset_id,files)
print("BUILD_COMPLETE",len(ASSETS))
