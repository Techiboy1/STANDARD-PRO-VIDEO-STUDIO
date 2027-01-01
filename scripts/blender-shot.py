# SPDX-License-Identifier: GPL-2.0-or-later
# Fixed, bounded Studio companion script. Input is validated data, never user Python.
import bpy, json, math, sys, os
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
with open(args[0], encoding='utf-8') as f: spec=json.load(f)
out=args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples={'draft':4,'balanced':20,'high':64}[spec['quality']]
scene.cycles.use_denoising=True
# Stable CPU noise sampling; retain the inexpensive draft preset.
if spec['quality']!='draft':
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_min_samples=8 if spec['quality']=='balanced' else 16
    scene.cycles.adaptive_threshold=.08 if spec['quality']=='balanced' else .035
    scene.cycles.use_animated_seed=False
    scene.view_settings.view_transform='AgX'

scene.render.threads_mode='FIXED'; scene.render.threads=2
scene.render.resolution_x,scene.render.resolution_y={'360p':(640,360),'480p':(854,480),'720p':(1280,720),'1080p':(1920,1080),'4k':(3840,2160)}[spec['resolution']]
if spec.get('aspectRatio')=='9:16':scene.render.resolution_x,scene.render.resolution_y=scene.render.resolution_y,scene.render.resolution_x
if spec.get('aspectRatio')=='1:1':scene.render.resolution_x=scene.render.resolution_y
scene.render.resolution_percentage=100
scene.render.fps=spec['fps']
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.color_depth='8'
scene.render.film_transparent=False
scene.world=bpy.data.worlds.new('Studio world')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(0.17,0.19,0.24,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=0.35
def rgb(s):
    v=[int(s[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in v)+(1,)
def mat(name,c,metal=0.0,rough=0.4):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgb(c);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    return m
metal,rough={'matte':(0,0.65),'metal':(0.86,0.22),'gloss':(0.15,0.2)}[spec['material']]
main=mat('Selected material',spec['color'],metal,rough); ground=mat('Stage',spec['background'],0,0.55); dark=mat('Dark details','#172130',0.25,0.28); eye=mat('Eye highlights','#e2f8ff',0,0.2)
def assign(obj,material):
    obj.data.materials.append(material)
    return obj
def cube(location,scale,material,bevel=0.1):
    bpy.ops.mesh.primitive_cube_add(size=2,location=location);o=bpy.context.object;o.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bevel;mod.segments=3
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return assign(o,material)
_sphere_mesh={}
def ball(loc,scale,material):
    key=material.name
    if key in _sphere_mesh:
        o=bpy.data.objects.new('Smooth form',_sphere_mesh[key]);scene.collection.objects.link(o);o.location=loc;o.scale=scale;return o
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=1,location=loc);o=bpy.context.object;o.scale=scale
    for p in o.data.polygons:p.use_smooth=True
    assign(o,material);_sphere_mesh[key]=o.data
    return o
_feather_mesh={}
def feather(loc,scale,material):
    # Original tapered, gently ridged feather vane, shared mesh per material.
    key=material.name
    if key not in _feather_mesh:
        vertices=[];faces=[];rows=9;cols=7
        for iy in range(rows):
            v=iy/(rows-1);z=1-2*v
            width=max(.045,math.sin(math.pi*v)**.72*(1.14-.36*v))
            for ix in range(cols):
                u=ix/(cols-1)*2-1
                vertices.append((u*width,-.36*(1-u*u)-.12*math.sin(math.pi*v),z))
        for y in range(rows-1):
            for x in range(cols-1):
                n=y*cols+x;faces.append((n,n+1,n+cols+1,n+cols))
        mesh=bpy.data.meshes.new('Original tapered feather vane');mesh.from_pydata(vertices,[],faces);mesh.update();mesh.materials.append(material)
        for poly in mesh.polygons:poly.use_smooth=True
        _feather_mesh[key]=mesh
    o=bpy.data.objects.new('Layered feather',_feather_mesh[key]);scene.collection.objects.link(o);o.location=loc;o.scale=scale;return o

# Original articulated character and technical visualisation; strictly bounded geometry.
def empty(name,loc=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o)
    if parent:o.parent=parent
    o.location=loc
    return o
def part(parent,o):
    o.parent=parent
    return o
def rod(a,b,r,material,vertices=24):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=d.length,location=(a+b)*.5)
    o=bpy.context.object;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    for p in o.data.polygons:p.use_smooth=True
    return assign(o,material)
def cone(a,b,r1,r2,material):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r1,radius2=r2,depth=d.length,location=(a+b)*.5)
    o=bpy.context.object;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    for p in o.data.polygons:p.use_smooth=True
    return assign(o,material)
