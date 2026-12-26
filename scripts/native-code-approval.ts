import {spawn} from 'node:child_process';
import path from 'node:path';
let pending=false;
/** Native visible default-No confirmation; no web-script approval substitute. */
export async function confirmReviewedCode(slug:string,digest:string):Promise<boolean>{
 if(process.platform!=='win32'||pending||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug)||!/^[a-f0-9]{64}$/.test(digest))return false;
 pending=true;
 try{
  const ps=path.join(process.env.SystemRoot??'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  const command=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$form=New-Object System.Windows.Forms.Form
$form.Text='Standard Pro Video Studio | Review video code'
$form.StartPosition='CenterScreen'
$form.Size=New-Object System.Drawing.Size(600,350)
$form.FormBorderStyle='FixedDialog'
$form.MaximizeBox=$false
$form.MinimizeBox=$false
$form.TopMost=$true
$form.ShowInTaskbar=$true
$form.Font=New-Object System.Drawing.Font('Segoe UI',10)
$label=New-Object System.Windows.Forms.Label
$label.Location=New-Object System.Drawing.Point(20,18)
$label.Size=New-Object System.Drawing.Size(548,108)
$label.Text="Review before running video code."+[Environment]::NewLine+[Environment]::NewLine+"Unknown code can access your computer using your Windows account. Only choose Trust and open if you recognize and have reviewed the exact code."
$form.Controls.Add($label)
$project=New-Object System.Windows.Forms.Label
$project.Location=New-Object System.Drawing.Point(20,132)
$project.Size=New-Object System.Drawing.Size(548,32)
$project.Text="Project: "+$env:SPVS_REVIEW_SLUG
$form.Controls.Add($project)
$hash=New-Object System.Windows.Forms.TextBox
$hash.Location=New-Object System.Drawing.Point(20,175)
$hash.Size=New-Object System.Drawing.Size(548,48)
$hash.Multiline=$true
$hash.ReadOnly=$true
$hash.Text="Exact code fingerprint: "+$env:SPVS_REVIEW_DIGEST
$form.Controls.Add($hash)
$cancel=New-Object System.Windows.Forms.Button
$cancel.Text='Cancel'
$cancel.Location=New-Object System.Drawing.Point(306,254)
$cancel.Size=New-Object System.Drawing.Size(120,38)
$cancel.DialogResult=[System.Windows.Forms.DialogResult]::Cancel
$form.Controls.Add($cancel)
$approve=New-Object System.Windows.Forms.Button
$approve.Text='Trust and open'
$approve.Location=New-Object System.Drawing.Point(432,254)
$approve.Size=New-Object System.Drawing.Size(136,38)
$approve.DialogResult=[System.Windows.Forms.DialogResult]::Yes
$form.Controls.Add($approve)
$form.CancelButton=$cancel
$form.AcceptButton=$cancel
$form.Add_Shown({$form.Activate();$form.BringToFront();$cancel.Focus()})
try{
 $answer=$form.ShowDialog()
 if($answer -eq [System.Windows.Forms.DialogResult]::Yes){[Console]::WriteLine('SPVS_APPROVED');exit 0}
 exit 1
}finally{$form.Dispose()}
`;
  return await new Promise<boolean>(resolve=>{
   const child=spawn(ps,['-NoProfile','-STA','-WindowStyle','Normal','-EncodedCommand',Buffer.from(command,'utf16le').toString('base64')],{windowsHide:false,timeout:120000,env:{...process.env,SPVS_REVIEW_SLUG:slug,SPVS_REVIEW_DIGEST:digest},stdio:['ignore','pipe','ignore']});
   let out='';child.stdout.on('data',b=>{out=(out+b.toString()).slice(-200)});
   child.once('error',()=>resolve(false));child.once('close',code=>resolve(code===0&&out.trim()==='SPVS_APPROVED'));
  });
 }finally{pending=false;}
}
