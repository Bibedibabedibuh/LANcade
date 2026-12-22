// Private, local-only Wi-Fi Direct group owner for regular Wi-Fi clients.
// The parent supplies the fixed network name and a fresh key over a pipe. Never
// read a saved network password or reconfigure an existing network.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using Windows.Devices.WiFiDirect;
using Windows.Foundation;

[assembly: AssemblyTitle("LANcade – Party-WLAN")]
[assembly: AssemblyProduct("LANcade")]

internal sealed class PartyWifi : IDisposable {
    private readonly ManualResetEvent stopping = new ManualResetEvent(false);
    private readonly ManualResetEvent finished = new ManualResetEvent(false);
    private readonly ManualResetEvent publisherDone = new ManualResetEvent(false);
    private readonly HashSet<WiFiDirectDevice> peers = new HashSet<WiFiDirectDevice>();
    private readonly CancellationTokenSource cancellation = new CancellationTokenSource();
    private readonly NetworkGuard guard = new NetworkGuard();
    private WiFiDirectAdvertisementPublisher publisher;
    private WiFiDirectConnectionListener listener;
    private volatile bool started;
    private volatile bool stopConfirmed;
    private bool requested;
    private string failure;

    [MTAThread]
    static int Main(string[] args) {
        return WifiBroker.Run(args, Worker);
    }

    private static int Worker(string line) {
        bool check = line == "CHECK";
        Match command = Regex.Match(line ?? "", @"\ASTART (LANCADE join) ([a-zA-Z0-9]{16}) ([0-9]{4}) ([0-9]{1,10})\z");
        if (!check && !command.Success) { Console.WriteLine("ERROR BAD_COMMAND"); return 1; }
        var session = new PartyWifi();
        try {
            if (check) {
                NetworkGuard.Layout();
                session.publisher = new WiFiDirectAdvertisementPublisher();
                session.listener = new WiFiDirectConnectionListener();
                // Validate SSID and ephemeral credential handling on this
                // unpublished object. CHECK never calls publisher.Start().
                if (!session.Configure("LANCADE join", Guid.NewGuid().ToString("N").Substring(0,16))) session.Fail("UNSUPPORTED");
                else session.Write("CHECKED");
            } else {
                session.Write("STARTING");
                new Thread(session.ReadParent) { IsBackground = true }.Start();
                session.Run(command.Groups[1].Value, command.Groups[2].Value,
                            ushort.Parse(command.Groups[3].Value), int.Parse(command.Groups[4].Value));
            }
        } catch (Exception ex) { session.Fail(Code(ex)); }
        finally {
            session.Dispose();
            if (session.failure != null) session.Write("ERROR " + session.failure);
            if (!check && (!session.requested || session.stopConfirmed)) session.Write("STOPPED");
            session.finished.Set();
        }
        return session.failure == null ? 0 : 1;
    }

    private static string Code(Exception ex) {
        if (ex is UnauthorizedAccessException || ex.HResult == unchecked((int)0x80070005)) return "ACCESS_DENIED";
        if (ex is NotSupportedException || ex is TypeLoadException || ex is MissingMethodException ||
            ex.HResult == unchecked((int)0x80040154)) return "UNSUPPORTED";
        return "FAILED";
    }

    private void Fail(string code) {
        Interlocked.CompareExchange(ref failure, code, null);
        stopping.Set();
    }

    private void Write(string status) {
        try { Console.WriteLine(status); Console.Out.Flush(); }
        catch (IOException) { stopping.Set(); }
    }

    private void ReadParent() {
        // Explicit STOP and closure of the server's write handle both end this
        // process. Even a stuck driver cannot keep a detached helper running.
        try {
            string line = Console.ReadLine();
            if (line != null && line != "STOP") Fail("BAD_COMMAND");
        } catch (IOException) { }
        stopping.Set();
        if (!finished.WaitOne(4500)) Environment.Exit(1);
    }

