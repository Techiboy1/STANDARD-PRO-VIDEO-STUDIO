# SPDX-License-Identifier: GPL-2.0-or-later
# Fixed, data-only, professional two-actor performance adapter.
# Source paths supplied only by the backend's verified rig allowlist.
import bpy, math, os, sys, json
from mathutils import Vector,Matrix
args=sys.argv[sys.argv.index('--')+1:]
with open(args[0],encoding='utf-8') as f:spec=json.load(f)
out=args[1];scene=bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
rig_sources=spec['_rigSources'];characters=spec['libraryCast']
if len(characters)!=2 or set(rig_sources)!=set(a['rig'] for a in characters):raise RuntimeError('Invalid verified professional cast source map')
actor_map={}
def clamp(x,a,b):return max(a,min(b,x))
def smooth(x):x=clamp(x,0,1);return x*x*(3-2*x)
def ease(q,name):
    if name=='hold':return 0 if q<1 else 1
    if name=='in':return q*q
    if name=='out':return 1-(1-q)*(1-q)
    return q if name=='linear' else smooth(q)
def fields(a,field,t):
    keys=[(0,a[field],'linear')]+[(k['at'],k[field],k.get('ease','smooth')) for k in a.get('keys',[]) if field in k]
    if len(keys)>1 and keys[1][0]==0:keys=keys[1:]
    if t<=keys[0][0]:return keys[0][1]
    for j in range(1,len(keys)):
        l,x,_=keys[j-1];r,y,e=keys[j]
        if t<=r:
            q=ease((t-l)/max(.000001,r-l),e)
            return [v+(w-v)*q for v,w in zip(x,y)] if isinstance(x,list) else x+(y-x)*q
    return keys[-1][1]
def state(a,t,field):
    value=a[field];start=0;end=float(spec['seconds'])
    for k in a.get('keys',[]):
        if field not in k:continue
        if k['at']<=t:value=k[field];start=k['at']
        elif k[field]!=value:end=k['at'];break
    return value,start,end
def travelled(a,t):
    keys=[0]+[k['at'] for k in a.get('keys',[]) if 'position' in k and 0<k['at']<t]+[t]
    pts=[Vector(fields(a,'position',q)) for q in keys]
    return sum((v-u).length for u,v in zip(pts,pts[1:]))
def planar_heading(a,t):
    q=max(0,t-.01);r=min(float(spec['seconds']),t+.01);d=Vector(fields(a,'position',r))-Vector(fields(a,'position',q));d.z=0
    return d.normalized() if d.length>.00001 else Vector((math.sin(math.radians(fields(a,'yaw',t))),-math.cos(math.radians(fields(a,'yaw',t))),0))
