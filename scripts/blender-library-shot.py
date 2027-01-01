# SPDX-License-Identifier: GPL-2.0-or-later
# Studio-authored motion adapter for two verified CC-BY data-only rigs.
# Only backend-supplied absolute paths from the fixed SHA-256 allowlist are accepted.
# Blender runs with --disable-autoexec and this script never evaluates asset code.
import bpy,json,math,sys,os
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
with open(args[0],encoding='utf-8') as f:spec=json.load(f)
out=args[1];kind=spec['libraryRig']
if kind not in ('rain','forest-bird'):raise RuntimeError('Unknown offline library character')
bpy.ops.wm.open_mainfile(filepath=spec['_rigSource'],load_ui=False,use_scripts=False)
if bpy.data.texts or bpy.data.libraries:raise RuntimeError('Verified rig must contain no embedded text or external linked files')
scene=bpy.context.scene;rain=kind=='rain';rig=bpy.data.objects.get('RIG-rain' if rain else 'RIG-bird')
if rig is None:raise RuntimeError('Missing reviewed rig')
if rig.animation_data:
    rig.animation_data.action=None
    for track in rig.animation_data.nla_tracks:track.mute=True
for o in list(scene.objects):
    if o.type in ('CAMERA','LIGHT'):bpy.data.objects.remove(o,do_unlink=True)
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples={'draft':4,'balanced':20,'high':64}[spec['quality']];scene.cycles.use_denoising=True
# Stable CPU noise sampling; retain the inexpensive draft preset.
if spec['quality']!='draft':
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_min_samples=8 if spec['quality']=='balanced' else 16
    scene.cycles.adaptive_threshold=.08 if spec['quality']=='balanced' else .035
    scene.cycles.use_animated_seed=False
    scene.view_settings.view_transform='AgX'

scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.resolution_x,scene.render.resolution_y={'360p':(640,360),'480p':(854,480),'720p':(1280,720),'1080p':(1920,1080),'4k':(3840,2160)}[spec['resolution']]
if spec.get('aspectRatio')=='9:16':scene.render.resolution_x,scene.render.resolution_y=scene.render.resolution_y,scene.render.resolution_x
if spec.get('aspectRatio')=='1:1':scene.render.resolution_x=scene.render.resolution_y
scene.render.resolution_percentage=100;scene.render.fps=spec['fps'];scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB';scene.render.image_settings.color_depth='8';scene.render.film_transparent=False
if spec['quality']=='draft':
    scene.render.use_simplify=True
    scene.render.simplify_subdivision_render=1
else:
    scene.render.use_simplify=False
