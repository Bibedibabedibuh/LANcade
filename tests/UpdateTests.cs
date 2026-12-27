using System;
using System.IO;
using System.Reflection;
#if UPDATED
[assembly:AssemblyProduct("LANcade")]
[assembly:AssemblyFileVersion("1.10.0.0")]
class Updated {
    static void Main(string[] flags) {
        File.WriteAllText("restarted.txt",String.Join(" ",flags));
    }
}
#else
using System.Diagnostics;
using System.IO.Compression;
using System.Net.Http;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;
[assembly:AssemblyProduct("LANcade")]
[assembly:AssemblyFileVersion("1.9.0.0")]

class UpdateTests {
    static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Tool=Assembly.GetExecutingAssembly().Location;
    static readonly string Zip=Path.Combine(Root,"release.zip");
    static readonly string Target=Path.Combine(Root,"LANcade.exe");
    static readonly Version Old=new Version(1,9,0), Next=new Version(1,10,0);
    static void Assert(bool ok,string label) { if (!ok) throw new Exception(label); }
    static void Reject(Action action) {
        try { action(); } catch (InvalidDataException) { return; }
        throw new Exception("Invalid update accepted");
    }
    static Asset AssetFor(string path) {
        using (var hash=SHA256.Create())
        using (var f=File.OpenRead(path)) {
            return new Asset {id=123,state="uploaded",name="LANcade-1.10-Desktop.zip",size=f.Length,
                digest="sha256:"+BitConverter.ToString(hash.ComputeHash(f)).Replace("-","").ToLowerInvariant()};
        }
    }
    sealed class Feed : GitHub {
        readonly string scenario;
        public Feed(string scenario="ok") : base(Root) { this.scenario=scenario; }
        public override Release Latest() {
            if (scenario=="offline") throw new HttpRequestException();
            if (scenario=="denied") throw new UnauthorizedAccessException("GitHub");
            if (scenario=="current") return new Release {tag_name="desktop-1.9.0"};
            return new Release {tag_name="desktop-1.10.0",assets=new[]{AssetFor(Zip)}};
        }
        public override void Download(Asset asset,Stream output,Action<int> progress,CancellationToken stop=default(CancellationToken)) {
            if (scenario=="interrupted") throw new HttpRequestException();
            using (var f=File.OpenRead(Zip)) GitHub.Copy(f,output,asset.size,progress);
        }
    }
    sealed class Trickle : MemoryStream {
        readonly int delay;
        public Trickle(int ms) : base(new byte[12]) { delay=ms; }
        public override int Read(byte[] data,int offset,int count) {
            Thread.Sleep(delay);
            return base.Read(data,offset,1);
        }
    }
    static void CheckDeadlines() {
        Assert(GitHub.CheckMs==5000 && GitHub.DownloadIdleMs==180000,"Check and idle budgets");
        // One byte per read. No visible percentage change over several idle periods.
        using(var cancel=new CancellationTokenSource(400))
        using(var output=new MemoryStream()) {
            int reports=0;
            GitHub.Copy(new Trickle(80),output,10000,p=>reports++,cancel,400);
            Assert(output.Length==12 && reports==1,"Progress must track bytes, not percentages");
        }
        using(var idle=new CancellationTokenSource(100)) {
            try {
                GitHub.Copy(new Trickle(300),Stream.Null,12,delegate {},idle,100);
                throw new Exception("Stalled download accepted");
            } catch(OperationCanceledException) { Assert(idle.IsCancellationRequested,"Idle timeout"); }
        }
        using(var check=new CancellationTokenSource(250)) {
            try {
                GitHub.Copy(new Trickle(50),Stream.Null,12,null,check,400);
                throw new Exception("Metadata deadline extended");
            } catch(OperationCanceledException) { Assert(check.IsCancellationRequested,"Metadata timeout"); }
        }
        using(var stop=new CancellationTokenSource())
        using(var output=new MemoryStream()) {
            try {
                GitHub.Copy(new Trickle(1),output,12,p=>stop.Cancel(),stop);
                throw new Exception("Cancelled download continued");
            } catch(OperationCanceledException) { Assert(output.Length==1,"Stop on cancellation"); }
            try {
                new GitHub(Root).Download(new Asset(),output,null,stop.Token);
                throw new Exception("Cancelled request started");
            } catch(OperationCanceledException) {}
        }
        Console.WriteLine("PASS slow progress, idle timeout, fixed metadata deadline and cancellation");
    }
    static int Gate(string directory,string scenario) {
        using (var parent=Process.GetCurrentProcess())
        using (var form=new UpdateWindow(parent,new[]{"--test"},directory,new Feed(scenario))) {
            Application.Run(form);
            return form.Result;
        }
    }
    static Process Run(string path,string flags) {
        return Process.Start(new ProcessStartInfo(path,flags){UseShellExecute=false,CreateNoWindow=true,
            WorkingDirectory=Root,RedirectStandardOutput=true});
    }

