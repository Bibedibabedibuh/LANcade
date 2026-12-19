// Use the normal Windows consent dialog only for an explicitly requested
// protected network. The launcher, its web server and game code stay unelevated.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32.SafeHandles;

internal static class WifiBroker {
    private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    private const string Prefix = "LANcade.PartyWifi.";
    private static readonly SecurityIdentifier Admins =
        new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null);

    [StructLayout(LayoutKind.Sequential)]
    private struct SecurityAttributes {
        internal int length;
        internal IntPtr descriptor;
        internal int inherit;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafePipeHandle CreateNamedPipe(string path, uint openMode, uint mode,
        uint maxInstances, uint outputSize, uint inputSize, uint timeout, ref SecurityAttributes security);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafePipeHandle CreateFile(string path, uint access, int share, IntPtr security,
        int disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetNamedPipeClientProcessId(SafePipeHandle handle, out int pid);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetNamedPipeServerProcessId(SafePipeHandle handle, out int pid);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetDefaultDllDirectories(uint flags);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int length);
    [DllImport("kernel32.dll")]
    private static extern bool CloseHandle(IntPtr handle);

    private static bool IsStart(string text) {
        if (string.IsNullOrEmpty(text) || text.Length > 64) return false;
        var m = Regex.Match(text, @"\ASTART LANCADE join [A-Za-z0-9]{16} ([0-9]{4}) ([1-9][0-9]{0,9})\z");
        int pid;
        if (!m.Success || !int.TryParse(m.Groups[2].Value, out pid)) return false;
        int port = int.Parse(m.Groups[1].Value);
        return port >= 8787 && port <= 8816;
    }

    private static int Error(string code) {
        try { Console.WriteLine("ERROR " + code); } catch (IOException) { } catch (ObjectDisposedException) { }
        return 1;
    }

    internal static int Run(string[] args, Func<string, int> worker) {
        try {
            if (!SetDefaultDllDirectories(0x800)) return Error("PROTECTION"); // System32 only
            Directory.SetCurrentDirectory(Environment.SystemDirectory);
            if (args.Length != 0) {
                int brokerId;
                Guid token;
                if (args.Length != 3 || args[0] != "--protect" ||
                    !int.TryParse(args[1], out brokerId) || brokerId <= 0 ||
                    !Guid.TryParseExact(args[2], "N", out token) || !IsAdmin()) return Error("PROTECTION");
                return RunWorker(brokerId, token, worker);
            }
            string line = Console.ReadLine();
            if (line == "CHECK") return worker(line);
            if (!IsStart(line)) return Error("BAD_COMMAND");
            if (IsAdmin()) return worker(line);
            return Relay(line);
        } catch (Win32Exception ex) {
            return Error(ex.NativeErrorCode == 1223 ? "CANCELLED" : "PROTECTION");
        } catch (Exception) { return Error("PROTECTION"); }
    }

    private static bool IsAdmin() {
        using (var user = WindowsIdentity.GetCurrent())
            return new WindowsPrincipal(user).IsInRole(WindowsBuiltInRole.Administrator);
    }

    private static NamedPipeServerStream CreatePipe(Guid token) {
        // No inherited ACEs, remote connections or additional pipe instances.
        var acl = new PipeSecurity();
        acl.SetAccessRuleProtection(true, false);
        using (var user = WindowsIdentity.GetCurrent()) {
            acl.SetOwner(user.User);
            acl.AddAccessRule(new PipeAccessRule(user.User, PipeAccessRights.FullControl, AccessControlType.Allow));
        }
        acl.AddAccessRule(new PipeAccessRule(Admins, PipeAccessRights.ReadWrite |
            PipeAccessRights.Synchronize | PipeAccessRights.CreateNewInstance, AccessControlType.Allow));
        var pinned = GCHandle.Alloc(acl.GetSecurityDescriptorBinaryForm(), GCHandleType.Pinned);
        try {
            var security = new SecurityAttributes {
                length = Marshal.SizeOf(typeof(SecurityAttributes)), descriptor = pinned.AddrOfPinnedObject()
            };
            const uint Duplex = 3, Overlapped = 0x40000000, FirstInstance = 0x80000, RejectRemote = 8;
            var handle = CreateNamedPipe(@"\\.\pipe\" + Prefix + token.ToString("N"),
                Duplex | Overlapped | FirstInstance, RejectRemote, 1, 4096, 4096, 0, ref security);
            if (handle.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error());
            try { return new NamedPipeServerStream(PipeDirection.InOut, true, false, handle); }
            catch { handle.Dispose(); throw; }
        } finally { pinned.Free(); }
    }

    private static string ImagePath(int pid) {
        var process = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
        if (process == IntPtr.Zero) throw new UnauthorizedAccessException();
        try {
            var image = new StringBuilder(32768);
            int size = image.Capacity;
            if (!QueryFullProcessImageName(process, 0, image, ref size)) throw new UnauthorizedAccessException();
            return image.ToString();
        } finally { CloseHandle(process); }
    }

    private static bool TrustedServer(NamedPipeClientStream pipe, int expectedPid) {
        int actual;
        if (!GetNamedPipeServerProcessId(pipe.SafePipeHandle, out actual) || actual != expectedPid) return false;
        using (var self = Process.GetCurrentProcess()) {
            if (actual == self.Id || !string.Equals(ImagePath(self.Id), ImagePath(actual),
                                                   StringComparison.OrdinalIgnoreCase)) return false;
        }
        var acl = pipe.GetAccessControl();
        var owner = acl.GetOwner(typeof(SecurityIdentifier));
        bool userRule = false, adminRule = false;
        foreach (PipeAccessRule rule in acl.GetAccessRules(true, true, typeof(SecurityIdentifier))) {
            if (rule.IsInherited || rule.AccessControlType != AccessControlType.Allow) return false;
            if (rule.IdentityReference.Equals(owner)) userRule = true;
            else if (rule.IdentityReference.Equals(Admins)) adminRule = true;
            else return false;
        }
        return userRule && adminRule;
    }

    private static int RunWorker(int brokerId, Guid token, Func<string, int> worker) {
        // Windows may show the consent dialog after the host has cancelled.
        // Never start without a live, authenticated local broker.
        // The server has already begun listening. Open only this existing
        // instance. SECURITY_IDENTIFICATION is TokenImpersonationLevel.Identification,
        // so the broker cannot impersonate the privileged worker.
        const uint ReadWrite = 0xc0000000, Overlapped = 0x40000000;
        const uint SecurityQosPresent = 0x100000, SecurityIdentification = 0x10000;
        using (var handle = CreateFile(@"\\.\pipe\" + Prefix + token.ToString("N"), ReadWrite, 0,
               IntPtr.Zero, 3, Overlapped | SecurityQosPresent | SecurityIdentification, IntPtr.Zero)) {
            if (handle.IsInvalid) return 1;
            using (var pipe = new NamedPipeClientStream(PipeDirection.InOut, true, true, handle)) {
                if (!TrustedServer(pipe, brokerId)) return 1;
                var reader = new StreamReader(pipe, Utf8, false, 1024, true);
                var writer = new StreamWriter(pipe, Utf8, 1024, true) { AutoFlush = true };
                var first = reader.ReadLineAsync();
                if (!first.Wait(5000) || !IsStart(first.Result)) return 1;
                Console.SetIn(reader);
                Console.SetOut(writer);
                return worker(first.Result);
            }
        }
    }

    private static int Relay(string command) {
        var token = Guid.NewGuid();
        using (var self = Process.GetCurrentProcess())
        using (var pipe = CreatePipe(token)) {
            string image = ImagePath(self.Id);
            if (!Regex.IsMatch(image, @"\A[A-Za-z]:\\") ||
                new DriveInfo(Path.GetPathRoot(image)).DriveType == DriveType.Network) return Error("PROTECTION");
            object gate = new object();
            bool cancelled = false;
            StreamWriter toChild = null;
            var finished = new ManualResetEvent(false);
            // Read concurrently even while ShellExecute waits for consent. A
            // closed launcher pipe is equivalent to an explicit STOP.
            new Thread(() => {
                try { Console.ReadLine(); } catch (IOException) { }
                lock (gate) {
                    cancelled = true;
                    if (toChild != null) {
                        try { toChild.WriteLine("STOP"); } catch (IOException) { } catch (ObjectDisposedException) { }
                    }
                }
                if (!finished.WaitOne(5000)) Environment.Exit(0);
            }) { IsBackground = true }.Start();
            try {
                var connection = pipe.BeginWaitForConnection(null, null);
                var start = new ProcessStartInfo {
                    FileName = image, Verb = "runas", UseShellExecute = true,
                    Arguments = "--protect " + self.Id + " " + token.ToString("N"),
                    WorkingDirectory = Environment.SystemDirectory,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                lock (gate) { if (cancelled) return 0; }
                using (var child = Process.Start(start)) {
                    if (child == null || !connection.AsyncWaitHandle.WaitOne(6000)) return Error("PROTECTION");
                    pipe.EndWaitForConnection(connection);
                    int actualPid;
                    if (!GetNamedPipeClientProcessId(pipe.SafePipeHandle, out actualPid) ||
                        actualPid != child.Id) return Error("PROTECTION");
                    var fromChild = new StreamReader(pipe, Utf8, false, 1024, true);
                    lock (gate) {
                        if (cancelled) return 0;
                        toChild = new StreamWriter(pipe, Utf8, 1024, true) { AutoFlush = true };
                        toChild.WriteLine(command);
                    }
                    bool terminal = false;
                    string status;
                    while ((status = fromChild.ReadLine()) != null) {
                        if (!Regex.IsMatch(status, @"\A(STARTING|PROTECTED|STOPPED|CLIENTS [0-9]{1,3}|READY [0-9.]{7,15}|ERROR [A-Z_]{1,32})\z"))
                            return Error("PROTECTION");
                        Console.WriteLine(status);
                        Console.Out.Flush();
                        terminal |= status == "STOPPED" || status.StartsWith("ERROR ");
                    }
                    // Allow the packaged launcher to reclaim its temporary helper.
                    try { child.WaitForExit(1500); } catch (Exception) { }
                    return terminal ? 0 : Error("PROTECTION");
                }
            } finally { finished.Set(); }
        }
    }
}
