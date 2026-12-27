const REPO_API='https://api.github.com/repos/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/latest';
const RELEASE_ROOT='https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/';
const versionPattern=/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function isNewerRelease(current:string,latest:string):boolean{
 const a=current.match(versionPattern),b=latest.match(versionPattern);
 if(!a||!b)throw new Error('Invalid stable release version.');
 for(let i=1;i<=3;i++){if(BigInt(b[i])!==BigInt(a[i]))return BigInt(b[i])>BigInt(a[i]);}
 return false;
}
type Asset={name?:unknown;state?:unknown;size?:unknown};
export function parseStableRelease(currentVersion:string,item:unknown){
 if(!item||typeof item!=='object')throw new Error('Invalid stable release metadata.');
 const release=item as {tag_name?:unknown;draft?:unknown;prerelease?:unknown;body?:unknown;assets?:unknown};
 if(typeof release.tag_name!=='string'||!release.tag_name.startsWith('v')||!versionPattern.test(release.tag_name)||release.draft!==false||release.prerelease!==false)throw new Error('Invalid stable release metadata.');
 const available=isNewerRelease(currentVersion,release.tag_name),latestVersion=release.tag_name.slice(1);
 const assets:Asset[]=Array.isArray(release.assets)?release.assets.filter((a):a is Asset=>!!a&&typeof a==='object'):[];
 function validAsset(name:string,max:number){
  const matching=assets.filter(a=>a.name===name);
  return matching.length===1&&matching[0].state==='uploaded'&&typeof matching[0].size==='number'&&Number.isSafeInteger(matching[0].size)&&matching[0].size>0&&matching[0].size<=max;
 }
 const coreAvailable=available&&validAsset('Studio-Update-Manifest.json',65536)&&validAsset(`Standard-Pro-Video-Studio-v${latestVersion}-Core.json.gz`,16*1024*1024);
 return {currentVersion,latestVersion,available,releaseUrl:RELEASE_ROOT+encodeURIComponent(release.tag_name),notes:typeof release.body==='string'?release.body.slice(0,4000):'',coreAvailable,status:!available?'You are on the latest release.':coreAvailable?'New release available. Download the verified core update when ready.':'A newer release exists, but its signed update files are missing or invalid. No automatic update can be installed.'};
}
const maxBytes=128*1024;
export async function checkGitHubRelease(currentVersion:string){
 const response=await fetch(REPO_API,{headers:{Accept:'application/vnd.github+json','User-Agent':'Standard-Pro-Video-Studio'},redirect:'error',signal:AbortSignal.timeout(8000)});
 if(response.status===404)return {currentVersion,latestVersion:null,available:false,status:'No public stable release has been published yet.'};
 if(!response.ok||!response.body)throw new Error('GitHub is unavailable. Try again later.');
 const reader=response.body.getReader();let bytes=0,text='';const decoder=new TextDecoder();
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>maxBytes)throw new Error('Release metadata is too large.');text+=decoder.decode(value,{stream:true});}}finally{await reader.cancel().catch(()=>{});}
 text+=decoder.decode();
 return parseStableRelease(currentVersion,JSON.parse(text));
}
