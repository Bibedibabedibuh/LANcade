using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows.Forms;

// The original game runs in its own process. Neither the ROM nor SRAM is
// an application asset. Verification uses a separate, disposable profile.
static class JumpPrix {
    const string Title = "Jump Prix · Super Mario World";
    static readonly string DefaultRom = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\..\..\Privatarchiv\Quellen\Super Mario World (USA).sfc"));
    const string RomHash = "0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b";
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Core = Path.Combine(Root, "windows");
    static readonly string Engine = Path.Combine(Core, "SuperMarioWorldSNESRecomp.exe");
    [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr LoadLibraryEx(string path, IntPtr file, uint flags);
    static void Load(string name) {
        // Resolve private dependencies alongside the verified library.
        if (LoadLibraryEx(Path.Combine(Core,name), IntPtr.Zero, 0x900) == IntPtr.Zero)
            throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
    }

    static void Check(string file, string sha256) {
        using (var stream = File.OpenRead(file))
        using (var hash = SHA256.Create()) {
            string digest = BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", "");
            if (!digest.Equals(sha256, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Unerwartete Datei: " + file +
                    (sha256 == RomHash ? "\nBenötigt wird die unveränderte US-Version von Super Mario World (512 KiB, ohne Kopierheader)." : "\nBitte den Phase-1-Build erneut ausführen."));
        }
    }

    static string ChooseRom(string file) {
        if (file != null) return Path.GetFullPath(file);
        string cached = Path.Combine(Root, "rom-path.txt");
        if (File.Exists(cached)) {
            string path = File.ReadAllText(cached).Trim();
            if (File.Exists(path)) return path;
        }
        if (File.Exists(DefaultRom)) return DefaultRom;
        using (var picker = new OpenFileDialog()) {
            picker.Title = "Super Mario World · US-Cartridge auswählen";
            picker.Filter = "SNES-ROM (*.sfc, *.smc)|*.sfc;*.smc";
            if (picker.ShowDialog() != DialogResult.OK) return null;
            Check(picker.FileName, RomHash);
            File.WriteAllText(cached, picker.FileName);
            return picker.FileName;
        }
    }

    static void Profile(string dir) {
        Directory.CreateDirectory(dir);
        File.Copy(Path.Combine(Root, "original.ini"), Path.Combine(dir, "config.ini"), true);
        string catalog = Path.Combine(dir, "mods", "preloaded");
        string packages = Path.Combine(Core, "mods", "preloaded", "packages");
        foreach (var src in Directory.GetFiles(packages, "*", SearchOption.AllDirectories)) {
            string dest = Path.Combine(catalog, "packages", src.Substring(packages.Length + 1));
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            File.Copy(src, dest, true);
        }
        File.Copy(Path.Combine(Root, "original.toml"), Path.Combine(catalog, "state.toml"), true);
    }

    static string Quote(string path) { return "\"" + path + "\""; }

    [STAThread]
    static int Main(string[] args) {
        bool test = args.Length > 0 && args[0] == "--test";
        try {
            if (test ? args.Length != 5 && args.Length != 6 : args.Length > 1)
                throw new ArgumentException("Jump Prix.exe [ROM]");
            string rom = ChooseRom(test ? args[1] : args.Length == 1 ? args[0] : null);
            if (rom == null) return 0;
            Check(rom, RomHash);
            Check(Path.Combine(Core, "SDL3.dll"), "66cff64040b4e9eb22d2aa209a8cb0e9c0aa3cb17befabcdbfee5d2cc481f78b");
            Check(Path.Combine(Core, "libiconv-2.dll"), "ff31fa811f9c07cc7fdaa68c9e8bca3a7b4fdf6e0a079a58175ea58ba139c7ae");
#if SNES
            string profile = "SNES";
            Check(Path.Combine(Core,"snes9x_libretro.dll"), "06c1f39b267764f5edb17470f792d74881e2486c14cb1ebe2b45146fd02730ab");
            Load("SDL3.dll");
            Load("snes9x_libretro.dll");
#else
            string profile = "Spiel";
            Check(Engine, "138a4012992d07c603b41ae13f8d274d8914d62f88e8f8d61f5619abf88342b4");
#endif
            int frames = test ? int.Parse(args[4]) : 0;
            if (test && (frames < 1 || frames > 36000)) throw new ArgumentOutOfRangeException("frames");
            string dir = test ? Path.GetFullPath(args[2]) : Path.Combine(Root, profile);
            if (test && Directory.Exists(dir))
                throw new IOException("Der Test braucht einen neuen Profilordner.");
            Directory.CreateDirectory(dir);
            using (var guard = new FileStream(Path.Combine(dir,"session.lock"), FileMode.OpenOrCreate,
                                               FileAccess.Write, FileShare.None)) {
                if (test && args.Length == 6) {
                    if (new FileInfo(args[5]).Length != 2048) throw new InvalidDataException("SRAM");
                    string saves = profile == "Spiel" ? Path.Combine(dir, "saves") : dir;
                    Directory.CreateDirectory(saves);
                    File.Copy(args[5], Path.Combine(saves,"save.srm"));
                }
#if SNES
                SnesWindow.Run(rom, dir, test && args[3] != "--realtime" ? args[3] : null, frames);
#else
                Profile(dir);
                var start = new ProcessStartInfo(Engine) {
                    UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = dir,
                    Arguments = "--no-launcher --rom " + Quote(rom) + " --config " + Quote(Path.Combine(dir,"config.ini"))
                };
                if (test) {
                    foreach (string key in new []{"SDL_VIDEODRIVER", "SDL_VIDEO_DRIVER", "SDL_AUDIODRIVER", "SDL_AUDIO_DRIVER"})
                        start.EnvironmentVariables[key] = "dummy";
                    start.EnvironmentVariables["SNESRECOMP_NO_DIALOGS"] = "1";
                    start.Arguments += " --input-script " + Quote(Path.GetFullPath(args[3])) +
                        " --capture-size 256x224 --capture-out " + Quote(Path.Combine(dir,"frames")) +
                        " --capture-every 25 --capture-wav " + Quote(Path.Combine(dir,"audio.wav")) +
                        " --exit-at-frame " + frames;
                }
                using (var game = Process.Start(start)) {
                    game.WaitForExit();
                    if (game.ExitCode != 0) throw new Exception("Die Recompilation wurde mit Fehler " +
                        game.ExitCode + " beendet.\nDetails im Profil unter " + dir);
                }
#endif
            }
            return 0;
        } catch (Exception ex) {
            if (test) Console.Error.WriteLine(ex.ToString());
            else MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
