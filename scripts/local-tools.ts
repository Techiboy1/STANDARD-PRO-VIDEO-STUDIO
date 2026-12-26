import fs from 'node:fs';
import {ROOT_DIR,resolveSafePath} from './project-loader';
export function localTool(name:'ffmpeg'|'ffprobe'){
 const executable=resolveSafePath(ROOT_DIR,'voice-runtime','bin',name+'.exe');
 return fs.existsSync(executable)&&fs.statSync(executable).isFile()?executable:name;
}