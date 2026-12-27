using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

// This helper is built directly with csc. Opt into the .NET 4.8 defaults
// so HttpClient can use the operating system's TLS settings.
[assembly:System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

// Only GitHub's stable "latest" release in this repository is authoritative.
// Neither the LAN nor the embedded browser supplies versions, paths or URLs.
sealed class Release {
    public string tag_name { get; set; }
    public bool draft { get; set; }
    public bool prerelease { get; set; }
    public Asset[] assets { get; set; }
    public Version Number() {
        var m = Regex.Match(tag_name ?? "", @"\A(?:desktop-)?v?(\d+\.\d+(?:\.\d+)?)\z", RegexOptions.IgnoreCase);
        Version value;
        if (draft || prerelease || !m.Success || !Version.TryParse(m.Groups[1].Value, out value))
            throw new InvalidDataException("Das GitHub-Release hat keine gültige stabile Versionsnummer.");
        return new Version(value.Major, value.Minor, Math.Max(0,value.Build));
    }

    public Asset Package() {
        // Older clients only see LANcade-*.zip (the small update launcher).
        // Never install that launcher as the full game on current clients.
        if (tag_name != null && Number() >= new Version(1,30,0)) {
            string full = "Windows-LANcade-" + Number() + "-Desktop.zip";
            var matches = (assets ?? new Asset[0]).Where(a => a != null && a.name == full).ToArray();
            if (matches.Length != 1 || matches[0].state != "uploaded" || matches[0].id <= 0 ||
                matches[0].size <= 0 || matches[0].size > 512L*1024*1024 ||
                !Regex.IsMatch(matches[0].digest ?? "", @"\Asha256:[0-9a-f]{64}\z",RegexOptions.IgnoreCase))
                throw new InvalidDataException("Das geprüfte Windows-Vollpaket fehlt.");
            return matches[0];
        }
        var files = (assets ?? new Asset[0]).Where(a => a != null && a.state == "uploaded" &&
            Regex.IsMatch(a.name ?? "", @"\ALANcade(?:[-_.][a-z0-9._-]+)?\.zip\z",RegexOptions.IgnoreCase)).ToArray();
        if (files.Length != 1 || files[0].id <= 0 || files[0].size <= 0 || files[0].size > 256L*1024*1024 ||
            !Regex.IsMatch(files[0].digest ?? "", @"\Asha256:[0-9a-f]{64}\z",RegexOptions.IgnoreCase))
            throw new InvalidDataException("Das Release benötigt genau eine LANcade-ZIP mit SHA-256-Prüfsumme.");
        return files[0];
    }
}

sealed class Asset {
    public long id { get; set; }
    public long size { get; set; }
    public string name { get; set; }
    public string state { get; set; }
    public string digest { get; set; }
}

class GitHub {
    const string Repo = "repos/Bibedibabedibuh/LANcade/releases/";
    readonly string cli;
    readonly string keyPath;
    internal bool DownloadedWithCli { get; private set; }
    string token;
    public GitHub(string directory, bool useCli = true) {
        ServicePointManager.SecurityProtocol=SecurityProtocolType.SystemDefault;
        if (useCli) cli = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"GitHub CLI","gh.exe");
        keyPath = Path.Combine(directory,"github.dat");
        if (File.Exists(keyPath)) {
            try { token = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(keyPath),null,DataProtectionScope.CurrentUser)); }
            catch (CryptographicException) { token = null; }
        }
    }
    public void SetToken(string value) {
        if (String.IsNullOrWhiteSpace(value)) {
            File.Delete(keyPath);
            token = null;
        } else {
            token = value.Trim();
            File.WriteAllBytes(keyPath,ProtectedData.Protect(Encoding.UTF8.GetBytes(token),null,DataProtectionScope.CurrentUser));
        }
    }

    public virtual Release Latest() {
        using (var buffer = new MemoryStream()) {
            Get("latest", buffer, 2*1024*1024, null);
            var result = new JavaScriptSerializer().Deserialize<Release>(Encoding.UTF8.GetString(buffer.ToArray()));
            if (result == null) throw new InvalidDataException("GitHub hat keine Release-Daten geliefert.");
            return result;
        }
    }
    public virtual void Download(Asset asset, Stream output, Action<int> progress, CancellationToken stop=default(CancellationToken)) {
        Get("assets/"+asset.id,output,asset.size,progress ?? delegate {},stop);
    }

    internal const int CheckMs=5000, DownloadIdleMs=180000;
    void Get(string resource, Stream output, long limit, Action<int> progress, CancellationToken stop=default(CancellationToken)) {
        string media = progress == null ? "application/vnd.github+json" : "application/octet-stream";
        int timeout = progress == null ? CheckMs : DownloadIdleMs;
        if (progress!=null) DownloadedWithCli=false;
        stop.ThrowIfCancellationRequested();
        // Let the official CLI handle its own credentials. Never read or log them.
        if (token == null && cli != null && File.Exists(cli)) {
            var start = new ProcessStartInfo(cli, "api --hostname github.com -H \"Accept: "+media+"\" "+Repo+resource) {
                UseShellExecute=false, CreateNoWindow=true, RedirectStandardOutput=true, RedirectStandardError=true
            };
            start.EnvironmentVariables["GH_PROMPT_DISABLED"]="1";
            start.EnvironmentVariables["GH_NO_UPDATE_NOTIFIER"]="1";
            using (var cancel = CancellationTokenSource.CreateLinkedTokenSource(stop))
            using (var p = Process.Start(start))
            using (cancel.Token.Register(() => Stop(p))) {
                cancel.CancelAfter(timeout);
                try {
                    p.ErrorDataReceived += (s,e) => {};
                    p.BeginErrorReadLine();
                    Copy(p.StandardOutput.BaseStream,output,limit,progress,cancel);
                    p.WaitForExit();
                    if (!cancel.IsCancellationRequested && p.ExitCode == 0) {
                        if (progress!=null) DownloadedWithCli=true;
                        return;
                    }
                } catch (Exception) {
                    if (!cancel.IsCancellationRequested) throw;
                } finally { Stop(p); }
                stop.ThrowIfCancellationRequested();
                output.SetLength(0);
                output.Position=0;
            }
        }
        // Public releases work without gh. Private releases can also use a personal
        // read-only token supplied in the native window and protected by Windows.
        using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect=false }))
        using (var cancel = CancellationTokenSource.CreateLinkedTokenSource(stop)) {
            client.Timeout=Timeout.InfiniteTimeSpan;
            cancel.CancelAfter(timeout);
            try {
            var url = new Uri("https://api.github.com/"+Repo+resource);
            for (int hop=0; hop<4; hop++) {
                using (var request = new HttpRequestMessage(HttpMethod.Get,url)) {
                    request.Headers.UserAgent.ParseAdd("LANcade-Desktop");
                    request.Headers.Accept.ParseAdd(media);
                    if (hop==0 && token!=null)
                        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",token);
                    using (var response=client.SendAsync(request,HttpCompletionOption.ResponseHeadersRead,cancel.Token).GetAwaiter().GetResult()) {
                        int status=(int)response.StatusCode;
                        if (status==401 || status==403 || status==404)
                            throw new UnauthorizedAccessException("GitHub verweigert den Zugriff. Prüfe deine Berechtigung und die GitHub-Anmeldung.");
                        if (status >= 300 && status < 400 && progress != null) {
                            var target=response.Headers.Location;
                            if (target==null || !target.IsAbsoluteUri || target.Scheme!="https" ||
                                !(target.Host.EndsWith(".githubusercontent.com",StringComparison.OrdinalIgnoreCase) || target.Host=="github.com"))
                                throw new InvalidDataException("Ungültiges Download-Ziel.");
                            url=target;
                            continue;
                        }
                        response.EnsureSuccessStatusCode();
                        using (var source=response.Content.ReadAsStreamAsync().GetAwaiter().GetResult())
                        using (cancel.Token.Register(source.Dispose)) Copy(source,output,limit,progress,cancel);
                        cancel.Token.ThrowIfCancellationRequested();
                        return;
                    }
                }
            }
            throw new InvalidDataException("Zu viele Weiterleitungen beim Download.");
            } catch (Exception e) {
                stop.ThrowIfCancellationRequested();
                if (cancel.IsCancellationRequested && progress!=null)
                    throw new TimeoutException("Seit drei Minuten wurden keine Daten empfangen. Bitte erneut versuchen.",e);
                if (cancel.IsCancellationRequested) throw new OperationCanceledException(cancel.Token);
                throw;
            }
        }
    }
    static void Stop(Process p) {
        try { if (!p.HasExited) p.Kill(); } catch (InvalidOperationException) {}
        catch (System.ComponentModel.Win32Exception) {}
    }
    internal static void Copy(Stream input, Stream output, long limit, Action<int> progress,
                              CancellationTokenSource cancel=null, int idleMs=DownloadIdleMs) {
        var data=new byte[81920];
        long total=0;
        int n, last=-1;
        while (true) {
            if (cancel!=null) cancel.Token.ThrowIfCancellationRequested();
            n=input.Read(data,0,data.Length);
            if (cancel!=null) cancel.Token.ThrowIfCancellationRequested();
            if (n==0) break;
            // Reset on bytes, even when the displayed percentage hasn't changed.
            if (cancel!=null && progress!=null) cancel.CancelAfter(idleMs);
            total+=n;
            if (total>limit) throw new InvalidDataException("Die Datei ist größer als angekündigt.");
            output.Write(data,0,n);
            int percent=(int)(total*100/limit);
            if (progress!=null && last!=percent) progress(last=percent);
        }
    }
}