def ring(loc,r,minor,material):
    bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=10,location=loc,major_radius=r,minor_radius=minor)
    o=bpy.context.object
    for p in o.data.polygons:p.use_smooth=True
    return assign(o,material)
def bump(material,scale=35,strength=.12,distance=.04):
    nt=material.node_tree;noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=2
    b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=strength;b.inputs['Distance'].default_value=distance
    nt.links.new(noise.outputs['Fac'],b.inputs['Height']);nt.links.new(b.outputs['Normal'],nt.nodes.get('Principled BSDF').inputs['Normal'])
def half_shell(name,z,r1,r2,height,material,start=0,end=math.pi):
    # A visible sectioned metal casing, not a boolean or transparent illusion.
    verts=[]; faces=[]; n=32
    for i in range(n+1):
        a=start+(end-start)*i/n
        for radius,zz in ((r1,z-height/2),(r2,z-height/2),(r2,z+height/2),(r1,z+height/2)):
            verts.append((radius*math.cos(a),radius*math.sin(a),zz))
    for i in range(n):
        for j in range(4):faces.append((i*4+j,(i+1)*4+j,(i+1)*4+(j+1)%4,i*4+(j+1)%4))
    faces.extend([(0,1,2,3),(n*4+3,n*4+2,n*4+1,n*4)])
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);assign(o,material)
    bevel=o.modifiers.new('Machined edge','BEVEL');bevel.width=.025;bevel.segments=2
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

# Adapted from studioigor/3d-animator-skill blink and gaze design (MIT,
# copyright 2026 studioigor; retained LICENSE in docs/third-party).
def face_performance(t,seed,emotion,speech):
    def clamp(v,a=0,b=1):return max(a,min(b,v))
    def smooth(x):x=clamp(x);return x*x*(3-2*x)
    def rnd(k,salt):
        n=math.sin((int(seed)+1)*13.726+(k+1)*73.153+salt*17.239)*43758.5453
        return n-math.floor(n)
    t=max(0,t);period=4.2 if emotion=='surprised' else 3.1 if emotion=='sad' else 3.6
    blink=0
    for k in range(math.floor(t/period)-1,math.floor(t/period)+2):
        if k<0:continue
        dt=t-(k*period+.32+rnd(k,1)*(period-.7));close=.049+rnd(k,2)*.008;hold=.012;opening=.085+rnd(k,3)*.015
        b=0 if dt<0 else (dt/close)**2 if dt<close else 1 if dt<close+hold else 1-smooth((dt-close-hold)/opening) if dt<close+hold+opening else 0
        blink=max(blink,b)
    hold=1.24 if emotion=='curious' else 1.65;k=math.floor(t/hold);q=smooth((t-k*hold)/.13)
    def gaze(salt):return ((rnd(k-1,salt)*(1-q)+rnd(k,salt)*q)*2-1)*.45
    gx,gy=gaze(4),gaze(5)*.55
    smile=.74 if emotion=='happy' else .12 if emotion=='neutral' else .16 if emotion=='curious' else 0
    raise_brow=.90 if emotion=='surprised' else .42 if emotion=='curious' else .22 if emotion=='happy' else .10
    frown=.90 if emotion=='angry' else .65 if emotion=='sad' else .15 if emotion=='curious' else 0
    squint=.42 if emotion=='angry' else .30 if emotion=='sad' else .15 if emotion=='happy' else 0
    tilt=clamp((.26 if emotion=='curious' else 0)+.14*math.sin(t*1.14+seed*.1)+.06*clamp(speech),-1,1)
    return {'blink':clamp(blink),'gazeX':gx,'gazeY':gy,'gazeLeft':max(0,-gx),'gazeRight':max(0,gx),'gazeUp':max(0,gy),'gazeDown':max(0,-gy),'browRaise':clamp(raise_brow+.1*clamp(speech)),'browFrown':frown,'smile':smile,'squint':squint,'headTiltLeft':max(0,-tilt),'headTiltRight':max(0,tilt),'headTilt':tilt,'breath':.5+.5*math.sin(t*1.7+rnd(0,7)*math.tau)}

