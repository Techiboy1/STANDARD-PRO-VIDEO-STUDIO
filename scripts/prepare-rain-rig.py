# SPDX-License-Identifier: GPL-2.0-or-later
# Authoring-time sanitization of the official CC-BY Rain rig.
# Run Blender with --disable-autoexec; no supplied text or add-on is executed.
import bpy, json, sys, os, math
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
dest,preview,report=args
rig=bpy.data.objects.get('RIG-rain')
if not rig or len(rig.pose.bones)<2000:raise RuntimeError('Unexpected Rain rig')
if bpy.data.libraries:raise RuntimeError('External Blend libraries are not permitted')
for image in bpy.data.images:
    if image.source in ('FILE','TILED') and not (image.packed_file or image.packed_files):raise RuntimeError('External image: '+image.name)
seen=set();drivers=0
for group in ('objects','meshes','shape_keys','materials','node_groups','armatures','scenes','worlds'):
    for x in getattr(bpy.data,group):
        for a in (x,getattr(x,'node_tree',None)):
            if not a or a.as_pointer() in seen:continue
            seen.add(a.as_pointer())
            if a.animation_data:
                for fc in a.animation_data.drivers:
                    d=fc.driver
                    if d.type=='SCRIPTED' and not d.is_simple_expression:raise RuntimeError('Non-simple rig expression: '+a.name+':'+fc.data_path)
                    drivers+=1
removed=[x.name for x in bpy.data.texts]
for text in list(bpy.data.texts):bpy.data.texts.remove(text)
# Leave packed textures and armature controls intact, cap subdivision in preparation.
scene=bpy.context.scene
for o in bpy.data.objects:
    if o.type=='MESH':
        for mod in o.modifiers:
            if mod.type=='SUBSURF':mod.levels=min(mod.levels,1);mod.render_levels=min(mod.render_levels,2)
for name in ('rain-rig-widgets','rain-rig-helpers'):
    coll=bpy.data.collections.get(name)
    if coll:coll.hide_render=True
scene.render.filepath='//render.png'
bpy.ops.wm.save_as_mainfile(filepath=dest,compress=True)
print('SAFE DERIVATIVE',drivers,'drivers',len(removed),'text blocks removed')
# Original code-authored pose using the actual rig's IK controls, no add-on.
def move(name,p):
    b=rig.pose.bones[name];m=b.matrix.copy();m.translation=Vector(p);b.matrix=m
def rotate(name,xyz):
    b=rig.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=xyz
rig.pose.bones['Properties_IKFK']['ik_arm_left']=1.0
rig.pose.bones['Properties_IKFK']['ik_arm_right']=1.0
bpy.context.view_layer.update()
move('IK-Hand.L',(.24,-.12,.88))
move('IK-Hand.R',(-.37,-.12,1.43))
rotate('FK-Head',(0,.05,-.10));rotate('MSTR-Jaw',(.17,0,0))
rig.pose.bones['ACT-Lips_Corner.L'].location.z=.006
rig.pose.bones['ACT-Lips_Corner.R'].location.z=.006
bpy.context.view_layer.update()
for o in list(scene.objects):
    if o.type in ('CAMERA','LIGHT'):bpy.data.objects.remove(o,do_unlink=True)
def point(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,xyz,power,colour,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=colour;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=xyz;point(o,(0,0,1))
area('Key',(-3,-4,4),850,(1,.86,.73),3.5);area('Fill',(3,-2,2.5),400,(.72,.83,1),3);area('Rim',(1,3,3),650,(.9,.82,1),3)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.02));stage=bpy.context.object;mat=bpy.data.materials.new('Studio neutral ground');mat.diffuse_color=(.17,.22,.27,1);stage.data.materials.append(mat)
scene.world=bpy.data.worlds.new('Offline studio world');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.20,.25,.34,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.4
camera_data=bpy.data.cameras.new('QA camera');camera=bpy.data.objects.new('QA camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera.location=(1.55,-4.2,2.05);point(camera,(0,0,.93));camera_data.lens=48
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=8;scene.cycles.use_denoising=True;scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.resolution_x=854;scene.render.resolution_y=480;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.filepath=preview
scene.frame_set(1);bpy.ops.render.render(write_still=True)
with open(report,'w') as f:json.dump({'rig':rig.name,'bones':len(rig.pose.bones),'drivers':drivers,'text_blocks_removed':removed,'packed_images':len(bpy.data.images),'hand_l':list(rig.pose.bones['IK-Hand.L'].head),'hand_r':list(rig.pose.bones['IK-Hand.R'].head)},f,indent=2)
print('POSE RENDER READY')

