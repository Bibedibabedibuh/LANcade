using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// The Node process owns the server and the write end of our lifetime pipe.
// No native objects or message handlers are exposed to the game pages.
sealed class Desktop : Form {
    static readonly string AppTitle = "LANcade v" + typeof(Desktop).Assembly.GetName().Version.ToString(3);
    readonly WebView2 view = new WebView2();
    readonly Uri home;
    readonly string profile;
    readonly bool guest, testMode, television;
    Desktop guestWindow, tvWindow;
    FormWindowState previousState;
    Rectangle previousBounds;
    readonly System.Windows.Forms.Timer mouseTimer = new System.Windows.Forms.Timer { Interval = 100 };
    bool checkingMouse, mouseClipped;
    int mouseGeneration, waitingTicks;

    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    void ReleaseMouse() {
        mouseGeneration++;
        if (!mouseClipped) return;
        System.Windows.Forms.Cursor.Clip = Rectangle.Empty;
        mouseClipped = false;
    }

    // Read only a boolean. Pages cannot supply screen coordinates or call
    // native code. Never pull the pointer back from another app or monitor.
    async void CheckMouse(object sender, EventArgs args) {
        if (GetForegroundWindow() != Handle || !view.ContainsFocus || WindowState == FormWindowState.Minimized ||
            view.Source == null || !view.Source.Query.Contains("spiel=")) {
            ReleaseMouse();
            return;
        }
        if (checkingMouse) {
            if (++waitingTicks >= 5) ReleaseMouse();
            return;
        }
        checkingMouse = true;
        waitingTicks = 0;
        int generation = mouseGeneration;
        try {
            string active = await view.CoreWebView2.ExecuteScriptAsync("window.PARTY?.mouse?.confined === true");
            if (IsDisposed || generation != mouseGeneration) return;
            Rectangle bounds = Rectangle.Intersect(view.RectangleToScreen(view.ClientRectangle), SystemInformation.VirtualScreen);
            if (active != "true" || GetForegroundWindow() != Handle || !view.ContainsFocus ||
                !bounds.Contains(System.Windows.Forms.Cursor.Position)) {
                ReleaseMouse();
            } else if (!mouseClipped || System.Windows.Forms.Cursor.Clip != bounds) {
                System.Windows.Forms.Cursor.Clip = bounds;
                mouseClipped = true;
            }
        } catch (InvalidOperationException) { ReleaseMouse(); }
          catch (COMException) { ReleaseMouse(); }
        finally { checkingMouse = false; }
    }

    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    [STAThread]
    static int Main(string[] args) {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        int port;
        if (args.Length == 0 || !int.TryParse(args[0], out port) || port < 1 || port > 65535) {
            MessageBox.Show("Kein freier Anschluss für den Party-Server.", "LANcade", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        using (var window = new Desktop(port, args.Length > 1 && args[1] == "--test")) {
            Application.Run(window);
        }
        return Environment.ExitCode;
    }

    Desktop(int port, bool test, bool asGuest = false, Uri broadcast = null) {
        guest = asGuest;
        testMode = test;
        television = broadcast != null;
        // The server grants host rights only to the numeric loopback origin.
        home = broadcast ?? new Uri((guest ? "http://localhost:" : "http://127.0.0.1:") + port + "/");
        profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                               "LANcade", (test ? "WebView2-Test" : "WebView2") + (television ? "-TV" : guest ? "-Gast" : ""));
        Text = television ? "LANcade TV · " + home.Authority : AppTitle + (guest ? " · Gast am selben PC" : " · Server startet …");
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9,12,24);
        StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        float scale;
        using (var graphics = Graphics.FromHwnd(IntPtr.Zero)) scale = graphics.DpiX / 96f;
        MinimumSize = new Size(Math.Min(area.Width, (int)(800*scale)), Math.Min(area.Height, (int)(540*scale)));
        ClientSize = new Size((int)(1440*scale),(int)(920*scale));
        if (Width >= area.Width || Height >= area.Height) WindowState = FormWindowState.Maximized;
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        mouseTimer.Tick += CheckMouse;
        Deactivate += (s,e) => ReleaseMouse();
        Resize += (s,e) => ReleaseMouse();
        Move += (s,e) => ReleaseMouse();
        FormClosed += (s,e) => { mouseTimer.Dispose(); ReleaseMouse(); };
        Shown += Start;
    }