def make_bird(character=None,build_set=True):
    species=character['species'] if character else 'legacy'
    bodymat=mat(character['id']+' coat',character['color'],0,.53) if character else main
    bump(bodymat,65,.16,.030)
    if character:
        bs=bodymat.node_tree.nodes.get('Principled BSDF');bs.inputs['Sheen Weight'].default_value=.18
    belly=mat('Feather chest',{'crow':'#43536a','parrot':'#eac95f','pigeon':'#d3c4d3','chick':'#f6db91'}.get(species,'#e7eef0'),0,.63);bump(belly,65,.14,.025)
    wingmat=mat('Flight feathers',{'crow':'#172739','parrot':'#227d65','pigeon':'#65657d','chick':'#e5a642'}.get(species,'#285c62'),0,.53);tip=mat('Feather edge',{'crow':'#506881','parrot':'#4caf94','pigeon':'#b1a5bc','chick':'#ffe491'}.get(species,'#70c2b0'),0,.57)
    bill=mat('Beak',{'crow':'#223244','pigeon':'#94768a'}.get(species,'#f2ad43'),0,.35);feet=mat('Feet',{'crow':'#465467','pigeon':'#b77582'}.get(species,'#bd783b'),0,.54)
    pupil=mat('Glossy pupil','#101923',0,.09);iris=mat('Amber iris','#835529',0,.26);white=mat('Eye sclera','#fff9e8',0,.27)
    inside=mat('Mouth interior','#4a2525',0,.68);browmat=mat('Dark facial details','#244e56',0,.62)
    root=empty(character['id'] if character else 'Bird root')
    torso=part(root,ball((0,0,1.0),(.72,.59,.81),bodymat))
    part(root,ball((0,-.40,1.01),(.56,.27,.60),belly))
    # Overlapping rounded chest-feather scales, individually placed on an ellipsoid.
    for row in range(7 if character else 5):
        z=.64+row*(.139 if character else .17)
        for j in range(7-row%2):
            x=(j-(6-row%2)/2)*.145
            if abs(x)>.49:continue
            yy=-.43-.24*math.sqrt(max(.04,1-(x/.57)**2-((z-1.0)/.64)**2))
            o=part(root,feather((x,yy,z),(.102,.075,.116),belly) if character else ball((x,yy,z),(.103,.036,.100),belly));o.rotation_euler.y=.12*x
    for i in range(5):
        o=part(root,ball(((i-2)*.13,.49,.77),(.15,.55,.115),wingmat));o.rotation_euler.x=.43
    head=empty('Head pivot',(0,-.10,1.89),root)
    part(head,ball((0,0,0),(.67,.56,.65),bodymat))
    part(head,ball((0,-.37,-.18),(.56,.25,.33),belly))
    eye_groups=[];brows=[];iris_objs=[]
    for side in (-1,1):
        # Eyeball groups can blink, look and react independently.
        g=empty('Eye '+str(side),(side*.275,-.469,.13),head)
        part(g,ball((0,0,0),(.226,.115,.248),browmat))
        part(g,ball((0,-.032,0),(.205,.108,.226),white))
        pupil_group=empty('Eye aim',(side*-.020,-.125,-.006),g)
        part(pupil_group,ball((0,0,0),(.109,.040,.129),iris))
        part(pupil_group,ball((0,-.034,0),(.078,.023,.095),pupil))
        part(pupil_group,ball((-.030,-.055,.045),(.028,.010,.031),white))
        part(pupil_group,ball((.029,-.052,-.028),(.012,.008,.015),white))
        eye_groups.append(g);iris_objs.append(pupil_group)
        br=part(head,ball((side*.275,-.47,.405),(.238,.055,.048),browmat));brows.append(br)
    for j in range(3 if species!='crow' else 2):
        o=part(head,ball(((j-1)*.115,.09,.59),(.082,.09,.23),tip if j==1 else wingmat));o.rotation_euler.y=(j-1)*.33
    if species=='crow':
        upper=part(head,cone((0,-.49,-.15),(0,-.99,-.21),.17,.015,bill))
    elif species=='parrot':
        upper=part(head,ball((0,-.62,-.15),(.205,.26,.17),bill));upper.rotation_euler.x=.23
        part(head,ball((0,-.78,-.25),(.12,.11,.16),bill))
    else:
        upper=part(head,ball((0,-.535,-.15),(.235,.28,.115),bill));upper.rotation_euler.x=.07
    mouth=part(head,ball((0,-.565,-.242),(.186,.20,.067),inside))
    jaw=empty('Lower beak hinge',(0,-.40,-.235),head)
    part(jaw,ball((0,-.18,-.035),(.14,.30,.055) if species=='crow' else (.207,.255,.085),bill))
    wings=[];legs=[]
    for side in (-1,1):
        wing=empty('Wing pivot '+str(side),(side*.56,0,1.31),root)
        o=part(wing,ball((side*.18,-.005,-.25),(.255,.43,.48),wingmat));o.rotation_euler.y=side*-.24
        for j in range(7 if character else 4):
            o=part(wing,feather((side*(.21+j*.028),-.06+j*.012,-.28-j*.065),(.12,.12,.22),tip if j%3==0 else wingmat) if character else ball((side*(.22+j*.042),.055+j*.018,-.34-j*.085),(.115,.235,.205),tip if j%2==0 else wingmat));o.rotation_euler.y=side*-.28
        wings.append(wing)
        leg=empty('Foot pivot '+str(side),(side*.285,0,.50),root)
        part(leg,rod((0,0,0),(0,-.03,-.36),.078,feet))
        part(leg,ball((0,-.10,-.39),(.15,.20,.07),feet))
        for toe in (-1,0,1):part(leg,ball((toe*.075,-.24,-.40),(.053,.14,.044),feet))
        legs.append(leg)
    if build_set:
        if character:
            scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.27,.43,.66,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.48
        # Real set geometry with soft depth cues and contact shadows.
        paving=[mat('Paving '+str(i),c,0,.85) for i,c in enumerate(('#b9b3a1','#c8c0aa','#9d9f90','#aeb1a3'))]
        for i in range(-4,5):
            for j in range(-3,7):
                tile=cube((i*.85+(j%2)*.40,j*.72,-.04),(.413,.35,.035),paving[(i*7+j*3)%4],.035)
        trunk=mat('Tree trunk','#604638',0,.78);leaves=mat('Garden leaves','#396851',0,.7);leaves2=mat('Garden light leaves','#79ac68',0,.72)
        for x,y in [(-1.55,2.6),(1.8,3.3),(-3.0,4.0),(3.4,4.7)]:
            rod((x,y,0),(x,y,2.2),.13,trunk)
            for a,b,c in ((0,0,2.5),(-.35,.15,2.1),(.40,-.06,2.3)):
                ball((x+a,y+b,c),(.66,.56,.72),leaves if a<0 else leaves2)
        # An original garden courtyard backdrop with deep-set stone arches and soft foliage.
        stone=mat('Warm limestone','#c2bea3',0,.85);roof=mat('Terracotta','#906651',0,.68);glass=mat('Window dark teal','#3b666c',.2,.25)
        for i in range(-2,3):
            x=i*1.65
            cube((x,5.2,1.42),(.79,.25,1.43),stone,.045)
            cube((x,4.92,1.8),(.36,.035,.56),glass,.08)
            cube((x,4.88,1.8),(.036,.035,.55),stone,.015)
            cube((x,4.88,1.8),(.35,.035,.035),stone,.015)
            cube((x,5.12,2.96),(.84,.52,.15),roof,.05)
    def animate(u,t):
        action=character['action'] if character else spec.get('action','idle');emotion=character['emotion'] if character else spec.get('emotion','neutral')
        # Reaction ramps into the expression; no artificial dialogue pose without real speech samples.
        code=spec.get('_mouthFrames',[])
        sample=code[min(len(code)-1,int(t*50))] if code else 0
        speech=(sample&15)/15 if sample and action=='talk' else 0
        if action=='talk':emotion=spec.get('speech',{}).get('emotion',emotion)
        ramp=(.22+.78*(u*u*(3-2*u))) if action=='react' and count>1 else 1
        reaction={'neutral':0,'happy':.22,'sad':-.17,'angry':-.13,'surprised':.60,'curious':.20}.get(emotion,0)*ramp
        face=face_performance(t,sum(ord(c) for c in character['id']) if character else 0,emotion,speech)
        blink=max(.07,1-face['blink']) if count>1 else 1.0
        aperture=max(.09, min(1.23, 1+reaction*.32))*blink
        for side,g,br,p in zip((-1,1),eye_groups,brows,iris_objs):
            g.scale.z=aperture
            p.location.x=side*-.015+.07*face['gazeX'];p.location.z=-.006+.04*face['gazeY']
            br.location.z=.405+reaction*.08+face['browRaise']*.055
            br.rotation_euler.y=side*(.20 if emotion=='angry' else -.18 if emotion=='sad' else -.10*reaction)
        head.rotation_euler.y=face['headTilt']*.45
        head.rotation_euler.x=.06*math.sin(t*3)-reaction*.13
        open_amount=speech if action=='talk' else max(0,reaction*.57) if action=='react' else 0
        jaw.rotation_euler.x=.52*open_amount
        mouth.scale.z=.067*max(.12,open_amount*1.7)
        for i,w in enumerate(wings):
            side=(-1,1)[i]
            w.rotation_euler.y=side*(.08+.025*math.sin(t*3)+(.72+.2*math.sin(t*9) if action=='wave' and i==1 else max(0,reaction)*.20))
        root.location.z=.015*math.sin(t*3)
        if action=='walk' and character is None:
            root.location.x=(u-.5)*1.15;root.location.z=.025*(1-math.cos(t*math.tau*3))
            root.rotation_euler.z=-.22
            for i,l in enumerate(legs):
                q=t*math.tau*1.5+i*math.pi
                l.rotation_euler.x=.39*math.sin(q);l.location.z=.50+max(0,math.sin(q))*.075
        else:
            root.rotation_euler.z=.035*math.sin(t*2)
        if character:
            keys=character.get('keys',[]);pos=interpolate(keys,'position',t,character['position']);yaw=interpolate(keys,'yaw',t,character['yaw'])
            root.location=pos;root.rotation_euler.z=math.radians(yaw);root.scale=(character['scale'],)*3
            if action in ('walk','run'):
                first=interpolate(keys,'position',0,character['position']);distance=math.hypot(pos[0]-first[0],pos[1]-first[1]);stride=.60*character['scale'];stance=.58
                for j,leg in enumerate(legs):
                    phase=distance/stride+j*.5;step=math.floor(phase);q=phase-step;sw=max(0,(q-stance)/(1-stance));world=(step-j*.5)*stride+stride*stance/2+stride*sw*sw*(3-2*sw)
                    leg.location.y=-(world-distance)/character['scale'];leg.location.z=.50+(.15 if action=='run' else .10)*math.sin(math.pi*sw)**2
                    leg.rotation_euler.x=.15*math.sin(q*math.tau)
            if action=='hop':root.location.z+=.36*4*u*(1-u);head.rotation_euler.x+=.10*math.sin(math.pi*u)
            if action=='hug':
                for j,w in enumerate(wings):
                    side=(-1,1)[j];w.rotation_euler.y=side*(.2+.65*math.sin(math.pi*u));w.rotation_euler.z=side*.55*math.sin(math.pi*u)
            if action=='wave':wings[1].rotation_euler.y=1.1+.22*math.sin(t*9)
    return root,animate