def rgba(c):
    v=[int(c[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)+(1,)
def blink(t,seed):
    q=((t+seed*.071)%3.1)-1.36
    return max(0,1-abs(q)/.09)**1.3
def foot_contact(distance,stride,side,lift):
    p=distance/stride+side*.5;step=math.floor(p);phase=p-step;stance=.58;swing=max(0,(phase-stance)/(1-stance));return (step-side*.5)*stride+stride*stance/2+stride*smooth(swing),lift*math.sin(math.pi*swing)**2
class Actor:
    def __init__(self,a,index):
        self.a=a;self.name=a['id'];self.rain=a['rig']=='rain';self.height=(1.66 if self.rain else .17)*a['scale'];self.seed=sum(ord(c) for c in self.name)%41
        source=rig_sources[a['rig']];collname='CH-rain' if self.rain else 'CH-bird'
        with bpy.data.libraries.load(source,link=False,recursive=True,reuse_local_id=False) as (available,dst):
            if available.libraries or collname not in available.collections:raise RuntimeError('Unexpected linked dependency in verified rig')
            dst.collections=[collname]
        coll=dst.collections[0];scene.collection.children.link(coll);own=set(coll.all_objects)
        self.rig=next((o for o in own if o.type=='ARMATURE' and o.name.startswith('RIG-')),None)
        if not self.rig:raise RuntimeError('Missing independent reviewed armature')
        self.b=self.rig.pose.bones;self.holder=bpy.data.objects.new('Cast '+self.name,None);scene.collection.objects.link(self.holder)
        self.holder.location=(0,0,0);self.holder.scale=(1,1,1)
        # Independent parent container, preserving imported transforms; widgets stay hidden.
        for obj in own:
            if obj.name.startswith(('WGT-','META-')):obj.hide_render=True
            if obj.parent not in own:
                old=obj.matrix_world.copy();obj.parent=self.holder;obj.matrix_world=old
        for c in coll.children:
            if c.name.startswith(('rain-rig','bird.rig')):
                for child in c.children:
                    if 'widgets' in child.name or 'helpers' in child.name:child.hide_render=True
        if self.rain and a.get('costumeColor'):
            # Tint existing diffuse texture while retaining all other material properties.
            for obj in own:
                if not obj.name.startswith('GEO-rain-top') or obj.type!='MESH':continue
                for slot in obj.material_slots:
                    material=slot.material.copy();slot.material=material;nt=material.node_tree;bs=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
                    if not bs:raise RuntimeError('Reviewed costume material lacks a Principled shader')
                    socket=bs.inputs['Base Color'];mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.92;mix.inputs[2].default_value=rgba(a['costumeColor'])
                    if socket.is_linked:nt.links.new(socket.links[0].from_socket,mix.inputs[1])
                    else:mix.inputs[1].default_value=socket.default_value
                    nt.links.new(mix.outputs[0],socket)
        if self.rig.animation_data:
            self.rig.animation_data.action=None
            for track in self.rig.animation_data.nla_tracks:track.mute=True
            for fc in self.rig.animation_data.drivers:
                if fc.driver.type=='SCRIPTED' and not fc.driver.is_simple_expression:raise RuntimeError('Non-simple rig driver in data-only asset')
                for v in fc.driver.variables:
                    for target in v.targets:
                        if isinstance(target.id,bpy.types.Object) and target.id not in own:raise RuntimeError('Rig driver crosses actor boundary')
        if self.rain:
            control=self.b['Properties_IKFK']
            for key in ('ik_arm_left','ik_arm_right','ik_leg_left','ik_leg_right'):control[key]=1.0
            names=['IK-Hand.L','IK-Hand.R','MSTR-Foot.L','MSTR-Foot.R','MSTR-Hips','TGT-Eyes']
        else:
            control=self.b['Properties']
            for key in ('ik_left_leg','ik_right_leg'):control[key]=1.0
            names=['IK-MSTR-Foot.L','IK-MSTR-Foot.R','MSTR-Spine_Hips']
        bpy.context.view_layer.update()
        self.base={name:self.b[name].matrix.copy() for name in names if name in self.b}
        self.action='idle';self.position=Vector(a['position']);self.emotion=a['emotion'];self.blend=1
    def move(self,name,p):
        m=self.base[name].copy();m.translation=Vector(p);self.b[name].matrix=m
    def rotate(self,name,v):
        b=self.b.get(name)
        if b:b.rotation_mode='XYZ';b.rotation_euler=v
    def loc(self,name,v):
        b=self.b.get(name)
        if b:b.location=v
    def scale(self,name,v):
        b=self.b.get(name)
        if b:b.scale=v
    def world(self,v):return self.rig.matrix_world@Vector(v)
    def local(self,v):return self.rig.matrix_world.inverted()@Vector(v)
    def bone_world(self,name):return self.world(self.b[name].head)
    def place(self,t,still):
        self.position=Vector(fields(self.a,'position',t));self.holder.location=self.position;self.holder.rotation_euler=(0,0,math.radians(fields(self.a,'yaw',t)));self.holder.scale=(self.a['scale'],)*3
        self.action,start,end=state(self.a,t,'action');self.emotion,_,_=state(self.a,t,'emotion')
        self.blend=1 if still else min(smooth((t-start)/.23),smooth((end-t)/.23) if end<spec['seconds'] else 1)
    def pose(self,t,still,sample,cue):
        strength=(sample&15)/15 if cue else 0;family=sample>>4 if sample else 0
        emo=cue.get('emotion',self.emotion) if cue else self.emotion;reaction=.7 if emo=='surprised' else .3 if emo=='curious' else 0
        smile=.0055 if emo=='happy' else -.002 if emo in ('sad','angry') else 0
        breath=math.sin(t*2.2+self.seed*.15);distance=travelled(self.a,t)
        u=clamp(distance/max(.0001,self.a['scale']),0,99)
        localdir=self.holder.matrix_world.to_3x3().inverted()@planar_heading(self.a,t);localdir.z=0
        localdir=localdir.normalized() if localdir.length>.00001 else Vector((0,-1,0))
        if self.rain:
            if self.action=='walk':
                for j,name in enumerate(('MSTR-Foot.L','MSTR-Foot.R')):
                    contact,lift=foot_contact(u,.46,j,.10);p=self.base[name].translation.copy()+localdir*(contact-u);p.z+=lift;self.move(name,p)
            else:
                for name in ('MSTR-Foot.L','MSTR-Foot.R'):self.move(name,self.base[name].translation)
            p=self.base['MSTR-Hips'].translation.copy();p.z+=.014*breath if self.action!='walk' else .014*abs(math.sin(u/.46*math.tau));self.move('MSTR-Hips',p)
            left=Vector((.26,-.10,.90+.015*breath));right=Vector((-.26,-.09,.91-.015*breath))
            if self.action=='wave':
                q=self.blend;right=Vector((-.26-.10*q,-.09-.11*q,.91+.52*q+.035*q*math.sin(t*math.tau*2.4)))
            elif self.action=='walk':
                q=math.sin(u/.46*math.tau);left=Vector((.26,-.10+q*.14,.9));right=Vector((-.26,-.10-q*.14,.9))
            elif cue and self.action not in ('reach','hug','handshake'):
                right=Vector((-.26-.035*strength,-.09-.09*strength,.91+.12*strength))
            self.move('IK-Hand.L',left);self.move('IK-Hand.R',right)
            self.rotate('FK-Head',(.03*breath-.035*reaction,0,.035*math.sin(t*2.4+self.seed)))
            # Authored gravity pose on actual ponytail joints; gentle secondary sway.
            self.rotate('FK-Hair_Ponytail1',(-.78,.02*breath,0))
            self.rotate('FK-Hair_Ponytail2',(-.38,0,.035*breath))
            self.rotate('FK-Hair_Ponytail3',(-.14,0,.025*breath))

            self.rotate('MSTR-Jaw',(.27*strength+(.10*reaction if self.action=='react' else 0),0,0))
            self.scale('MSTR-Mouth',(1-.20*strength if family==2 else 1+.08*strength if family==3 else 1,1,1))
            for side in ('L','R'):
                self.loc('ACT-Lips_Corner.'+side,(0,0,smile+(.006 if family==3 else -.004 if family==2 else 0)*strength))
                self.loc('ACT-Eyelid_Upper.'+side,(0,-.036*blink(t,self.seed),0))
                self.loc('MSTR-Eyebrow.'+side,(0,.002*breath,.006*reaction))
            self.loc('TGT-Eyes',(.005*math.sin(t*1.35),0,.003*breath))
        else:
            fold=.20;self.scale('ACT-Wing_Fold.L',(1,fold,1));self.scale('ACT-Wing_Fold.R',(1,fold+.55*self.blend if self.action=='wave' else fold,1))
            self.rotate('FK-Wing1.R',(0,0,.20*self.blend*math.sin(t*math.tau*2) if self.action=='wave' else 0))
            self.rotate('FK-Head',(.045*breath-.10*reaction,.025*math.sin(t*2),.045*math.sin(t*2.1)))
            self.rotate('Beak_Lower',(.40*strength+(.15*reaction if self.action=='react' else 0),0,0))
            for side in ('L','R'):self.loc('SK-Eyelid_Upper.'+side,(0,-.012*blink(t,self.seed),0))
            if self.action=='walk':
                for j,name in enumerate(('IK-MSTR-Foot.L','IK-MSTR-Foot.R')):
                    contact,lift=foot_contact(u,.035,j,.009);p=self.base[name].translation.copy()+localdir*(contact-u);p.z+=lift;self.move(name,p)
            else:
                for name in ('IK-MSTR-Foot.L','IK-MSTR-Foot.R'):self.move(name,self.base[name].translation)
    def eyes(self,target):
        head=self.b['FK-Head'];p=head.matrix.copy();origin=p.translation.copy();local=self.local(target);delta=local-origin
        if delta.length<.00001:return
        yaw=clamp(math.atan2(delta.x,-delta.y),-.85,.85);pitch=clamp(math.atan2(delta.z,math.hypot(delta.x,delta.y)),-.38,.38)
        # Turn the actual FK head control around its own pivot in armature space.
        # Positive yaw faces local +X, with -Y as the original forward axis.
        mat=Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(-pitch,4,'X')@p;mat.translation=origin;head.matrix=mat
        if self.rain and 'TGT-Eyes' in self.base:
            direction=delta.normalized();self.move('TGT-Eyes',origin+direction*.55)
    def shoulder(self,hand):return self.bone_world('FK-Upperarm.'+('L' if hand=='left' else 'R'))
    def wrist(self,hand):return self.bone_world('DEF-Hand.'+('L' if hand=='left' else 'R'))
    def control_wrist(self,hand):return self.bone_world('IK-Hand.'+('L' if hand=='left' else 'R'))
    def anchor(self,kind,hand):
        if not self.rain:return self.world((0,-.025,.093))
        if kind=='hand':return self.wrist(hand)
        if kind=='shoulder':return self.shoulder(hand)
        return self.world((0,-.035,1.06))
    def contact(self,hand,target,w):
        name='IK-Hand.'+('L' if hand=='left' else 'R');origin=self.shoulder(hand);maxreach=.445*self.a['scale'];local=self.local(target)
        if (target-origin).length>maxreach:
            raise RuntimeError('Reach target is too far for '+self.name+'. Move the actors closer or change the authored keyframe positions.')
        current=self.b[name].head.copy();self.move(name,current.lerp(local,w))
        return (self.name,hand,target)
for index,character in enumerate(characters):
    entity=Actor(character,index);actor_map[entity.name]=entity
if bpy.data.texts:raise RuntimeError('Verified professional cast must not contain embedded script texts')
expected={os.path.normcase(os.path.realpath(p)) for p in rig_sources.values()}
if any(os.path.normcase(os.path.realpath(bpy.path.abspath(l.filepath))) not in expected for l in bpy.data.libraries):raise RuntimeError('Unexpected external dependency')
if len({a.rig.as_pointer() for a in actor_map.values()})!=len(actor_map):raise RuntimeError('Cast armatures were not independent')
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples={'draft':4,'balanced':20,'high':64}[spec['quality']];scene.cycles.use_denoising=True
# Stable CPU noise sampling; retain the inexpensive draft preset.
if spec['quality']!='draft':
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_min_samples=8 if spec['quality']=='balanced' else 16
    scene.cycles.adaptive_threshold=.08 if spec['quality']=='balanced' else .035
    scene.cycles.use_animated_seed=False
    scene.view_settings.view_transform='AgX'

scene.render.threads_mode='FIXED';scene.render.threads=2;scene.render.use_simplify=spec['quality']=='draft'
if scene.render.use_simplify:scene.render.simplify_subdivision_render=1
scene.render.resolution_x,scene.render.resolution_y={'360p':(640,360),'480p':(854,480),'720p':(1280,720),'1080p':(1920,1080),'4k':(3840,2160)}[spec['resolution']]
if spec.get('aspectRatio')=='9:16':scene.render.resolution_x,scene.render.resolution_y=scene.render.resolution_y,scene.render.resolution_x
if spec.get('aspectRatio')=='1:1':scene.render.resolution_x=scene.render.resolution_y
scene.render.resolution_percentage=100;scene.render.fps=spec['fps'];scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB';scene.render.image_settings.color_depth='8';scene.render.film_transparent=False
ground=bpy.data.materials.new('Studio professional stage');ground.use_nodes=True;p=ground.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgba(spec['background']);p.inputs['Roughness'].default_value=.75
# Finite floor and world, same physical lighting for both actors.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.016));bpy.context.object.data.materials.append(ground)
scene.world=bpy.data.worlds.new('Offline cast world');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.20,.25,.34,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.42
def point(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,power,color,size,offset):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=color;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);return o,Vector(offset)
palette={'studio':((1,.91,.82),(.73,.86,1)),'warm':((1,.81,.65),(.72,.84,1)),'cool':((.56,.76,1),(.8,.95,1))}[spec['lighting']]
lights=[area('Cast key',950,palette[0],3.6,(-3,-4,4.3)),area('Cast fill',470,palette[1],3.2,(3.8,-2.4,3.0)),area('Cast rim',780,(.84,.91,1),3.0,(1.4,2.6,3.8))]
camera_data=bpy.data.cameras.new('Studio cast camera');camera=bpy.data.objects.new('Studio cast camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera_data.clip_start=.005;camera_data.clip_end=200
camera_data.dof.use_dof=bool(spec.get('depthOfField'));camera_data.dof.aperture_fstop=5.6
count=1 if spec['mode']=='still' else spec['seconds']*spec['fps'];mouths=spec.get('_mouthFrames',[]);cues=spec.get('dialogues',[]);framing=spec.get('framing','wide');records=[];voice_records=[]
for i in range(count):
    t=i/spec['fps'];u=i/max(1,count-1);scene.frame_set(i+1)
    for actor in actor_map.values():actor.place(t,count==1)
    bpy.context.view_layer.update()
    active=next((c for c in cues if c['start']<=t<c['end']),None);mouth=mouths[min(len(mouths)-1,int(t*50))] if mouths else 0
    for actor in actor_map.values():actor.pose(t,count==1,mouth,active if active and active['speaker']==actor.name else None)
    bpy.context.view_layer.update()
    for actor in actor_map.values():
        target=actor_map.get(actor.a.get('lookAt'))
        if target:
            aim=target.bone_world('FK-Head')+Vector((0,0,target.height*.05));actor.eyes(aim)
    bpy.context.view_layer.update()
    contacts=[];paired=set()
    for actor in actor_map.values():
        if actor.action not in ('reach','hug','handshake'):continue
        target=actor_map[actor.a['target']];hand=actor.a.get('hand','right')
        if actor.action=='handshake':
            pair=tuple(sorted((actor.name,target.name)))
            if pair in paired:continue
            if target.action!='handshake':raise RuntimeError('Both actors must be in handshake action at the same time.')
            paired.add(pair);other=target.a.get('hand','right');a=actor.shoulder(hand);b=target.shoulder(other);direction=(b-a);direction.z=0
            if direction.length<.0001:raise RuntimeError('Handshake actors overlap; separate positions.')
            direction.normalize();mid=(a+b)*.5-Vector((0,.10,.20*min(actor.a['scale'],target.a['scale'])))
            w=min(actor.blend,target.blend)
            contacts.append(actor.contact(hand,mid-direction*.055*actor.a['scale'],w))
            contacts.append(target.contact(other,mid+direction*.055*target.a['scale'],w))
        elif actor.action=='hug':
            # Two bounded IK hand targets at either side of the other actor torso.
            for hand in ('left','right'):
                other='right' if hand=='left' else 'left';p=target.shoulder(other)-Vector((0,0,.18*target.a['scale']));contacts.append(actor.contact(hand,p,actor.blend))
        else:contacts.append(actor.contact(hand,target.anchor(actor.a.get('targetAnchor','body'),actor.a.get('targetHand','right')),actor.blend))
    bpy.context.view_layer.update()
    voice_records.append({'frame':i+1,'time':t,'activeSpeaker':active['speaker'] if active else None,'sample':mouth,'jaw':{a.name:float(a.b['MSTR-Jaw' if a.rain else 'Beak_Lower'].rotation_euler.x) for a in actor_map.values()}})
    if contacts:records.append({'frame':i+1,'contacts':[{'actor':name,'hand':hand,'target':list(target),'actual':list(actor_map[name].wrist(hand)),'controller':list(actor_map[name].control_wrist(hand))} for name,hand,target in contacts]})
    chosen=[actor_map[spec['focus']]] if spec.get('focus') else list(actor_map.values());center=Vector((sum(a.position.x for a in chosen)/len(chosen),sum(a.position.y for a in chosen)/len(chosen),sum(a.position.z+a.height*(.85 if spec.get('focus') and framing in ('close','detail') else .55) for a in chosen)/len(chosen)))
    maxheight=max(a.height for a in chosen);spread=max(a.position.x for a in chosen)-min(a.position.x for a in chosen);spread+=max(a.height for a in chosen)*.48
    dist=max(maxheight*({'wide':2.8,'medium':2.20,'close':1.4,'detail':1.05}[framing]),spread*1.75)
    if not spec.get('focus'):dist=max(dist,maxheight*2.45,spread*1.85)
    if spec.get('aspectRatio')=='9:16':dist*=1.40
    angle=-math.pi/2+.08;phase=smooth(u)
    if spec['motion']=='orbit':angle+=(phase-.5)*.35
    if spec['motion']=='dolly':dist*=1-.10*phase
    if spec['motion']=='sweep' and count>1:angle+=(phase-.5)*1.70
    if spec['motion']=='pullback' and count>1:dist*=.88+.28*phase
    crane=maxheight*.85*phase if spec['motion']=='crane' and count>1 else 0
    truck=(phase-.5)*maxheight*.3 if spec['motion']=='truck' else 0
    camera_data.lens={'wide':39,'medium':45,'close':52,'detail':58}[framing]
    camera.location=center+Vector((dist*math.cos(angle)+truck,dist*math.sin(angle),maxheight*.26+crane));point(camera,center);camera_data.dof.focus_distance=(camera.location-center).length
    for light,offset in lights:light.location=center+offset;point(light,center)
    scene.render.filepath=os.path.join(out,'frame_%05d.png'%(i+1));bpy.ops.render.render(write_still=True)
# Diagnostics for our isolated fixture: contact targets and actual rig wrist coordinates.
with open(os.path.join(out,'cast-contact.json'),'w',encoding='utf8') as f:json.dump(records,f)
with open(os.path.join(out,'cast-speech.json'),'w',encoding='utf8') as f:json.dump(voice_records,f)