    private static bool IsDirect(NetworkInterface adapter) {
        return adapter.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 &&
               adapter.Supports(NetworkInterfaceComponent.IPv4) &&
               Regex.IsMatch(adapter.Description, @"Wi[\s-]*Fi[\s-]*Direct|WLAN[\s-]*Direct",
                             RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }

    private static bool PrivateV4(IPAddress ip) {
        if (ip.AddressFamily != AddressFamily.InterNetwork) return false;
        byte[] b = ip.GetAddressBytes();
        return b[0] == 10 || (b[0] == 192 && b[1] == 168) || (b[0] == 172 && b[1] >= 16 && b[1] <= 31);
    }

    private static string[] Addresses(NetworkInterface adapter) {
        return adapter.GetIPProperties().UnicastAddresses.Select(a => a.Address)
            .Where(PrivateV4).Select(a => a.ToString()).Distinct().ToArray();
    }

    private bool Configure(string ssid, string password) {
        var advert = publisher.Advertisement;
        advert.IsAutonomousGroupOwnerEnabled = true;
        var legacy = advert.LegacySettings;
        if (legacy == null) return false;
        legacy.IsEnabled = true;
        legacy.Ssid = ssid;
        legacy.Passphrase.Password = password;
        return legacy.Ssid == ssid && legacy.Passphrase.Password == password;
    }

    private void Run(string ssid, string password, ushort port, int pid) {
        var before = NetworkInterface.GetAllNetworkInterfaces();
        var direct = before.Where(IsDirect).ToArray();
        if (direct.Any(a => a.OperationalStatus == OperationalStatus.Up)) {
            Fail("BUSY");
            return;
        }
        if (!before.Any(a => a.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 && !IsDirect(a))) {
            Fail("NO_WIFI");
            return;
        }
        if (stopping.WaitOne(0)) return;
        // Never start or reuse a hotspot without protection. Install filters
        // before publication, then confirm the live interface is covered.
        try { guard.Protect(direct,port,pid); }
        catch (Exception) { Fail("PROTECTION"); return; }
        if (stopping.WaitOne(0)) return;
        Write("PROTECTED");
        publisher = new WiFiDirectAdvertisementPublisher();
        publisher.StatusChanged += OnStatus;
        if (!Configure(ssid,password)) { Fail("FAILED"); return; }
        if (stopping.WaitOne(0)) return;
        requested = true;
        var clock = Stopwatch.StartNew();
        publisher.Start();
        string adapterId = null, address = null;
        int lastCount = -1;
        long lastSeen = 0, lastVerified = -2000;
        while (!stopping.WaitOne(address == null ? 180 : 700)) {
            if (address == null && clock.ElapsedMilliseconds > 15000) {
                Fail(started ? "NO_IP" : "TIMEOUT");
                break;
            }
            if (!started) continue;
            try {
                // Every Wi-Fi Direct interface was down before our publisher started.
                // Never guess a default subnet, and never fall back to the upstream LAN.
                var adapters = NetworkInterface.GetAllNetworkInterfaces()
                    .Where(a => IsDirect(a) && a.OperationalStatus == OperationalStatus.Up).ToArray();
                try {
                    if (adapters.Length > 1 || adapters.Any(a => !guard.Covers(a) || (adapterId != null && a.Id != adapterId))) {
                        Fail("PROTECTION"); break;
                    }
                    if (address == null || clock.ElapsedMilliseconds - lastVerified > 1500) {
                        guard.Verify();
                        lastVerified = clock.ElapsedMilliseconds;
                    }
                } catch (Exception) { Fail("PROTECTION"); break; }
                if (adapters.Length == 1) {
                    string[] ips = Addresses(adapters[0]);
                    if (address == null && ips.Length == 1 && !stopping.WaitOne(0)) {
                        // Do not accept client requests on an unverified adapter.
                        try {
                            listener = new WiFiDirectConnectionListener();
                            listener.ConnectionRequested += OnRequest;
                        } catch (Exception ex) { Fail(Code(ex) == "FAILED" ? "LISTENER" : Code(ex)); break; }
                        adapterId = adapters[0].Id;
                        address = ips[0];
                        Write("READY " + address);
                    }
                    if (address != null && ips.Contains(address)) lastSeen = clock.ElapsedMilliseconds;
                }
            } catch (NetworkInformationException) { /* retry during creation or removal */ }
            if (address == null) continue;
            if (clock.ElapsedMilliseconds - lastSeen > 4000) { Fail("IP_LOST"); break; }
            int count;
            lock (peers) count = peers.Count;
            if (count != lastCount) { Write("CLIENTS " + count); lastCount = count; }
        }
    }

    private void OnStatus(WiFiDirectAdvertisementPublisher sender, WiFiDirectAdvertisementPublisherStatusChangedEventArgs args) {
        try {
            if (args.Status == WiFiDirectAdvertisementPublisherStatus.Started) { started = true; return; }
            if (args.Status == WiFiDirectAdvertisementPublisherStatus.Stopped ||
                args.Status == WiFiDirectAdvertisementPublisherStatus.Aborted) {
                stopConfirmed = args.Status == WiFiDirectAdvertisementPublisherStatus.Stopped;
                publisherDone.Set();
                if (stopping.WaitOne(0)) return;
                if (args.Error == WiFiDirectError.RadioNotAvailable) Fail("RADIO_OFF");
                else if (args.Error == WiFiDirectError.ResourceInUse) Fail("BUSY");
                else Fail("ABORTED");
            }
        } catch (Exception ex) { Fail(Code(ex)); }
    }

    // Wi-Fi Direct legacy AP requires acceptance of each incoming connection.
    // Retain every device until it disconnects, independently of other phones.
    private void OnRequest(WiFiDirectConnectionListener sender, WiFiDirectConnectionRequestedEventArgs args) {
        WiFiDirectConnectionRequest request = null;
        CancellationTokenSource timeout = null;
        try {
            if (stopping.WaitOne(0)) return;
            request = args.GetConnectionRequest();
            if (request == null) return;
            timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation.Token);
            var pending = WiFiDirectDevice.FromIdAsync(request.DeviceInformation.Id);
            timeout.Token.Register(() => { try { pending.Cancel(); } catch (Exception) { } });
            timeout.CancelAfter(15000);
            pending.Completed = (operation, status) => {
                try {
                    if (status == AsyncStatus.Completed) Keep(operation.GetResults());
                } catch (Exception) {
                    // A phone can cancel its connection without affecting other peers.
                } finally {
                    timeout.Dispose();
                    try { request.Dispose(); } catch (Exception) { }
                }
            };
        } catch (Exception) {
            if (timeout != null) timeout.Dispose();
            if (request != null) try { request.Dispose(); } catch (Exception) { }
        }
    }