def make_cutaway():
    root=empty('Mechanical cross section')
    steel=main; bump(steel,45,.11,.022)
    edge=mat('Cut section warm oxide','#ae6553',.43,.31)
    brass=mat('Machined bronze','#b89451',.82,.27)
    rubber=mat('Seal','#222d36',0,.65)
    water=mat('Visible fluid','#e0b849',.20,.26)
    glow=mat('Flow highlights','#ffd96b',0,.28)
    p=glow.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=rgb('#ffc844');p.inputs['Emission Strength'].default_value=.7
    # Non-hazardous educational liquid circulation assembly: sectioned cylinder,
    # piston, seals, inlet/outlet, reservoir and explicitly illustrative flow markers.
    for z,r,h in ((1.40,.72,1.30),(.55,.57,.55),(2.20,.48,.32)):
        part(root,half_shell('Rear casing',z,r-.12,r,h,steel))
        part(root,half_shell('Section face',z,r-.145,r-.115,h,edge))
    part(root,ring((0,0,.27),.53,.055,steel));
    for i in range(10):
        z=.32+i*.035;part(root,half_shell('Machined reservoir rim',z,.54,.57,.022,steel))
    part(root,ring((0,0,.80),.59,.060,steel))
    part(root,ring((0,0,2.06),.63,.07,steel));part(root,ring((0,0,2.35),.44,.055,steel))
    for x in (-.49,.49):
        for y in (-.36,.36):
            part(root,rod((x,y,2.05),(x,y,2.38),.08,steel,12))
    part(root,rod((0,0,.28),(0,0,.57),.43,water))
    part(root,rod((-1.35,0,1.55),(-.63,0,1.55),.19,steel));part(root,rod((.63,0,1.55),(1.35,0,1.55),.19,steel))
    for x in (-1.12,1.12):
        part(root,rod((x-.10,0,1.55),(x+.10,0,1.55),.27,brass,14))
    for x in (-.49,.49):
        part(root,rod((x,.05,.64),(x,.05,1.94),.055,brass))
    valve=empty('Sliding internal piston',(0,0,1.28),root)
    part(valve,rod((0,0,-.14),(0,0,.14),.45,steel))
    part(valve,rod((0,0,-.17),(0,0,-.10),.46,rubber))
    part(valve,rod((0,0,.14),(0,0,.79),.09,brass))
    part(root,rod((0,0,2.34),(0,0,2.60),.11,steel))
    # Glowing flow indicators follow a visible schematic circulation path in front of the cutaway.
    path=[(-1.38,-.20,1.55),(-.65,-.20,1.55),(-.32,-.30,1.30),(-.22,-.35,.66),(.20,-.36,.44),(.40,-.25,.82),(.44,-.24,1.27),(.68,-.20,1.55),(1.38,-.20,1.55)]
    flows=[]
    for i in range(14):
        o=part(root,ball((0,0,0),(.058,.058,.058),glow));flows.append(o)
    def animate(u,t):
        valve.location.z=1.28+.22*math.sin(t*math.tau*.75) if spec.get('action')=='flow' else 1.28
        for i,o in enumerate(flows):
            pos=((i/len(flows)+(t*.55 if spec.get('action')=='flow' else 0))%1)*(len(path)-1)
            j=min(len(path)-2,int(pos));q=pos-j;o.location=Vector(path[j]).lerp(Vector(path[j+1]),q)
        root.rotation_euler.z=0
    return root,animate


