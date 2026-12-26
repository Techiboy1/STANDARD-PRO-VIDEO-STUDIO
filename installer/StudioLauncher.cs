using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Drawing;

internal static class Program {
    static string Root = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory);
    static string Key() {
        using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(Root.ToUpperInvariant()))).Replace("-","").Substring(0,32);
    }
    [STAThread] static int Main(string[] args) {
        string name="Local\\StandardProVideoStudio_"+Key();
        bool first;
        using(var instance=new Mutex(true,name,out first))
        using(var signal=new EventWaitHandle(false,EventResetMode.AutoReset,name+"_open")) {
            if(args.Length==1&&args[0]=="--is-running") return first?0:88;
            if(!first) { if(args.Length==1&&args[0]=="--probe")return 91; signal.Set();return 0; }
            Process child=null;
            try {
                string node=Path.Combine(Root,"runtime","node.exe");
                if(!File.Exists(node)||!File.Exists(Path.Combine(Root,"server.ts")))throw new IOException("Studio files are missing. Reinstall Standard Pro Video Studio.");
                string updater=Path.Combine(Root,"installer","studio-updater.mjs");
                if(!File.Exists(updater))throw new IOException("Studio updater is missing. Reinstall the full Studio setup.");
                var updatePsi=new ProcessStartInfo(node,"\""+updater+"\" --apply");
                updatePsi.WorkingDirectory=Root;updatePsi.UseShellExecute=false;updatePsi.CreateNoWindow=true;
                updatePsi.EnvironmentVariables.Remove("NODE_OPTIONS");updatePsi.EnvironmentVariables.Remove("NODE_PATH");
                using(var update=Process.Start(updatePsi)) {
                    if(!update.WaitForExit(120000)){try{update.Kill();}catch{}throw new IOException("Update recovery timed out. Reopen Studio to recover.");}
                    if(update.ExitCode==2 && !(args.Length==1&&args[0]=="--probe"))MessageBox.Show("The update could not be installed. Your previous version is safe.","Standard Pro Video Studio",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                    else if(update.ExitCode!=0)throw new IOException("Studio update recovery failed. Reinstall the full setup without deleting your projects.");
                }
                int port;
                TcpListener listener=new TcpListener(IPAddress.Loopback,0);
                listener.Start(); port=((IPEndPoint)listener.LocalEndpoint).Port; listener.Stop();
                string url="http://127.0.0.1:"+port;
                var psi=new ProcessStartInfo(node,"--import tsx server.ts --production");
                psi.WorkingDirectory=Root;psi.UseShellExecute=false;psi.CreateNoWindow=true;
                psi.RedirectStandardOutput=true;psi.RedirectStandardError=true;
                psi.EnvironmentVariables["PORT"]=port.ToString();
                psi.EnvironmentVariables["NODE_ENV"]="production";
                psi.EnvironmentVariables["STUDIO_UPDATER_ENABLED"]="1";
                psi.EnvironmentVariables["PATH"]=Path.Combine(Root,"runtime")+";"+Path.Combine(Root,"voice-runtime","bin")+";"+Environment.GetEnvironmentVariable("PATH");
                // Do not accept externally provided Node runtime or module options.
                psi.EnvironmentVariables.Remove("NODE_OPTIONS");psi.EnvironmentVariables.Remove("NODE_PATH");
                using(var ready=new ManualResetEvent(false)) {
                    child=new Process();child.StartInfo=psi;
                    child.OutputDataReceived+=(o,e)=>{if(e.Data=="Standard Pro Video Studio running at "+url)ready.Set();};
                    child.ErrorDataReceived+=(o,e)=>{};
                    child.Start();child.BeginOutputReadLine();child.BeginErrorReadLine();
                    DateTime deadline=DateTime.UtcNow.AddSeconds(45);
                    while(!ready.WaitOne(150)&&!child.HasExited&&DateTime.UtcNow<deadline) {}
                    if(!ready.WaitOne(0)||child.HasExited)throw new IOException("Local Studio could not start. Check setup files and Windows security settings.");
                    if(args.Length==1&&args[0]=="--probe") {
                        using(var wc=new WebClient()) { string state=wc.DownloadString(url+"/api/license/status"); if(!state.Contains("\"valid\""))throw new IOException("Invalid Studio status."); }
                        return 0;
                    }
                    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
                    using(var ctx=new StudioTray(url,child,signal)) Application.Run(ctx);
                    return 0;
                }
            } catch(Exception ex) {
                if(args.Length!=1||args[0]!="--probe")MessageBox.Show(ex.Message,"Standard Pro Video Studio",MessageBoxButtons.OK,MessageBoxIcon.Error);
                return 1;
            } finally {
                if(child!=null) {
                    try { if(!child.HasExited)child.Kill();child.WaitForExit(5000); }catch{}
                    child.Dispose();
                }
            }
        }
    }
}
internal sealed class StudioTray:ApplicationContext {
    readonly NotifyIcon tray;
    readonly System.Windows.Forms.Timer timer;
    readonly Process child;
    readonly string url;
    readonly EventWaitHandle signal;
    public StudioTray(string url,Process child,EventWaitHandle signal) {
        this.url=url;this.child=child;this.signal=signal;
        tray=new NotifyIcon();tray.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;
        tray.Text="Standard Pro Video Studio";tray.Visible=true;
        tray.ContextMenuStrip=new ContextMenuStrip();
        tray.ContextMenuStrip.Items.Add("Open Video Studio",null,(o,e)=>Open());
        tray.ContextMenuStrip.Items.Add("Exit Video Studio",null,(o,e)=>{
            if(MessageBox.Show("Exit Studio? Finish or cancel any render first.","Standard Pro Video Studio",MessageBoxButtons.YesNo,MessageBoxIcon.Warning)==DialogResult.Yes)ExitThread();
        });
        tray.DoubleClick+=(o,e)=>Open();
        timer=new System.Windows.Forms.Timer();timer.Interval=500;
        timer.Tick+=(o,e)=>{if(child.HasExited){ExitThread();return;}if(signal.WaitOne(0))Open();};timer.Start();Open();
    }
    void Open(){try{Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}catch{MessageBox.Show("Open this address in your browser: "+url,"Standard Pro Video Studio");}}
    protected override void ExitThreadCore(){timer.Stop();tray.Visible=false;tray.Dispose();timer.Dispose();base.ExitThreadCore();}
}
