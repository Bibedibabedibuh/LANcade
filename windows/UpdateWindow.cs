using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

sealed class UpdateWindow : Form {
    readonly Process parent;
    readonly string exe, directory, flags;
    readonly bool diagnostic, interactive;
    readonly Version installed;
    readonly GitHub github;
    readonly Label title = new Label(), detail = new Label();
    readonly ProgressBar progress = new ProgressBar();
    readonly Button retry = new Button(), access = new Button(), offline = new Button();
    bool installing;
    readonly CancellationTokenSource closing = new CancellationTokenSource();
    int result=1;

    [STAThread]
    static int Main(string[] args) {
#if BRIDGE
        if (args.Length < 2 || args[0] != "--update-parent") {
            try {
                string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LANcade","Updates");
                Directory.CreateDirectory(dir);
                string helper=Path.Combine(dir,"Upgrade-"+Guid.NewGuid().ToString("N")+".exe");
                File.Copy(Application.ExecutablePath,helper);
                string flags=String.Join(" ",new[]{"--test","--desktop","--no-browser"}.Where(args.Contains));
                using (var child=Process.Start(new ProcessStartInfo(helper,"--update-parent "+Process.GetCurrentProcess().Id+" "+flags) {
                    UseShellExecute=false, RedirectStandardOutput=true
                })) {
                    string line;
                    while ((line=child.StandardOutput.ReadLine())!=null) if(line=="INSTALL") return 0;
                    child.WaitForExit();
                    return child.ExitCode;
                }
            } catch (Exception) {
                MessageBox.Show("Bitte lade das Windows-Vollpaket von GitHub herunter.","LANcade");
                return 1;
            }
        }
        args=args.Skip(1).ToArray();
#endif
        int pid;
        if (args.Length==0 || !Int32.TryParse(args[0],out pid)) return 1;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            using (var app=Process.GetProcessById(pid))
            using (var mutex=new Mutex(false,@"Local\LANcade-Desktop-Update")) {
                // A just-restarted copy may arrive before the previous helper exits.
                try { if (!mutex.WaitOne(2500)) return 1; } catch (AbandonedMutexException) {}
                try {
                    var directory=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LANcade","Updates");
                    Directory.CreateDirectory(directory);
                    using (var form=new UpdateWindow(app,args,directory,new GitHub(directory))) {
                        Application.Run(form);
                        return form.result;
                    }
                } finally { mutex.ReleaseMutex(); }
            }
        } catch (Exception) {
            if (!args.Contains("--check-update") && !args.Contains("--test"))
                MessageBox.Show("LANcade konnte die Update-Prüfung nicht starten. Bitte prüfe die Installation und die Schreibrechte im Benutzerprofil.","LANcade");
            return 1;
        }
    }

    internal UpdateWindow(Process app, string[] args, string directory, GitHub github) {
        parent=app;
        exe=app.MainModule.FileName;
        installed=Updates.Installed(exe);
        this.directory=directory;
        this.github=github;
        flags=String.Join(" ",new[]{"--test","--desktop","--no-browser"}.Where(args.Contains));
        diagnostic=args.Contains("--check-update");
        interactive=!diagnostic && !args.Contains("--no-browser") && (!args.Contains("--test") || args.Contains("--desktop"));
        Text="LANcade · Updates";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(15,19,37);
        ForeColor=Color.White;
        Font=new Font("Segoe UI",10);
        AutoScaleMode=AutoScaleMode.Dpi;
        FormBorderStyle=FormBorderStyle.FixedDialog;
        MaximizeBox=false;
        StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(520,265);
        var mint=Color.FromArgb(120,255,209);
        var brand=new Label {Text="LANCADE    /    VERSION "+installed, ForeColor=mint, Font=new Font(Font,FontStyle.Bold)};
        brand.SetBounds(24,18,470,24);
        title.Font=new Font("Segoe UI",16,FontStyle.Bold);
        title.SetBounds(22,51,485,42);
        detail.SetBounds(24,99,470,86);
        detail.ForeColor=Color.FromArgb(202,211,235);
        progress.SetBounds(24,192,472,10);
        retry.SetBounds(338,205,158,38);
        retry.Text="Erneut prüfen";
        retry.FlatStyle=FlatStyle.Flat;
        retry.BackColor=mint;
        retry.ForeColor=BackColor;
        retry.Click+=(s,e)=>Check();
        access.SetBounds(24,205,155,38);
        access.Text="GitHub-Zugang …";
        access.FlatStyle=FlatStyle.Flat;
        access.Click+=(s,e)=>Credentials();
        offline.SetBounds(188,205,140,38);
        offline.Text="Offline spielen";
        offline.FlatStyle=FlatStyle.Flat;
        offline.Click+=(s,e)=>CheckOffline();
        Controls.AddRange(new Control[]{brand,title,detail,progress,retry,access,offline});
        Opacity=0;
        ShowInTaskbar=false;
        Shown+=(s,e)=>Check();
        FormClosing+=(s,e)=>{
            if (installing && e.CloseReason==CloseReason.UserClosing) e.Cancel=true;
            else closing.Cancel();
        };
    }
    internal int Result { get { return result; } }

    void Reveal() {
        if (!interactive || IsDisposed || Opacity==1) return;
        ShowInTaskbar=true;
        Opacity=1;
    }
    void Finish(string message, int code) {
        result=code;
        Console.WriteLine(message);
        Console.Out.Flush();
        Close();
    }
    void CheckOffline() {
        try {
            if (installed>=Updates.Minimum(directory,null)) { Finish("OFFLINE",0); return; }
        } catch { }
        Check();
    }
    void Error(string message, bool credentials, bool offerOffline=false) {
        if (!interactive) { Finish("BLOCKED "+message,1); return; }
        title.Text=offerOffline ? "GitHub-Zugang prüfen" : "Start gesperrt";
        detail.Text=message;
        progress.Visible=false;
        retry.Visible=!parent.HasExited;
        access.Visible=credentials && retry.Visible;
        offline.Visible=offerOffline && retry.Visible;
        Reveal();
    }
    void Credentials() {
        using (var form=new Form { Text="GitHub-Zugang für LANcade", BackColor=BackColor, ForeColor=ForeColor,
            Font=Font, ClientSize=new Size(510,242), StartPosition=FormStartPosition.CenterParent,
            FormBorderStyle=FormBorderStyle.FixedDialog, MaximizeBox=false, MinimizeBox=false }) {
            var hint=new Label {Text="Öffentliche Updates benötigen kein GitHub-Konto. Für private Releases kannst du ein GitHub-Token mit Leserecht für Contents hinterlegen. Windows verschlüsselt es für dein Benutzerkonto. Leer speichern entfernt das Token."};
            hint.SetBounds(20,18,470,108);
            var input=new TextBox {UseSystemPasswordChar=true,MaxLength=512};
            input.SetBounds(20,134,470,32);
            var save=new Button {Text="Speichern und prüfen",DialogResult=DialogResult.OK,FlatStyle=FlatStyle.Flat};
            save.SetBounds(280,184,210,38);
            form.Controls.AddRange(new Control[]{hint,input,save});
            if (form.ShowDialog(this)!=DialogResult.OK) return;
            try { github.SetToken(input.Text); }
            catch { Error("Der GitHub-Zugang konnte nicht gespeichert werden.",true); return; }
        }
        Check();
    }

    async void Check() {
        retry.Visible=access.Visible=offline.Visible=false;
        progress.Visible=true;
        progress.Style=ProgressBarStyle.Marquee;
        title.Text="Suche nach Updates …";
        detail.Text="LANcade prüft das neueste Release auf GitHub.";
        try {
            var check=Task.Run(()=>github.Latest());
            if (await Task.WhenAny(check,Task.Delay(900))!=check) Reveal();
            var release=await check;
            if (IsDisposed) return;
            Version latest=release.Number();
            Version required=Updates.Minimum(directory,latest);
#if BRIDGE
            if (latest < installed || latest < new Version(1,30,0)) throw new InvalidDataException("Das Vollpaket ist noch nicht verfügbar.");
#else
            if (installed>=required) {
                Finish(diagnostic ? "CURRENT "+installed+" GITHUB "+latest : "READY",0);
                return;
            }
#endif
            if (diagnostic) { Finish("REQUIRED "+required,2); return; }
            if (latest<required) throw new InvalidDataException("Die benötigte Version "+required+" ist auf GitHub nicht mehr als aktuell markiert.");
            var asset=release.Package();
            title.Text="Update auf "+latest;
            detail.Text="Diese Version wird zum Spielen benötigt. LANcade lädt das Update und startet anschließend automatisch neu.";
            progress.Style=ProgressBarStyle.Continuous;
            progress.Value=0;
            Reveal();
            var report=new Progress<int>(value=>{ if (!IsDisposed) progress.Value=value; });
            await Task.Run(()=>Install(asset,latest,report));
            result=0;
            installing=false;
            Close();
        } catch (Exception e) {
            if (IsDisposed) return;
            installing=false;
            Version minimum;
            try { minimum=Updates.Minimum(directory,null); }
            catch { Error("Die gespeicherte Update-Version konnte nicht gelesen werden.",false); return; }
#if !BRIDGE
            if (!diagnostic && Updates.CanPlayOffline(installed,minimum,e)) { Finish("OFFLINE",0); return; }
#endif
            bool denied=e is UnauthorizedAccessException && e.Message.StartsWith("GitHub");
            string reason=e is InvalidDataException || e is TimeoutException || denied ? e.Message :
                e is HttpRequestException || e is OperationCanceledException ? "Keine Verbindung zu GitHub. Prüfe deinen Internetzugang." :
                "Update fehlgeschlagen. Prüfe den freien Speicher, die Schreibrechte und ob eine andere Instanz läuft.";
            Error((minimum>installed ? "Version "+minimum+" ist erforderlich. " : "")+reason,denied,denied && minimum<=installed);
        }
    }

    void Install(Asset asset,Version latest,IProgress<int> report) {
        var id=Guid.NewGuid().ToString("N");
        var staged=Path.Combine(Path.GetDirectoryName(exe),".LANcade-"+id+".exe");
        try {
            using (var zip=new FileStream(Path.Combine(directory,id+".zip"),FileMode.CreateNew,
                    FileAccess.ReadWrite,FileShare.None,81920,FileOptions.DeleteOnClose)) {
                github.Download(asset,zip,report.Report,closing.Token);
                closing.Token.ThrowIfCancellationRequested();
                Invoke((Action)delegate { detail.Text="Prüfe Download und Programmversion …"; });
                Updates.Extract(zip,asset,latest,staged);
            }
            Invoke((Action)delegate { installing=true; detail.Text="Installiere Update und starte LANcade neu …"; });
            if (parent.HasExited) throw new IOException();
            Console.WriteLine("INSTALL");
            Console.Out.Flush();
            if (!parent.WaitForExit(15000)) throw new IOException();
            Updates.Replace(staged,exe,delegate {
                using (var restarted=Process.Start(new ProcessStartInfo(exe,flags) {
                    UseShellExecute=false, WorkingDirectory=Path.GetDirectoryName(exe)
                })) {
                    if (restarted==null) throw new IOException();
                }
            });
        } finally { if (File.Exists(staged)) File.Delete(staged); }
    }
}
