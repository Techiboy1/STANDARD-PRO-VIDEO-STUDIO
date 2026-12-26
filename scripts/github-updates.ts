const REPO_API='https://api.github.com/repos/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/latest';
const RELEASE_ROOT='https://github.com/Techiboy1/STANDARD-PRO-VIDEO-STUDIO/releases/tag/';
const versionPattern=/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function isNewerRelease(current:string,latest:string):boolean{
 const a=current.match(versionPattern),b=latest.match(versionPattern);
 if(!a||!b)throw new Error('Invalid stable release version.');
 for(let i=1;i<=3;i++){if(BigInt(b[i])!==BigInt(a[i]))return BigInt(b[i])>BigInt(a[i]);}
 return false;
}
const maxBytes=128*1024;
export async function checkGitHubRelease(currentVersion:string){
 const response=await fetch(REPO_API,{headers:{Accept:'application/vnd.github+json','User-Agent':'Standard-Pro-Video-Studio'},redirect:'error',signal:AbortSignal.timeout(8000)});
 if(response.status===404)return {currentVersion,latestVersion:null,available:false,status:'No public stable release has been published yet.'};
 if(!response.ok||!response.body)throw new Error('GitHub is unavailable. Try again later.');
 const reader=response.body.getReader();let bytes=0,text='';const decoder=new TextDecoder();
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>maxBytes)throw new Error('Release metadata is too large.');text+=decoder.decode(value,{stream:true});}}finally{await reader.cancel().catch(()=>{});}
 text+=decoder.decode();
 const item=JSON.parse(text);
 if(typeof item.tag_name!=='string'||!versionPattern.test(item.tag_name)||item.draft||item.prerelease)throw new Error('Invalid stable release metadata.');
 const available=isNewerRelease(currentVersion,item.tag_name);
 return {currentVersion,latestVersion:item.tag_name.replace(/^v/,''),available,releaseUrl:RELEASE_ROOT+encodeURIComponent(item.tag_name),notes:typeof item.body==='string'?item.body.slice(0,4000):'',coreAvailable:available&&Array.isArray(item.assets)&&item.assets.some((a:{name?:string})=>a.name==='Studio-Update-Manifest.json')&&item.assets.some((a:{name?:string})=>a.name===`Standard-Pro-Video-Studio-v${item.tag_name.replace(/^v/,'')}-Core.json.gz`),status:available?'New release available. Check for a verified downloadable update.':'You are on the latest release.'};
}
