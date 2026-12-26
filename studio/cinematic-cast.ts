import {z} from 'zod';
const pos=z.tuple([z.number().finite().min(-8).max(8),z.number().finite().min(-8).max(8),z.number().finite().min(0).max(5)]);
const action=z.enum(['idle','react','wave','walk','run','hop','hug','talk']);
const emotion=z.enum(['neutral','happy','sad','angry','surprised','curious']);
const ease=z.enum(['linear','smooth','hold','in','out']).optional();
const key=z.strictObject({at:z.number().finite().min(0).max(4),position:pos.optional(),yaw:z.number().finite().min(-360).max(360).optional(),ease}).refine(k=>k.position||k.yaw!==undefined,'Cast key needs position or yaw.');
const actor=z.strictObject({id:z.string().regex(/^[A-Za-z][A-Za-z0-9 _-]{0,31}$/),species:z.enum(['crow','parrot','pigeon','chick']),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),position:pos,scale:z.number().finite().min(.4).max(1.5),yaw:z.number().finite().min(-360).max(360),action,emotion,keys:z.array(key).max(16).optional()});
export type CinematicCastActor=z.infer<typeof actor>;
export function validateCinematicCast(raw:unknown,seconds:number):CinematicCastActor[]{const cast=z.array(actor).min(1).max(4).parse(raw);const names=new Set<string>();for(const a of cast){if(names.has(a.id))throw Error('Cast character IDs must be unique.');names.add(a.id);for(let i=0;i<(a.keys??[]).length;i++){const k=a.keys![i];if(k.at>seconds||i>0&&k.at<=a.keys![i-1].at)throw Error('Cast keyframes must be ordered and within the shot.');}}return cast;}