static class Updates {
    public static bool CanPlayOffline(Version installed, Version required, Exception error) {
        return installed>=required &&
            (error is HttpRequestException || error is OperationCanceledException);
    }
    public static Version Installed(string exe) {
        var info=FileVersionInfo.GetVersionInfo(exe);
        if (info.ProductName!="LANcade" || info.FilePrivatePart!=0)
            throw new InvalidDataException("Das Paket enthält keine gültige LANcade-Version.");
        return new Version(info.FileMajorPart,info.FileMinorPart,info.FileBuildPart);
    }

    // Persist the highest known mandatory release BEFORE even picking an asset.
    // An interrupted download must not unlock an older version on the next boot.
    public static Version Minimum(string directory, Version latest) {
        var path=Path.Combine(directory,"required.txt");
        var required=File.Exists(path) ? Version.Parse(File.ReadAllText(path)) : new Version(0,0,0);
        if (latest==null || latest<=required) return required;
        var tmp=path+"."+Guid.NewGuid().ToString("N");
        try {
            File.WriteAllText(tmp,latest.ToString());
            if (File.Exists(path)) File.Replace(tmp,path,null);
            else PublishFirstMinimum(tmp,path,File.Move);
        } finally { File.Delete(tmp); }
        return latest;
    }

    // Some restricted Windows profiles allow creating files but deny renames.
    // Only the first installation may fall back to a create-only write. Never
    // truncate a minimum written by a different launcher, even in a race.
    internal static void PublishFirstMinimum(string tmp, string path, Action<string,string> move) {
        try { move(tmp,path); }
        catch (UnauthorizedAccessException) {
            var data=File.ReadAllBytes(tmp);
            using (var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                file.Write(data,0,data.Length);
                file.Flush(true);
            }
        }
    }

