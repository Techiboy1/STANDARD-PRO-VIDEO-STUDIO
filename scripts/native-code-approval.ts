import { spawn } from 'node:child_process';
import path from 'node:path';

let pending=false;
/** Native, default-No confirmation, outside the browser's JavaScript context. */
export async function confirmReviewedCode(slug:string,digest:string):Promise<boolean>{
  if(process.platform!=='win32'||pending||!/^([a-z0-9][a-z0-9-]{0,63})$/.test(slug)||!(/^[a-f0-9]{64}$/.test(digest)))return false;
  pending=true;
  try{
    const ps=path.join(process.env.SystemRoot??'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
    const command=`
Add-Type -AssemblyName System.Windows.Forms
$owner=New-Object System.Windows.Forms.Form
$owner.TopMost=$true
$owner.ShowInTaskbar=$false
$owner.Size=New-Object System.Drawing.Size(1,1)
$owner.Opacity=0
$owner.Show()
try {
  $message="Only approve if you reviewed all three source files in Studio. This executable JavaScript may access files and the network using your Windows account."+[Environment]::NewLine+[Environment]::NewLine+"Project: "+$env:SPVS_REVIEW_SLUG+[Environment]::NewLine+"SHA-256: "+$env:SPVS_REVIEW_DIGEST+[Environment]::NewLine+[Environment]::NewLine+"Trust this exact compiled code and open the editor?"
  $answer=[System.Windows.Forms.MessageBox]::Show($owner,$message,'Standard Pro Video Studio - Code approval',[System.Windows.Forms.MessageBoxButtons]::YesNo,[System.Windows.Forms.MessageBoxIcon]::Warning,[System.Windows.Forms.MessageBoxDefaultButton]::Button2)
  if($answer -eq [System.Windows.Forms.DialogResult]::Yes){[Console]::WriteLine('SPVS_APPROVED'); exit 0}
  exit 1
} finally {$owner.Dispose()}
`;
    return await new Promise<boolean>(resolve=>{
      const child=spawn(ps,['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,timeout:120000,env:{...process.env,SPVS_REVIEW_SLUG:slug,SPVS_REVIEW_DIGEST:digest},stdio:['ignore','pipe','ignore']});
      let out='';child.stdout.on('data',b=>{out=(out+b.toString()).slice(-200);});
      child.on('error',()=>resolve(false));child.on('close',code=>resolve(code===0&&out.trim()==='SPVS_APPROVED'));
    });
  }finally{pending=false;}
}