    [STAThread]
    static int Main(string[] args) {
        int pid;
        if (args.Length==2 && Int32.TryParse(args[0],out pid) && args[1]=="--test") {
            // A real Node parent must exit before the helper can replace its EXE.
            using (var node=Process.GetProcessById(pid)) {
                Console.WriteLine("INSTALL");
                Console.Out.Flush();
                if (!node.WaitForExit(5000)) return 1;
                File.WriteAllText(Path.Combine(Root,"handoff.txt"),"OK");
                return 0;
            }
        }
        if (args.Length>0 && args[0]=="--live") {
            // Read-only integration check. Never execute a downloaded binary.
            try {
                bool cli=Array.IndexOf(args,"--cli")>=0, slow=Array.IndexOf(args,"--slow")>=0;
                var github=new GitHub(Root, useCli:cli);
                var elapsed=Stopwatch.StartNew();
                var release=github.Latest();
                var asset=release.Package();
                using(var zip=new FileStream(Zip,FileMode.CreateNew,FileAccess.ReadWrite)) {
                    github.Download(asset,zip,p=>{
                        if(p%10==0) Console.WriteLine("{0}% after {1:F1}s",p,elapsed.Elapsed.TotalSeconds);
                        // Apply backpressure while reading the actual package, before verification.
                        if(slow && p<100) Thread.Sleep(2000);
                    });
                    if(slow) Assert(elapsed.Elapsed.TotalSeconds>180,"Did not cross the old deadline");
                    Assert(github.DownloadedWithCli==cli,"Unexpected download transport");
                    Updates.Extract(zip,asset,release.Number(),Target);
                }
                Console.WriteLine("PASS "+(cli?"CLI preferred":"anonymous")+" GitHub "+release.tag_name+", "+asset.name+", "+asset.size+" bytes, SHA-256, EXE "+Updates.Installed(Target)+", "+elapsed.Elapsed);
                return 0;
            } catch(Exception e) { Console.Error.WriteLine(e.GetType().Name); return 1; }
        }
        if (args.Length>0 && args[0]=="--old") {
            using(var helper=Run(Tool,"--helper "+Process.GetCurrentProcess().Id)) {
                if (helper.StandardOutput.ReadLine()!="INSTALL") return 2;
                File.WriteAllText(Path.Combine(Root,"helper.pid"),helper.Id.ToString());
                return 0;
            }
        }
        if (args.Length>0 && args[0]=="--helper") {
            using (var parent=Process.GetProcessById(Int32.Parse(args[1])))
            using (var form=new UpdateWindow(parent,new[]{"--test"},Root,new Feed())) {
                Application.Run(form);
                return form.Result;
            }
        }
        try {
            CheckDeadlines();
            Assert(AppDomain.CurrentDomain.SetupInformation.TargetFrameworkName==".NETFramework,Version=v4.8",
                "Updater needs .NET Framework 4.8 defaults for system TLS");
            foreach (var tag in new[]{"desktop-1.10.0","v1.10.0","1.10","1.10.0"})
                Assert(new Release{tag_name=tag}.Number()==Next && Next>Old,"Numeric version");
            Reject(()=>new Release{tag_name="v1.10.0-beta"}.Number());
            Reject(()=>new Release{tag_name="v2.0.0",prerelease=true}.Number());
            Reject(()=>new Release{tag_name="v2.0.0",draft=true}.Number());
            Reject(()=>new Release{}.Package());
            var network=new HttpRequestException();
            Assert(Updates.CanPlayOffline(Old,Updates.Minimum(Root,null),network),"First offline start");
            Assert(Updates.CanPlayOffline(Old,Updates.Minimum(Root,Old),network),"Same version");
            Assert(!Updates.CanPlayOffline(Old,Old,new InvalidDataException()),"Malformed response");
            Updates.Minimum(Root,Next);
            Assert(Updates.Minimum(Root,Old)==Next,"No downgrade");
            Assert(!Updates.CanPlayOffline(Old,Updates.Minimum(Root,null),network),"Mandatory after restart");
            Assert(Updates.CanPlayOffline(Next,Next,network),"Unlocked after install");
            Console.WriteLine("PASS version ordering, first offline start, persistent lock, no downgrade");

            var newer=Path.Combine(Root,"New.exe");
            using(var z=ZipFile.Open(Zip,ZipArchiveMode.Create)) {
                z.CreateEntryFromFile(newer,"LANcade.exe");
                z.CreateEntry("../ignored.txt");
            }
            var profile=Directory.CreateDirectory(Path.Combine(Root,"profile")).FullName;
            var limited=Directory.CreateDirectory(Path.Combine(Root,"no-rename")).FullName;
            var draft=Path.Combine(limited,"draft.txt");
            var minimum=Path.Combine(limited,"required.txt");
            Action<string,string> deniedMove=(source,target)=>{throw new UnauthorizedAccessException();};
            File.WriteAllText(draft,Next.ToString());
            Updates.PublishFirstMinimum(draft,minimum,deniedMove);
            Assert(Updates.Minimum(limited,null)==Next,"First launch without rename permission");
            File.WriteAllText(draft,Old.ToString());
            bool blocked=false;
            try { Updates.PublishFirstMinimum(draft,minimum,deniedMove); }
            catch(IOException) { blocked=true; }
            Assert(blocked && Updates.Minimum(limited,Old)==Next,"Concurrent minimum must not be overwritten");
            Console.WriteLine("PASS first launch in a restricted profile and concurrent minimum protection");
            Assert(Gate(profile,"offline")==0,"First run without internet");
            Assert(Gate(profile,"current")==0,"No update required");
            Assert(Gate(profile,"interrupted")==1,"Interrupted download must block");
            Assert(Gate(profile,"offline")==1,"Offline boot with outstanding update");
            Assert(Gate(profile,"denied")==1,"Lost permissions with outstanding update");
            Assert(Gate(profile,"current")==1,"Stale GitHub result must not unlock");
            Console.WriteLine("PASS startup gate, failed download, repeated offline check, lost access, stale feed");
            var asset=AssetFor(Zip);
            Reject(()=>new Release{assets=new[]{asset,asset}}.Package());
            var full=AssetFor(Zip);
            full.name="Windows-LANcade-1.30.0-Desktop.zip";
            full.size=320L*1024*1024;
            var combined=new Release{tag_name="desktop-1.30.0",assets=new[]{asset,full}};
            Assert(combined.Package()==full,"Prefer full Windows ZIP over compatibility launcher");
            Reject(()=>new Release{tag_name="desktop-1.30.0",assets=new[]{asset}}.Package());
            full.size=513L*1024*1024;
            Reject(()=>combined.Package());
            var staged=Path.Combine(Root,"temp.exe");
            using (var f=File.OpenRead(Zip)) {
                var invalid=AssetFor(Zip);
                invalid.digest="sha256:"+new string('0',64);
                Reject(()=>Updates.Extract(f,invalid,Next,staged));
                invalid.size--;
                Reject(()=>Updates.Extract(f,invalid,Next,staged));
                Assert(!File.Exists(staged),"Downloaded invalid data");
                Reject(()=>Updates.Extract(f,asset,Old,staged));
                File.Delete(staged);
                Updates.Extract(f,asset,Next,staged);
                Assert(!File.Exists(Path.Combine(Root,"ignored.txt")),"Extracted unrelated entry");
            }
            File.Copy(Tool,Target);
            try { Updates.Replace(staged,Target,delegate {throw new IOException("Simulated restart failure");}); }
            catch(IOException) {}
            Assert(Updates.Installed(Target)==Old,"Rollback");
            Console.WriteLine("PASS invalid asset, SHA-256, size, EXE version, selective extraction and rollback");

            using (var old=Run(Target,"--old")) {
                Assert(old.WaitForExit(15000) && old.ExitCode==0,"Parent handoff");
            }
            var marker=Path.Combine(Root,"restarted.txt");
            for(int i=0;i<200 && !File.Exists(marker);i++) Thread.Sleep(50);
            Assert(File.Exists(marker) && File.ReadAllText(marker)=="--test","Restart");
            Assert(Updates.Installed(Target)==Next,"Replaced executable");
            try {
                using(var helper=Process.GetProcessById(Int32.Parse(File.ReadAllText(Path.Combine(Root,"helper.pid")))))
                    Assert(helper.WaitForExit(5000),"Helper did not exit");
            } catch(ArgumentException) {}
            Console.WriteLine("PASS running EXE exit, ZIP installation, replacement and restart with original flags");
            return 0;
        } catch(Exception e) { Console.Error.WriteLine(e); return 1; }
    }
}
#endif