height=1.66 if rain else .17
factor=height/1.66
def rgba(hex):
    v=[int(hex[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)+(1,)
stage_mat=bpy.data.materials.new('Studio stage');stage_mat.use_nodes=True;stage_mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgba(spec['background']);stage_mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.72
bpy.ops.mesh.primitive_plane_add(size=200*factor,location=(0,0,-.015*factor));bpy.context.object.data.materials.append(stage_mat)
scene.world=bpy.data.worlds.new('Studio offline world');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.20,.24,.31,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.38
def point(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,where,power,col,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power*factor*factor;d.color=col;d.shape='DISK';d.size=size*factor;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=Vector(where)*factor;point(o,(0,0,height*.68));return o
palette={'studio':((1,.91,.82),(.73,.86,1)),'warm':((1,.81,.65),(.72,.84,1)),'cool':((.56,.76,1),(.8,.95,1))}[spec['lighting']]
key=area('Studio key',(-3,-4,4.4),850,palette[0],2.7);fill=area('Studio fill',(3,-2.4,2.8),400,palette[1],3.1);rim=area('Studio rim',(1.4,2.6,3.0),700,(.84,.91,1),2.5)
for light in (key,fill,rim):light['base_y']=light.location.y
camera_data=bpy.data.cameras.new('Studio character camera');camera=bpy.data.objects.new('Studio character camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera_data.clip_start=.005*factor;camera_data.clip_end=200*factor
camera_data.dof.use_dof=bool(spec.get('depthOfField'));camera_data.dof.aperture_fstop=4.0 if rain else 5.6
framing=spec.get('framing','medium');action=spec.get('action','idle');emotion=spec.get('speech',{}).get('emotion',spec.get('emotion','neutral'))
frames=spec.get('_mouthFrames',[]);count=1 if spec['mode']=='still' else int(spec['seconds']*spec['fps'])
bones=rig.pose.bones
if rain:
    for keyname in ('ik_arm_left','ik_arm_right','ik_leg_left','ik_leg_right'):bones['Properties_IKFK'][keyname]=1.0
else:
    for keyname in ('ik_left_leg','ik_right_leg'):bones['Properties'][keyname]=1.0
bpy.context.view_layer.update()
root_name='ROOT' if rain else 'root'
control_names=([root_name,'IK-Hand.L','IK-Hand.R','MSTR-Foot.L','MSTR-Foot.R','MSTR-Hips'] if rain else [root_name,'IK-MSTR-Foot.L','IK-MSTR-Foot.R','MSTR-Spine_Hips'])
base={name:bones[name].matrix.copy() for name in control_names if name in bones}
def move(name,where):
    b=bones[name];m=base[name].copy();m.translation=Vector(where);b.matrix=m
def rotate(name,values):
    b=bones.get(name)
    if b:b.rotation_mode='XYZ';b.rotation_euler=values
def loc(name,xyz):
    b=bones.get(name)
    if b:b.location=xyz
def scale(name,xyz):
    b=bones.get(name)
    if b:b.scale=xyz
def ease(v):
    v=max(0,min(1,v));return v*v*(3-2*v)
def blink(t):
    q=((t+.29)%3.1)-1.36
    return max(0,1-abs(q)/.09)**1.3
def foot_contact(distance,stride,side,lift):
    p=distance/stride+side*.5;step=math.floor(p);phase=p-step;stance=.58;swing=max(0,(phase-stance)/(1-stance));return (step-side*.5)*stride+stride*stance/2+stride*ease(swing),lift*math.sin(math.pi*swing)**2
def frame_pose(t,u):
    sample=frames[min(len(frames)-1,int(t*50))] if frames else 0
    strength=(sample&15)/15 if action=='talk' else 0
    family=sample>>4 if sample else 0
    reaction=.7 if emotion=='surprised' else .3 if emotion=='curious' else 0
    smile=.006 if emotion=='happy' else -.002 if emotion in ('sad','angry') else 0
    breath=math.sin(t*2.2);distance=(t*.43 if rain else t*.042) if action=='walk' else 0
    root=base[root_name].translation.copy();root.y-=distance;move(root_name,root)
    bpy.context.view_layer.update()
    if rain:
        if action=='walk':
            for j,name in enumerate(('MSTR-Foot.L','MSTR-Foot.R')):
                world,lift=foot_contact(distance,.46,j,.10);p=base[name].translation.copy();p.y-=world;p.z+=lift;move(name,p)
        else:
            for name in ('MSTR-Foot.L','MSTR-Foot.R'):move(name,base[name].translation)
        p=base['MSTR-Hips'].translation.copy();p.y-=distance;p.z+=.014*breath if action!='walk' else .014*abs(math.sin(distance/.46*math.tau));move('MSTR-Hips',p)
        left=(.26,-.10-distance,.90+.015*breath);right=(-.26,-.09-distance,.91-.015*breath)
        if action=='wave':
            q=1 if count==1 else ease(min(1,u*3))*ease(min(1,(1-u)*4));right=(-.26-.10*q,-.09-distance-.11*q,.91+.52*q+.035*q*math.sin(t*math.tau*2.4))
        elif action=='talk':right=(-.26-.04*strength,-.09-distance-.12*strength,.91+.17*strength+.035*math.sin(t*5))
        elif action=='walk':
            q=math.sin(distance/.46*math.tau);left=(.26,-.10-distance+q*.14,.9);right=(-.26,-.10-distance-q*.14,.9)
        move('IK-Hand.L',left);move('IK-Hand.R',right)
        rotate('FK-Head',(.035*breath-.05*reaction,.055*math.sin(t*1.6),.06*math.sin(t*2.4)))
        rotate('MSTR-Jaw',(.36*strength+.12*reaction if action=='react' else .36*strength,0,0))
        scale('MSTR-Mouth',(1-.20*strength if family==2 else 1+.08*strength if family==3 else 1,1,1))
        for side in ('L','R'):
            loc('ACT-Lips_Corner.'+side,(0,0,smile+(.007 if family==3 else -.004 if family==2 else 0)*strength))
            loc('ACT-Eyelid_Upper.'+side,(0,-.036*blink(t),0))
            loc('MSTR-Eyebrow.'+side,(0,.003*breath,.006*reaction))
        loc('TGT-Eyes',(.008*math.sin(t*1.35),0,.004*breath))
    else:
        # Source's genuine wing-fold action is driven by ACT-Wing_Fold scale Y (1=open, .2=fold).
        fold=.20
        scale('ACT-Wing_Fold.L',(1,fold,1))
        q=1 if count==1 else ease(min(1,u*3))*ease(min(1,(1-u)*3))
        scale('ACT-Wing_Fold.R',(1,fold+.55*q if action=='wave' else fold,1))
        rotate('FK-Wing1.R',(0,0,.20*q*math.sin(t*math.tau*2) if action=='wave' else 0))
        rotate('FK-Head',(.045*breath-.10*reaction,.06*math.sin(t*2),.10*math.sin(t*2.1)))
        rotate('Beak_Lower',(.45*strength+.15*reaction if action=='react' else .45*strength,0,0))
        for side in ('L','R'):loc('SK-Eyelid_Upper.'+side,(0,-.012*blink(t),0))
        if action=='walk':
            for j,name in enumerate(('IK-MSTR-Foot.L','IK-MSTR-Foot.R')):
                world,lift=foot_contact(distance,.035,j,.009);p=base[name].translation.copy();p.y-=world;p.z+=lift;move(name,p)
        else:
            for name in ('IK-MSTR-Foot.L','IK-MSTR-Foot.R'):move(name,base[name].translation)
    bpy.context.view_layer.update();return distance
for i in range(count):
    t=i/spec['fps'];u=i/max(1,count-1);scene.frame_set(i+1);distance=frame_pose(t,u)
    target_z=height*({'wide':.55,'medium':.68,'close':.86,'detail':.87}[framing])
    dist=height*({'wide':3.0,'medium':2.12,'close':1.13,'detail':.83}[framing])
    camera_data.lens={'wide':41,'medium':48,'close':60,'detail':63}[framing]
    if spec.get('aspectRatio')=='9:16':dist*=1.38
    angle=-math.pi/2+.23;phase=ease(u)
    if spec['motion']=='orbit':angle+=(phase-.5)*.58
    if spec['motion']=='dolly':dist*=1-.13*phase
    if spec['motion']=='sweep' and count>1:angle+=(phase-.5)*1.70
    if spec['motion']=='pullback' and count>1:dist*=.88+.28*phase
    crane=height*.85*phase if spec['motion']=='crane' and count>1 else 0
    truck=(phase-.5)*height*.25 if spec['motion']=='truck' else 0
    target=(0,-distance,target_z)
    camera.location=(dist*math.cos(angle)+truck,-distance+dist*math.sin(angle),target_z+height*(.22 if framing in ('wide','medium') else .08)+crane);point(camera,target)
    camera_data.dof.focus_distance=(camera.location-Vector(target)).length
    for light in (key,fill,rim):light.location.y=light['base_y']-distance;point(light,(0,-distance,height*.68))
    scene.render.filepath=os.path.join(out,'frame_%05d.png'%(i+1));bpy.ops.render.render(write_still=True)

