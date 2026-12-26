# SPDX-License-Identifier: GPL-2.0-or-later
# Safe authoring derivative of CC-BY Blender Studio Forest Animals Bird.
import bpy,json,sys
from mathutils import Vector
dest,preview,report=sys.argv[sys.argv.index('--')+1:]
rig=bpy.data.objects.get('RIG-bird')
if not rig or len(rig.pose.bones)<700:raise RuntimeError('Unexpected library bird')
if bpy.data.libraries:raise RuntimeError('External Blender libraries are not permitted')
for image in bpy.data.images:
    if image.source in ('FILE','TILED') and not (image.packed_file or image.packed_files):raise RuntimeError('External image: '+image.name)
seen=set();drivers=0;removed_drivers=[]
for group in ('objects','meshes','shape_keys','materials','node_groups','armatures','scenes','worlds'):
    for x in getattr(bpy.data,group):
        for a in (x,getattr(x,'node_tree',None)):
            if not a or a.as_pointer() in seen:continue
            seen.add(a.as_pointer())
            if a.animation_data:
                for fc in list(a.animation_data.drivers):
                    d=fc.driver
                    if d.type=='SCRIPTED' and not d.is_simple_expression:raise RuntimeError('Non-simple driver')
                    # Blender 3.x asset refers to a missing old subdivision modifier on these three meshes.
                    if fc.data_path=='modifiers["Subdivision"].levels' and a.name in ('GEO-bird_body.feathers','GEO-bird_wings.feathers','GEO-bird_legs.feathers') and 'Subdivision' not in a.modifiers:
                        a.animation_data.drivers.remove(fc);removed_drivers.append(a.name);continue
                    drivers+=1
removed=[x.name for x in bpy.data.texts]
for t in list(bpy.data.texts):bpy.data.texts.remove(t)
scene=bpy.context.scene
for o in bpy.data.objects:
    if o.type=='MESH':
        for mod in o.modifiers:
            if mod.type=='SUBSURF':mod.levels=min(mod.levels,1);mod.render_levels=min(mod.render_levels,2)
for name in ('bird.rig.widgets','bird.rig.helpers','feather_generation','temp'):
    coll=bpy.data.collections.get(name)
    if coll:coll.hide_render=True
if bpy.data.objects.get('META-bird'):bpy.data.objects['META-bird'].hide_render=True
if rig.animation_data:
    rig.animation_data.action=None
    for tr in rig.animation_data.nla_tracks:tr.mute=True
scene.render.filepath='//render.png';bpy.ops.wm.save_as_mainfile(filepath=dest,compress=True)
rig.pose.bones['FK-Head'].rotation_mode='XYZ';rig.pose.bones['FK-Head'].rotation_euler=(.02,.08,.08)
rig.pose.bones['Beak_Lower'].rotation_mode='XYZ';rig.pose.bones['Beak_Lower'].rotation_euler=(.20,0,0)
for o in list(scene.objects):
    if o.type in ('CAMERA','LIGHT'):bpy.data.objects.remove(o,do_unlink=True)
def point(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,xyz,power,colour,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=colour;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=xyz;point(o,(0,0,.1))
area('Key',(-.32,-.4,.5),12,(1,.86,.70),.34);area('Fill',(.4,-.25,.32),7,(.72,.83,1),.28);area('Rim',(0,.3,.45),10,(.9,.8,1),.25)
bpy.ops.mesh.primitive_plane_add(size=10,location=(0,0,-.002));stage=bpy.context.object;mat=bpy.data.materials.new('Neutral stage');mat.diffuse_color=(.18,.28,.22,1);stage.data.materials.append(mat)
scene.world=bpy.data.worlds.new('Offline world');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.2,.28,.34,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.35
camera_data=bpy.data.cameras.new('QA camera');camera=bpy.data.objects.new('QA camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera.location=(.27,-.52,.25);point(camera,(0,-.02,.092));camera_data.lens=62;camera_data.clip_start=.005
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=8;scene.cycles.use_denoising=True;scene.render.threads_mode='FIXED';scene.render.threads=2;scene.render.resolution_x=854;scene.render.resolution_y=480;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=preview
scene.frame_set(1);bpy.context.view_layer.update();bpy.ops.render.render(write_still=True)
with open(report,'w') as f:json.dump({'bones':len(rig.pose.bones),'drivers':drivers,'removed_invalid_drivers':removed_drivers,'removed_texts':removed},f,indent=2)
print('Bird safe asset and actual pose ready')

