import {z} from 'zod';
const vec=z.tuple([z.number().finite().min(-50).max(50),z.number().finite().min(-50).max(50),z.number().finite().min(-50).max(50)]);
const scale=z.tuple([z.number().finite().min(.025).max(12),z.number().finite().min(.025).max(12),z.number().finite().min(.025).max(12)]);
const rot=z.tuple([z.number().finite().min(-1440).max(1440),z.number().finite().min(-1440).max(1440),z.number().finite().min(-1440).max(1440)]);
const hex=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const ease=z.enum(['linear','smooth','hold','in','out']).optional();
const key=z.strictObject({at:z.number().finite().min(0).max(4),position:vec.optional(),scale:scale.optional(),rotation:rot.optional(),ease}).refine(k=>k.position||k.scale||k.rotation,'Object keyframe needs a transform.');
const face=z.array(z.number().int().min(0).max(4095)).min(3).max(8).refine(f=>new Set(f).size===f.length,'Degenerate mesh face.');
const morph=z.strictObject({name:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),vertices:z.array(vec).min(3).max(4096),keys:z.array(z.strictObject({at:z.number().finite().min(0).max(4),value:z.number().finite().min(0).max(1),ease})).min(1).max(24)});
const mesh=z.strictObject({vertices:z.array(vec).min(3).max(4096),faces:z.array(face).min(1).max(8192),smooth:z.boolean().optional(),morphs:z.array(morph).max(8).optional()}).refine(m=>m.faces.every(f=>f.every(i=>i<m.vertices.length))&&(m.morphs??[]).every(k=>k.vertices.length===m.vertices.length),'Mesh indices and morph vertex counts must match the base mesh.');
const obj=z.strictObject({id:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),kind:z.enum(['box','sphere','cylinder','cone','torus','plane','text','group','mesh']),parent:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/).optional(),mesh:mesh.optional(),position:vec,scale,rotation:rot.optional(),color:hex,metallic:z.number().finite().min(0).max(1).optional(),roughness:z.number().finite().min(.05).max(1).optional(),emission:z.number().finite().min(0).max(3).optional(),bevel:z.number().finite().min(0).max(.3).optional(),texture:z.enum(['smooth','stone','fabric','wood','brushed-metal','feather']).optional(),textureScale:z.number().finite().min(1).max(100).optional(),text:z.string().min(1).max(80).optional(),keys:z.array(key).max(24).optional()}).refine(o=>o.kind==='text'?!!o.text:o.text===undefined,'Text value is only supported for a text object.').refine(o=>o.kind==='mesh'?!!o.mesh:o.mesh===undefined,'Mesh geometry is only supported for a mesh object.');
const cameraKey=z.strictObject({at:z.number().finite().min(0).max(4),position:vec,target:vec,lens:z.number().finite().min(18).max(100),focusDistance:z.number().finite().min(.2).max(80).optional(),fStop:z.number().finite().min(1.4).max(22).optional(),ease}).refine(c=>Math.hypot(...c.position.map((v,i)=>v-c.target[i]))>.15,'Camera target must differ from its position.');
const light=z.strictObject({position:vec,target:vec,power:z.number().finite().min(0).max(2500),color:hex,size:z.number().finite().min(.2).max(8)}).refine(l=>Math.hypot(...l.position.map((v,i)=>v-l.target[i]))>.15,'Light target must differ from its position.');
const binding=z.strictObject({objectId:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),morph:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),pose:z.enum(['any','open','round','wide','narrow'])});
const expression=z.strictObject({objectId:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),morph:z.string().regex(/^[a-zA-Z0-9_-]{1,32}$/),channel:z.enum(['blink','gazeLeft','gazeRight','gazeUp','gazeDown','browRaise','browFrown','smile','squint','headTiltLeft','headTiltRight','breath']),weight:z.number().finite().min(0).max(1).optional(),seed:z.number().int().min(0).max(10000).optional()});
const schema=z.strictObject({expressionRig:z.array(expression).max(24).optional(),speechRig:z.array(binding).min(1).max(8).optional(),objects:z.array(obj).min(1).max(96),camera:z.array(cameraKey).min(1).max(24),lights:z.array(light).min(1).max(4).optional(),ground:z.boolean().optional()});
export type BlenderSceneSpec=z.infer<typeof schema>;
export function validateBlenderScene(input:unknown,seconds:number):BlenderSceneSpec{
 const s=schema.parse(input);
 if(new Set(s.objects.map(o=>o.id)).size!==s.objects.length)throw Error('Custom Blender object IDs must be unique.');
 const check=(keys:readonly {at:number}[])=>{for(let i=0;i<keys.length;i++)if(keys[i].at>seconds||(i&&keys[i].at<=keys[i-1].at))throw Error('Keyframe times must be strictly ordered and within the shot.');};
 check(s.camera);if(s.camera[0].at!==0)throw Error('First camera key must be at zero.');
 const byId=new Map(s.objects.map(o=>[o.id,o]));
 let vertexBudget=0,faceBudget=0;
 for(const o of s.objects){
  check(o.keys??[]);
  let cursor=o,depth=0;const chain=new Set([o.id]);
  while(cursor.parent){const parent=byId.get(cursor.parent);if(!parent||chain.has(parent.id)||++depth>8)throw Error('Invalid object hierarchy: missing parent, cycle or excessive depth.');chain.add(parent.id);cursor=parent;}
  if(o.mesh){vertexBudget+=o.mesh.vertices.length*(1+(o.mesh.morphs?.length??0));faceBudget+=o.mesh.faces.length;const morphs=o.mesh.morphs??[];if(new Set(morphs.map(m=>m.name)).size!==morphs.length)throw Error('Duplicate mesh morph names.');for(const m of morphs)check(m.keys);}
 }
 if(s.speechRig||s.expressionRig){const seen=new Set<string>();for(const binding of [...(s.speechRig??[]),...(s.expressionRig??[])]){const id=binding.objectId+'|'+binding.morph;if(seen.has(id)||!byId.get(binding.objectId)?.mesh?.morphs?.some(m=>m.name===binding.morph))throw Error('Speech and expression rigs must refer to existing, unique mesh morphs.');seen.add(id);}}
 if(vertexBudget>32_000||faceBudget>32_000)throw Error('Custom geometry exceeds the bounded 8 GB scene budget.');
 return s;
}
export const GENERIC_SCENE_EXAMPLE:BlenderSceneSpec={
 objects:[
  {id:'platform',kind:'cylinder',position:[0,0,.18],scale:[1.55,1.55,.17],color:'#172b41',metallic:.6,roughness:.26},
  {id:'bottle',kind:'cylinder',position:[0,0,1.12],scale:[.48,.48,.82],color:'#14b8a6',metallic:.45,roughness:.27,keys:[{at:0,rotation:[0,0,-15]},{at:1,rotation:[0,0,25]}]},
  {id:'cap',kind:'cylinder',position:[0,0,2.02],scale:[.30,.30,.13],color:'#dbb66a',metallic:.85,roughness:.2},
  {id:'label',kind:'text',text:'STANDARD PRO',position:[-.55,-.49,1.12],scale:[.19,.19,.19],rotation:[90,0,0],color:'#ffffff',emission:.15},
  {id:'accent',kind:'torus',position:[0,0,.42],scale:[.95,.95,.12],color:'#42e0d0',metallic:.4,roughness:.28,emission:.4}
 ],
 camera:[{at:0,position:[3,-6,3.1],target:[0,0,1.2],lens:50},{at:1,position:[2,-5.3,2.8],target:[0,0,1.2],lens:55,ease:'smooth'}],
 lights:[{position:[-3,-4,6],target:[0,0,1],power:850,color:'#fff1dd',size:3},{position:[4,1,4],target:[0,0,1],power:1000,color:'#a1dfff',size:2.5}],
 ground:true
};





