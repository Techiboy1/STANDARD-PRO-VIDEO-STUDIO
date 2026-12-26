import {createCanvas,loadImage} from '@napi-rs/canvas';
import {readFileSync,writeFileSync} from 'node:fs';
const src=await loadImage(readFileSync(new URL('../public/studio-mark.svg',import.meta.url)));
const sizes=[16,24,32,48,64,128,256],head=Buffer.alloc(6+16*sizes.length),images=[];
head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
let offset=head.length;
for(const [i,s] of sizes.entries()){
 const c=createCanvas(s,s),ctx=c.getContext('2d');ctx.drawImage(src,0,0,s,s);const rgba=ctx.getImageData(0,0,s,s).data;
 const maskStride=Math.ceil(s/32)*4, dib=Buffer.alloc(40+s*s*4+maskStride*s);
 dib.writeUInt32LE(40,0);dib.writeInt32LE(s,4);dib.writeInt32LE(s*2,8);dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14);dib.writeUInt32LE(s*s*4,20);
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){
  const a=((s-1-y)*s+x)*4,b=40+(y*s+x)*4;dib[b]=rgba[a+2];dib[b+1]=rgba[a+1];dib[b+2]=rgba[a];dib[b+3]=rgba[a+3];
  if(rgba[a+3]===0)dib[40+s*s*4+y*maskStride+(x>>3)]|=0x80>>(x%8);
 }
 const p=6+i*16;head[p]=head[p+1]=s%256;head.writeUInt16LE(1,p+4);head.writeUInt16LE(32,p+6);head.writeUInt32LE(dib.length,p+8);head.writeUInt32LE(offset,p+12);offset+=dib.length;images.push(dib);
}
writeFileSync(new URL('./studio-mark.ico',import.meta.url),Buffer.concat([head,...images]));