    void ShowGuest() {
        if (guestWindow == null || guestWindow.IsDisposed) {
            guestWindow = new Desktop(home.Port, testMode, true);
            // Independent top-level windows so minimizing the host keeps the guest playable.
            guestWindow.Show();
        }
        if (guestWindow.WindowState == FormWindowState.Minimized)
            guestWindow.WindowState = FormWindowState.Normal;
        guestWindow.Activate();
    }

    // Match only the receiver route. A LAN page cannot request a new window,
    // and the TV profile cannot navigate back to the privileged host origin.
    bool ShowTV(string address) {
        Uri target;
        IPAddress ip;
        if (!Uri.TryCreate(address, UriKind.Absolute, out target) || target.Scheme != "http" ||
            target.UserInfo.Length != 0 || target.AbsolutePath != "/tv" || target.Port < 1 ||
            target.Query.Length != 0 || target.Fragment.Length != 0) return false;
        if (target.Host == "localhost") {
            if (target.Port != home.Port) return false;
        } else {
            if (!IPAddress.TryParse(target.Host, out ip)) return false;
            var a = ip.GetAddressBytes();
            if (a.Length != 4 || !(a[0] == 10 || a[0] == 192 && a[1] == 168 ||
                a[0] == 172 && a[1] >= 16 && a[1] <= 31)) return false;
        }
        if (tvWindow != null && !tvWindow.IsDisposed && tvWindow.home != target) tvWindow.Close();
        if (tvWindow == null || tvWindow.IsDisposed) {
            tvWindow = new Desktop(home.Port, testMode, false, target);
            tvWindow.Show();
        }
        if (tvWindow.WindowState == FormWindowState.Minimized) tvWindow.WindowState = FormWindowState.Normal;
        tvWindow.FullScreen(true);
        tvWindow.Activate();
        return true;
    }

    protected override void OnFormClosed(FormClosedEventArgs e) {
        if (guestWindow != null && !guestWindow.IsDisposed) guestWindow.Close();
        if (tvWindow != null && !tvWindow.IsDisposed) tvWindow.Close();
        base.OnFormClosed(e);
    }

    void WatchServer() {
        try {
            string command;
            while ((command = Console.ReadLine()) != null) {
                if (command == "show") BeginInvoke((Action)delegate {
                    if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                    Activate();
                });
            }
        } catch (IOException) {
        } catch (InvalidOperationException) { return; }
        try { BeginInvoke((Action)Close); } catch (InvalidOperationException) {}
    }

    void FullScreen(bool enter) {
        if (enter == (FormBorderStyle == FormBorderStyle.None)) return;
        if (enter) {
            previousState = WindowState;
            previousBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            var monitor = Screen.FromControl(this);
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = monitor.Bounds;
        } else {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = previousBounds;
            WindowState = previousState;
        }
    }

    // Keep the existing “Party beitreten” flow for other private LAN hosts.
    bool Allowed(string address) {
        if (television) return address == home.AbsoluteUri;
        Uri uri;
        IPAddress ip;
        if (!Uri.TryCreate(address, UriKind.Absolute, out uri) || uri.Scheme != "http" ||
            uri.UserInfo.Length != 0 || uri.AbsolutePath != "/") return false;
        if (uri.Host == home.Host) return uri.Port == home.Port;
        if (guest || !IPAddress.TryParse(uri.Host,out ip)) return false;
        var a = ip.GetAddressBytes();
        return a.Length == 4 && (a[0] == 10 || a[0] == 192 && a[1] == 168 ||
            a[0] == 172 && a[1] >= 16 && a[1] <= 31 || a[0] == 169 && a[1] == 254);
    }

