import fs from 'node:fs';import path from 'node:path';
export function copyVoiceFixture(root:string,source:string){
 const from=path.join(source,'voice-runtime'),to=path.join(root,'voice-runtime');fs.mkdirSync(to,{recursive:true});
 for(const n of ['en_US-joe-medium.onnx','en_US-joe-medium.onnx.json','en_US-ljspeech-medium.onnx','en_US-ljspeech-medium.onnx.json'])fs.copyFileSync(path.join(from,n),path.join(to,n));
 fs.cpSync(path.join(from,'packages'),path.join(to,'packages'),{recursive:true});
 fs.writeFileSync(path.join(to,'python-path.txt'),path.join(from,'python','python.exe'));
}