    private void Keep(WiFiDirectDevice device) {
        if (device == null) return;
        try {
            lock (peers) {
                if (stopping.WaitOne(0)) { Release(device); return; }
                peers.Add(device);
                device.ConnectionStatusChanged += OnPeerStatus;
            }
            OnPeerStatus(device, null);
        } catch (Exception) { Forget(device); }
    }

    private void OnPeerStatus(WiFiDirectDevice device, object args) {
        try { if (device.ConnectionStatus == WiFiDirectConnectionStatus.Connected) return; }
        catch (Exception) { }
        Forget(device);
    }

    private void Forget(WiFiDirectDevice device) {
        lock (peers) { if (!peers.Remove(device)) return; }
        Release(device);
    }

    private void Release(WiFiDirectDevice device) {
        try { device.ConnectionStatusChanged -= OnPeerStatus; } catch (Exception) { }
        try { device.Dispose(); } catch (Exception) { }
    }

    public void Dispose() {
        stopping.Set();
        if (listener != null) {
            try { listener.ConnectionRequested -= OnRequest; } catch (Exception) { }
        }
        try { cancellation.Cancel(); } catch (Exception) { }
        WiFiDirectDevice[] rest;
        lock (peers) { rest = peers.ToArray(); peers.Clear(); }
        foreach (var device in rest) Release(device);
        if (requested) {
            try { publisher.Stop(); publisherDone.WaitOne(2500); } catch (Exception) { }
            try { publisher.StatusChanged -= OnStatus; } catch (Exception) { }
        }
        // A timeout or Aborted event is not a positive shutdown acknowledgement.
        // Keep the dynamic filters until process exit in either case.
        if (!requested || stopConfirmed) guard.Dispose();
        else failure = "STOP_UNCONFIRMED";
    }
}