    int loginRequest;
    void OpenDashboard(string url) {
        if (url != "https://letsencrypt.org/repository/" && !System.Text.RegularExpressions.Regex.IsMatch(url ?? "",
            @"\Ahttps://landash\.dg-media\.com/\?login#lancade=[a-f0-9]{32}\z")) return;
        try {
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url) { UseShellExecute = true });
        } catch (System.ComponentModel.Win32Exception) {
            MessageBox.Show(this, "Browser konnte nicht starten. Bitte die Gästeadresse im Browser öffnen.", "LANcade");
        }
    }

    // The click precedes the server's one-time login URL. Only a user-initiated
    // request can arm this short wait. Closing the dialog or navigating cancels it.
    async void WaitForDashboard(int request) {
        try {
            for (int i = 0; i < 50; i++) {
                await System.Threading.Tasks.Task.Delay(150);
                if (IsDisposed || request != loginRequest) return;
                string result = await view.CoreWebView2.ExecuteScriptAsync(
                    "document.querySelector('#dashboardDialog[open][data-login]') ? document.getElementById('loginBrowser').getAttribute('href') || '' : null");
                if (IsDisposed || request != loginRequest || result == "null") return;
                if (result == "\"\"") continue;
                OpenDashboard(result.Trim('"'));
                return;
            }
        } catch (InvalidOperationException) {}
          catch (COMException) {}
    }

    async void Start(object sender, EventArgs args) {
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
        if (!guest && !television) new Thread(WatchServer) { IsBackground = true }.Start();
        try {
            // WebView2 permits setting the loader path only before the first environment.
            if (!guest && !television) CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var web = view.CoreWebView2;
            web.Settings.IsStatusBarEnabled = false;
            web.Settings.AreHostObjectsAllowed = false;
            web.Settings.IsWebMessageEnabled = false;
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.Settings.IsZoomControlEnabled = false;
            web.NavigationStarting += (s,e) => { loginRequest++; ReleaseMouse(); if (!Allowed(e.Uri)) e.Cancel = true; };
            web.NewWindowRequested += (s,e) => {
                e.Handled = true;
                if (television || !e.IsUserInitiated) return;
                loginRequest++;
                if (!guest && view.Source != null && view.Source.GetLeftPart(UriPartial.Authority) ==
                    home.GetLeftPart(UriPartial.Authority) && ShowTV(e.Uri)) return;
                if (!guest && view.Source != null && view.Source.Authority == home.Authority &&
                    e.Uri == home.AbsoluteUri + "#lancade-guest") {
                    ShowGuest();
                    return;
                }
                if (view.Source != null && e.Uri == view.Source.GetLeftPart(UriPartial.Authority) + "/#lancade-login")
                    WaitForDashboard(loginRequest);
                else OpenDashboard(e.Uri);
            };
            web.DownloadStarting += (s,e) => { e.Cancel = true; };
            if (television) {
                web.Settings.AreBrowserAcceleratorKeysEnabled = false;
                web.Settings.UserAgent += " LANcadeTV/1";
                view.KeyDown += (s,e) => {
                    if (e.KeyCode == Keys.Escape || e.KeyCode == Keys.F11) {
                        e.Handled = true;
                        FullScreen(e.KeyCode == Keys.F11 && FormBorderStyle != FormBorderStyle.None);
                    }
                };
                web.NavigationCompleted += (s,e) => {
                    if (IsDisposed || e.IsSuccess || e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                    FullScreen(false);
                    MessageBox.Show(this, "TV nicht erreichbar. Prüfe den Host und die TV-Freigabe.", "LANcade TV");
                    Close();
                };
                web.Navigate(home.AbsoluteUri);
                return;
            }
            web.ContainsFullScreenElementChanged += (s,e) => FullScreen(web.ContainsFullScreenElement);
            web.DocumentTitleChanged += (s,e) => {
                if (guest) {
                    Text = AppTitle + " · Gast am selben PC";
                } else if (view.Source != null && view.Source.Host != home.Host) {
                    Text = AppTitle + " · Gast bei " + view.Source.Authority + "  ·  Eigene Party mit Alt+Pos1";
                } else {
                    Text = web.DocumentTitle == "LANcade · Party-Lobby" ? AppTitle + " · Party-Lobby" : web.DocumentTitle;
                }
            };
            view.KeyDown += (s,e) => {
                if (e.KeyCode == Keys.Escape || e.KeyCode == Keys.F2) ReleaseMouse();
                if (e.Alt && e.KeyCode == Keys.Home) { e.Handled = true; web.Navigate(home.AbsoluteUri); }
            };
            await web.AddScriptToExecuteOnDocumentCreatedAsync(
                "if (window === top) window.LANcadeWindow = true;" +
                "if (window === top && location.origin === '" + home.GetLeftPart(UriPartial.Authority) +
                "') window.LANcadeDesktop = " + (guest ? "false" : "true") + ";");
            if (!IsDisposed) { mouseTimer.Start(); web.Navigate(home.AbsoluteUri); }
        } catch (Exception ex) {
            if (IsDisposed) return;
            if (!guest && !television) Environment.ExitCode = 1;
            MessageBox.Show(this, "Das Spielfenster konnte nicht starten. Bitte prüfe die Microsoft Edge WebView2-Laufzeit.\n\n" +
                ex.Message, "LANcade", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