def interpolate(keys,field,t,default):
    values=[(0,default,'linear')]+[(k['at'],k[field],k.get('ease','smooth')) for k in keys if field in k]
    if len(values)>1 and values[1][0]==0:values=values[1:]
    if t<=values[0][0]:return values[0][1]
    for i in range(1,len(values)):
        a,x,_=values[i-1];b,y,ease=values[i]
        if t<=b:
            q=(t-a)/max(1e-8,b-a)
            if ease=='hold':q=0 if q<1 else 1
            elif ease=='smooth':q=q*q*(3-2*q)
            elif ease=='in':q=q*q
            elif ease=='out':q=1-(1-q)**2
            if isinstance(x,(list,tuple)):return [v+(w-v)*q for v,w in zip(x,y)]
            return x+(y-x)*q
    return values[-1][1]

def surface_texture(material,kind,scale,color):
    if not kind or kind=='smooth':return
    nt=material.node_tree;bs=nt.nodes.get('Principled BSDF');tex=nt.nodes.new('ShaderNodeTexCoord')
    noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=3
    if kind=='brushed-metal':
        vector=nt.nodes.new('ShaderNodeVectorMath');vector.operation='MULTIPLY';vector.inputs[1].default_value=(1,20,1)
        nt.links.new(tex.outputs['Generated'],vector.inputs[0]);nt.links.new(vector.outputs[0],noise.inputs['Vector'])
    else:nt.links.new(tex.outputs['Generated'],noise.inputs['Vector'])
    node=noise
    if kind in ('wood','fabric'):
        wave=nt.nodes.new('ShaderNodeTexWave');wave.wave_type='BANDS';wave.bands_direction='Z' if kind=='wood' else 'DIAGONAL'
        wave.inputs['Scale'].default_value=scale;wave.inputs['Distortion'].default_value=2.4 if kind=='wood' else .15
        nt.links.new(tex.outputs['Generated'],wave.inputs['Vector']);node=wave
    ramp=nt.nodes.new('ShaderNodeValToRGB');base=rgb(color)
    variance={'stone':.46,'fabric':.18,'wood':.38,'brushed-metal':.12,'feather':.18}.get(kind,.15)
    ramp.color_ramp.elements[0].position=.18;ramp.color_ramp.elements[0].color=tuple(max(0,v*(1-variance)) for v in base[:3])+(1,)
    ramp.color_ramp.elements[1].position=.82;ramp.color_ramp.elements[1].color=tuple(min(1,v*(1+variance)) for v in base[:3])+(1,)
    nt.links.new(node.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs['Color'],bs.inputs['Base Color'])
    b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.14 if kind=='brushed-metal' else .28;b.inputs['Distance'].default_value=.025 if kind=='brushed-metal' else .045
    nt.links.new(node.outputs['Fac'],b.inputs['Height']);nt.links.new(b.outputs['Normal'],bs.inputs['Normal'])