    public static void Extract(Stream zip, Asset asset, Version expected, string staged) {
        if (zip.Length!=asset.size) throw new InvalidDataException("Der Download ist unvollständig.");
        zip.Position=0;
        using (var sha=SHA256.Create()) {
            var actual="sha256:"+BitConverter.ToString(sha.ComputeHash(zip)).Replace("-","");
            if (!String.Equals(actual,asset.digest,StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Die SHA-256-Prüfsumme des Downloads stimmt nicht.");
        }
        zip.Position=0;
        using (var archive=new ZipArchive(zip,ZipArchiveMode.Read,true)) {
            var entries=archive.Entries.Where(e=>String.Equals(e.FullName,"LANcade.exe",StringComparison.OrdinalIgnoreCase)).ToArray();
            if (entries.Length!=1 || entries[0].Length<=0 || entries[0].Length>512L*1024*1024)
                throw new InvalidDataException("LANcade.exe fehlt oder ist im ZIP nicht eindeutig.");
            using (var input=entries[0].Open())
            using (var file=new FileStream(staged,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                GitHub.Copy(input,file,entries[0].Length,null);
                if (file.Length!=entries[0].Length) throw new InvalidDataException("Unvollständige EXE.");
                file.Flush(true);
            }
        }
        if (Installed(staged)!=expected) throw new InvalidDataException("Die EXE-Version stimmt nicht mit dem Release überein.");
    }

    public static void Replace(string staged, string exe, Action restart) {
        string backup=staged+".bak";
        File.Replace(staged,exe,backup);
        try { restart(); }
        catch {
            File.Replace(backup,exe,null);
            throw;
        }
        try { File.Delete(backup); } catch (IOException) {}
    }
}
