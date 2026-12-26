import {z} from 'zod';
const vec=z.tuple([z.number().finite().min(-6).max(6),z.number().finite().min(-6).max(6),z.number().finite().min(0).max(3)]);
const action=z.enum(['idle','walk','wave','react','talk','reach','hug','handshake']);
const emotion=z.enum(['neutral','happy','sad','angry','surprised','curious']);
const id=z.string().regex(/^[A-Za-z][A-Za-z0-9 _-]{0,31}$/);
const key=z.strictObject({at:z.number().finite().min(0).max(4),position:vec.optional(),yaw:z.number().finite().min(-360).max(360).optional(),action:action.optional(),emotion:emotion.optional(),ease:z.enum(['linear','smooth','hold','in','out']).optional()}).refine(v=>v.position||v.yaw!==undefined||v.action||v.emotion,'Use actual transform or acting keys.');
const actor=z.strictObject({id,rig:z.enum(['rain','forest-bird']),position:vec,scale:z.number().finite().min(.25).max(10),yaw:z.number().finite().min(-360).max(360),action,emotion,lookAt:id.optional(),target:id.optional(),hand:z.enum(['left','right']).optional(),targetAnchor:z.enum(['hand','shoulder','body']).optional(),targetHand:z.enum(['left','right']).optional(),costumeColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),keys:z.array(key).max(16).optional()});
export type ProfessionalCastActor=z.infer<typeof actor>;
export function validateProfessionalCast(raw:unknown,seconds:number):ProfessionalCastActor[]{
 const cast=z.array(actor).min(2).max(2).parse(raw);const byId=new Map(cast.map(a=>[a.id,a]));if(byId.size!==cast.length)throw Error('Professional cast character IDs must be distinct.');
 for(const a of cast){
  if(a.costumeColor&&a.rig!=='rain')throw Error('Costume tint is supported on the Rain human outfit only.');
  if(a.rig==='rain'&&a.scale>2)throw Error('Human scale must be 0.25 to 2 for the bounded professional cast.');
  for(const name of [a.target,a.lookAt])if(name!==undefined&&(name===a.id||!byId.has(name)))throw Error('Interaction and gaze must name another actor in the cast.');
  const ordered=a.keys??[];for(let i=0;i<ordered.length;i++)if(ordered[i].at>seconds||(i&&ordered[i].at<=ordered[i-1].at))throw Error('Professional cast key times must be strictly ordered and inside the shot.');
  const actions=[a.action,...ordered.map(k=>k.action).filter(Boolean)];
  for(const act of actions)if(['reach','hug','handshake'].includes(act!)){
   if(a.rig!=='rain'||!a.target)throw Error('Reach, hug and handshake require a human actor and named target.');
   const target=byId.get(a.target)!;
   if((act==='hug'||act==='handshake'||a.targetAnchor==='hand'||a.targetAnchor==='shoulder')&&target.rig!=='rain')throw Error('Human hand/shoulder contact requires a human target. Use body for bird contact.');
   if(act==='handshake'&&target.target!==a.id)throw Error('Handshake requires mutually named targets.');
  }
 }return cast;
}