def make_custom():
    root=empty('Custom authored scene')
    model=[]
    for item in spec['scene']['objects']:
        name=item['id'];kind=item['kind'];m=mat(name+' material',item['color'],item.get('metallic',0),item.get('roughness',.4))
        surface_texture(m,item.get('texture'),item.get('textureScale',24),item['color'])
        if item.get('emission',0)>0:
            p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=rgb(item['color']);p.inputs['Emission Strength'].default_value=item['emission']
        if kind=='box':o=cube((0,0,0),(1,1,1),m,item.get('bevel',.06))
        elif kind=='sphere':o=ball((0,0,0),(1,1,1),m)
        elif kind=='cylinder':o=rod((0,0,-1),(0,0,1),1,m,40)
        elif kind=='cone':o=cone((0,0,-1),(0,0,1),1,.02,m)
        elif kind=='torus':o=ring((0,0,0),.79,.21,m)
        elif kind=='plane':
            bpy.ops.mesh.primitive_plane_add(size=2);o=assign(bpy.context.object,m)
        elif kind=='group':o=empty(name)
        elif kind=='mesh':
            data=item['mesh'];me=bpy.data.meshes.new(name);me.from_pydata(data['vertices'],[],data['faces']);me.update()
            o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);assign(o,m)
            for poly in me.polygons:poly.use_smooth=data.get('smooth',True)
            if data.get('morphs'):
                o.shape_key_add(name='Basis')
                for morph in data['morphs']:
                    k=o.shape_key_add(name=morph['name'])
                    for j,v in enumerate(morph['vertices']):k.data[j].co=v
        elif kind=='text':
            bpy.ops.object.text_add();o=bpy.context.object;o.data.body=item['text'];o.data.extrude=.02;o.data.bevel_depth=.004;assign(o,m)
        else:raise RuntimeError('Unsupported custom object')
        o.name=name;part(root,o);model.append((o,item))
    by_id={item['id']:o for o,item in model}
    for o,item in model:
        if item.get('parent'):o.parent=by_id[item['parent']]
    def animate(u,t):
        for o,item in model:
            keys=item.get('keys',[])
            o.location=interpolate(keys,'position',t,item['position'])
            o.scale=interpolate(keys,'scale',t,item['scale'])
            o.rotation_euler=tuple(math.radians(x) for x in interpolate(keys,'rotation',t,item.get('rotation',[0,0,0])))
            for morph in item.get('mesh',{}).get('morphs',[]):o.data.shape_keys.key_blocks[morph['name']].value=interpolate(morph['keys'],'value',t,0)
        frames=spec.get('_mouthFrames',[]);sample=frames[min(len(frames)-1,int(t*50))] if frames else 0
        for bind in spec['scene'].get('expressionRig',[]):
            face=face_performance(t,bind.get('seed',sum(ord(c) for c in bind['objectId'])),spec.get('speech',{}).get('emotion',spec.get('emotion','neutral')),(sample&15)/15 if sample else 0)
            target=by_id[bind['objectId']].data.shape_keys.key_blocks[bind['morph']];target.value=max(0,min(1,face[bind['channel']]*bind.get('weight',1)))
        if spec.get('action')=='talk':
            frames=spec.get('_mouthFrames',[]);code=frames[min(len(frames)-1,int(t*50))] if frames else 0
            pose={1:'open',2:'round',3:'wide',4:'narrow'}.get(code>>4,'closed');strength=(code&15)/15 if code else 0
            for bind in spec['scene'].get('speechRig',[]):
                target=by_id[bind['objectId']].data.shape_keys.key_blocks[bind['morph']];target.value=strength if bind['pose']=='any' or bind['pose']==pose else 0
    return root,animate

