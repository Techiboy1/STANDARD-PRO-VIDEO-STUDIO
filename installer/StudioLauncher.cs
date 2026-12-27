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
using System.Runtime.InteropServices;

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
                    #if STUDIO_SHELL_TEST
                    if(args.Length==1&&args[0]=="--probe-app-window") {
                        using(var window=new StudioWindow(Root,url)) {
                            window.Open();
                            DateTime limit=DateTime.UtcNow.AddSeconds(30);
                            while(DateTime.UtcNow<limit) {
                                if(window.WindowTitle.Contains("Standard Pro Video Studio")) {
                                    File.WriteAllText(Path.Combine(Root,"shell-probe.txt"),"PASS\r\n"+window.WindowTitle+"\r\n"+window.LaunchCommand);
                                    return 0;
                                }
                                Thread.Sleep(300);
                            }
                            throw new IOException("Dedicated Studio app window did not appear in 30 seconds: "+window.WindowTitle);
                        }
                    }
#endif
                    using(var ctx=new StudioTray(Root,url,child,signal)) Application.Run(ctx);
                    return 0;
                }
            } catch(Exception ex) {
                                if(args.Length==1&&args[0]=="--probe") return 1;
#if STUDIO_SHELL_TEST
                if(args.Length==1&&args[0]=="--probe-app-window") {
                    File.WriteAllText(Path.Combine(Root,"shell-probe.txt"),"FAIL\r\n"+ex.Message);
                    return 1;
                }
#endif
                MessageBox.Show(ex.Message,"Standard Pro Video Studio",MessageBoxButtons.OK,MessageBoxIcon.Error);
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
    readonly StudioWindow window;
    readonly EventWaitHandle signal;
    public StudioTray(string root,string url,Process child,EventWaitHandle signal) {
        this.window=new StudioWindow(root,url);this.child=child;this.signal=signal;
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
    void Open(){try{window.Open();}catch(Exception ex){MessageBox.Show(ex.Message,"Standard Pro Video Studio",MessageBoxButtons.OK,MessageBoxIcon.Warning);}}
    protected override void ExitThreadCore(){timer.Stop();window.Dispose();tray.Visible=false;tray.Dispose();timer.Dispose();base.ExitThreadCore();}
}

// Browser-backed desktop shell. The web engine is the locally installed Windows
// browser, but Studio uses a private profile and app mode, not a normal browser
// tab or the default user's profile. Never search PATH or start a URL in the shell.
internal sealed class StudioWindow:IDisposable {
    readonly string root,url;
    Process browser;
    DateTime lastOpen=DateTime.MinValue;
    string launchCommand="";
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hWnd,int nCmdShow);
    public StudioWindow(string root,string url) {
        this.root=root;
        Uri uri;
        if(!Uri.TryCreate(url,UriKind.Absolute,out uri)||uri.Scheme!="http"||uri.Host!="127.0.0.1"||uri.Port<1)
            throw new ArgumentException("Studio requires a local loopback address.");
        this.url=url;
    }
    static string InstalledBrowser(string folder,string relative) {
        if(String.IsNullOrEmpty(folder))return null;
        string file=Path.Combine(folder,relative);
        return File.Exists(file)?file:null;
    }
    string Locate(string relative) {
        string first=InstalledBrowser(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),relative);
        if(first!=null)return first;
        first=InstalledBrowser(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),relative);
        if(first!=null)return first;
        return InstalledBrowser(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),relative);
    }
    // The private profile lives outside the bundled application files and is not
    // overwritten by the signed core updater. Separate Edge/Chrome profiles
    // ensure the two products do not reuse one another's profile databases.
    public void Open() {
        if(browser!=null) {
            try {
                if(!browser.HasExited) {
                    browser.Refresh();
                    IntPtr handle=browser.MainWindowHandle;
                    if(handle!=IntPtr.Zero) {
                        if(IsIconic(handle))ShowWindowAsync(handle,9);
                        SetForegroundWindow(handle);
                        return;
                    }
                    if(DateTime.UtcNow-lastOpen<TimeSpan.FromSeconds(8))return;
                }
            }catch(InvalidOperationException){}
            browser.Dispose();browser=null;
        }
        Exception failure=null;
        string[] engines={"edge","chrome"};
        string[] relative={@"Microsoft\Edge\Application\msedge.exe",@"Google\Chrome\Application\chrome.exe"};
        for(int i=0;i<engines.Length;i++) {
            string binary=Locate(relative[i]);
            if(binary==null)continue;
            string profile=Path.Combine(root,"desktop-browser-profile",engines[i]);
            Directory.CreateDirectory(profile);
            string arguments="--app=\""+url+"\" --user-data-dir=\""+profile+"\" --no-first-run --no-default-browser-check --disable-background-mode --disable-background-networking --disable-sync --disable-extensions";
            try {
                var psi=new ProcessStartInfo(binary,arguments);
                psi.UseShellExecute=false;psi.WorkingDirectory=Path.GetDirectoryName(binary);
                browser=Process.Start(psi);
                if(browser==null)throw new IOException("The browser engine did not start.");
                lastOpen=DateTime.UtcNow;
                launchCommand=binary+" "+arguments;
                return;
            }catch(Exception ex) { failure=ex; }
        }
        if(failure!=null)throw new IOException("Studio's dedicated window could not start. Check the installed Microsoft Edge or Google Chrome browser engine.",failure);
        throw new IOException("Studio requires Microsoft Edge (included with most Windows installations) or Google Chrome to open its dedicated window. No online service is needed.");
    }
    internal string WindowTitle {
        get {
            try { if(browser!=null&&!browser.HasExited){browser.Refresh();return browser.MainWindowTitle??"";} }
            catch(InvalidOperationException){}
            return "";
        }
    }
    internal string LaunchCommand { get {return launchCommand;} }
    public void Dispose() {
        if(browser==null)return;
        // Only request closing the app window from the process we launched.
        // No global browser-process termination or user profile access.
        try {
            if(!browser.HasExited) {
                browser.Refresh();
                if(browser.MainWindowHandle!=IntPtr.Zero&&WindowTitle.Contains("Standard Pro Video Studio"))
                    browser.CloseMainWindow();
            }
        }catch{}
        browser.Dispose();browser=null;
    }
}