actors=[]
animated=None
if spec['shape']=='sphere': actors=[ball((0,0,1.45),(1,1,1),main)]
elif spec['shape']=='cube': actors=[cube((0,0,1.45),(.78,.78,.78),main,.13)]
elif spec['shape']=='torus':
    bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=12,location=(0,0,1.45),rotation=(math.pi/2,0,0),major_radius=.8,minor_radius=.32)
    o=bpy.context.object
    for p in o.data.polygons:p.use_smooth=True
    actors=[assign(o,main)]
elif spec['shape']=='robot':
    actors=[cube((0,0,1.25),(.52,.32,.56),main),cube((0,0,2.12),(.62,.38,.4),main),cube((0,-.4,2.14),(.47,.06,.22),dark,.05)]
    for x in (-.24,.24):actors.append(ball((x,-.47,2.17),(.085,.04,.095),eye))
    for x in (-.77,.77):actors.append(cube((x,0,1.32),(.15,.2,.43),main,.09))
    for x in (-.29,.29):actors.append(cube((x,0,.47),(.2,.25,.38),dark,.08))
cast_models=[]
if spec['shape']=='bird' and spec.get('cast'):
    root=empty('Shared cast set')
    for i,character in enumerate(spec['cast']):
        actor,action=make_bird(character,i==0);cast_models.append((actor,action,character))
    def animate_cast(u,t):
        for actor,action,character in cast_models:action(u,t)
    animated=animate_cast
elif spec['shape']=='bird':root,animated=make_bird()
elif spec['shape']=='cutaway':root,animated=make_cutaway()
elif spec['shape']=='scene':root,animated=make_custom()
else:
    root=bpy.data.objects.new('Turntable',None);scene.collection.objects.link(root)
    for o in actors:o.parent=root
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=1.55,depth=.16,location=(0,0,.04));stage=assign(bpy.context.object,dark)
    for p in stage.data.polygons:p.use_smooth=True
if spec['shape']!='scene' or spec['scene'].get('ground',True):
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.05));assign(bpy.context.object,ground)
def point(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,loc,power,color,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=color;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;point(o,(0,0,1.3))
palette={'studio':((1,.91,.8),(.7,.88,1)),'warm':((1,.55,.26),(1,.88,.63)),'cool':((.48,.72,1),(.65,1,.9))}[spec['lighting']]
if spec['shape']=='scene' and spec['scene'].get('lights'):
    for i,l in enumerate(spec['scene']['lights']):
        d=bpy.data.lights.new('Authored light '+str(i),'AREA');d.energy=l['power'];d.color=rgb(l['color'])[:3];d.shape='DISK';d.size=l['size'];o=bpy.data.objects.new(d.name,d);scene.collection.objects.link(o);o.location=l['position'];point(o,l['target'])
else:
    area('Key',(-3,-4,6),650,palette[0],4);area('Fill',(4,-2,3),350,palette[1],4);area('Rim',(1,5,5),900,(.75,.85,1),3)
camera_data=bpy.data.cameras.new('Studio camera');camera=bpy.data.objects.new('Studio camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera
framing=spec.get('framing','medium')
bird=spec['shape']=='bird';technical=spec['shape']=='cutaway'
camera_data.lens={'wide':35,'medium':48,'close':65,'detail':80}[framing]
if spec.get('depthOfField',False) or spec['shape']=='scene' and any('focusDistance' in k or 'fStop' in k for k in spec['scene']['camera']):
    camera_data.dof.use_dof=True
    camera_data.dof.aperture_fstop=3.5 if bird else 5.6
count=1 if spec['mode']=='still' else spec['seconds']*spec['fps']
for i in range(count):
    u=i/max(1,count-1)
    t=i/spec['fps']
    if animated:animated(u,t)
    distance={'wide':8.5,'medium':6.7,'close':4.8,'detail':3.6}[framing]
    target_z=1.25
    if bird:target_z=1.87 if framing in ('close','detail') else 1.30
    if technical:target_z=1.45 if framing!='detail' else 1.12;distance*=.86
    if spec.get('aspectRatio')=='9:16':distance*=1.23
    motion=spec['motion'];smooth=u*u*(3-2*u)
    angle=-math.pi/2+(.05 if bird or technical else .35)
    if motion=='orbit' and count>1:angle+=(smooth*math.tau if not (bird or technical) else (smooth-.5)*.60)
    if motion=='dolly' and count>1:distance*=1-.18*smooth
    if motion=='sweep' and count>1:angle+=(smooth-.5)*1.70
    if motion=='pullback' and count>1:distance*=.88+.28*smooth
    crane=1.75*smooth if motion=='crane' and count>1 else 0
    truck=(smooth-.5)*.80 if motion=='truck' and count>1 else 0
    target=(root.location.x if bird else 0,0,target_z)
    if cast_models:
        focused=next((a for a,_,c in cast_models if c['id']==spec.get('focus')),None)
        chosen=[focused] if focused else [a for a,_,_ in cast_models]
        target=(sum(a.location.x for a in chosen)/len(chosen),sum(a.location.y for a in chosen)/len(chosen),sum(a.location.z+(1.85 if focused else 1.28)*a.scale.z for a in chosen)/len(chosen))
        if not focused:distance=max(distance, max(a.location.x for a in chosen)-min(a.location.x for a in chosen)+5.0)
        target_z=target[2]
    camera.location=(target[0]+distance*math.cos(angle)+truck,target[1]+distance*math.sin(angle),target_z+(1.6 if framing in ('wide','medium') else .30)+crane)
    if spec['shape']=='scene':
        keys=spec['scene']['camera'];first=keys[0]
        camera.location=interpolate(keys,'position',t,first['position']);target=interpolate(keys,'target',t,first['target']);camera_data.lens=interpolate(keys,'lens',t,first['lens'])
        if (camera.location-Vector(target)).length<.1:raise RuntimeError('Camera intersects its target between keyframes')
    point(camera,target)
    if camera_data.dof.use_dof:
        distance=(camera.location-Vector(target if spec['shape']=='scene' else (target[0],target[1]-.38,target_z))).length
        if spec['shape']=='scene':
            camera_data.dof.focus_distance=interpolate(keys,'focusDistance',t,distance);camera_data.dof.aperture_fstop=interpolate(keys,'fStop',t,5.6)
        else:camera_data.dof.focus_distance=distance
    if motion=='turntable' and count>1 and spec['shape']!='scene':root.rotation_euler.z=u*math.tau
    scene.frame_set(i+1);scene.render.filepath=os.path.join(out,'frame_%05d.png'%(i+1))
    bpy.ops.render.render(write_still=True)









