using System;
using System.IO;
using System.Runtime.InteropServices;

// Minimal libretro frontend. SMW uses joypads, 256 x 224 RGB565 and SRAM.
// One call to retro_run advances exactly one video field.
sealed class Cartridge : IDisposable {
    const string Lib = "snes9x_libretro.dll";
    [StructLayout(LayoutKind.Sequential)] struct Game {
        public IntPtr path, data;
        public UIntPtr size;
        public IntPtr meta;
    }
    [StructLayout(LayoutKind.Sequential)] struct AV {
        public uint width, height, maxWidth, maxHeight;
        public float aspect;
        public double fps, rate;
    }
    [return: MarshalAs(UnmanagedType.I1)]
    delegate bool EnvironmentCallback(uint cmd, IntPtr data);
    delegate void Video(IntPtr data, uint width, uint height, UIntPtr pitch);
    delegate void Audio(short l, short r);
    delegate UIntPtr Batch(IntPtr data, UIntPtr frames);
    delegate void Poll();
    delegate short Input(uint port, uint device, uint index, uint button);
    [DllImport(Lib)] static extern void retro_set_environment(EnvironmentCallback cb);
    [DllImport(Lib)] static extern void retro_set_video_refresh(Video cb);
    [DllImport(Lib)] static extern void retro_set_audio_sample(Audio cb);
    [DllImport(Lib)] static extern void retro_set_audio_sample_batch(Batch cb);
    [DllImport(Lib)] static extern void retro_set_input_poll(Poll cb);
    [DllImport(Lib)] static extern void retro_set_input_state(Input cb);
    [DllImport(Lib)] static extern void retro_init();
    [DllImport(Lib)] static extern void retro_deinit();
    [DllImport(Lib)] static extern void retro_unload_game();
    [DllImport(Lib)] [return: MarshalAs(UnmanagedType.I1)] static extern bool retro_load_game(ref Game game);
    [DllImport(Lib)] static extern void retro_get_system_av_info(out AV info);
    [DllImport(Lib)] static extern void retro_set_controller_port_device(uint port, uint device);
    [DllImport(Lib)] static extern IntPtr retro_get_memory_data(uint id);
    [DllImport(Lib)] static extern UIntPtr retro_get_memory_size(uint id);
    public IntPtr WorkRam {
        get {
            if (retro_get_memory_size(2).ToUInt64()!=131072) throw new InvalidDataException("WRAM");
            return retro_get_memory_data(2);
        }
    }
    [DllImport(Lib)] public static extern void retro_run();
    [DllImport(Lib)] public static extern void retro_reset();

    readonly Delegate[] keepAlive;
    readonly string save;
    readonly IntPtr directory;
    readonly GCHandle image;
    byte[] stored;
    bool loaded, ready;
    public readonly int[] pads = new int[2];
    public readonly byte[] pixels = new byte[256 * 224 * 2];
    public readonly MemoryStream audio = new MemoryStream(8192);
    public readonly double fps;
    public readonly int rate;
    public string error;

    bool Configure(uint cmd, IntPtr data) {
        if (cmd == 9 || cmd == 31) { Marshal.WriteIntPtr(data, directory); return true; }
        return cmd == 10 && Marshal.ReadInt32(data) == 2;
    }
    void Refresh(IntPtr data, uint w, uint h, UIntPtr pitch) {
        if (data == IntPtr.Zero) return;
        if (w != 256 || h != 224 || pitch.ToUInt64() < 512) {
            error = "Unerwartetes SNES-Bildformat."; return;
        }
        for (int row = 0; row < 224; row++)
            Marshal.Copy(IntPtr.Add(data, row * (int)pitch), pixels, row * 512, 512);
    }
    void Sample(short left, short right) {
        audio.WriteByte((byte)left); audio.WriteByte((byte)(left >> 8));
        audio.WriteByte((byte)right); audio.WriteByte((byte)(right >> 8));
    }
    UIntPtr Samples(IntPtr data, UIntPtr frames) {
        int start = (int)audio.Length, bytes = (int)frames * 4;
        audio.SetLength(start + bytes);
        Marshal.Copy(data, audio.GetBuffer(), start, bytes);
        audio.Position = audio.Length;
        return frames;
    }
    short ReadPad(uint port, uint device, uint index, uint button) {
        return (short)(port < 2 && device == 1 && button < 12 ? (pads[port] >> (int)button) & 1 : 0);
    }
    public Cartridge(string rom, string dir) {
        save = dir == null ? null : Path.Combine(dir, "save.srm");
        directory = Marshal.StringToHGlobalAnsi(dir ?? AppDomain.CurrentDomain.BaseDirectory);
        var bytes = File.ReadAllBytes(rom);
        image = GCHandle.Alloc(bytes, GCHandleType.Pinned);
        keepAlive = new Delegate[] { new EnvironmentCallback(Configure), new Video(Refresh),
            new Audio(Sample), new Batch(Samples), new Poll(delegate {}), new Input(ReadPad) };
        retro_set_environment((EnvironmentCallback)keepAlive[0]);
        retro_set_video_refresh((Video)keepAlive[1]);
        retro_set_audio_sample((Audio)keepAlive[2]);
        retro_set_audio_sample_batch((Batch)keepAlive[3]);
        retro_set_input_poll((Poll)keepAlive[4]);
        retro_set_input_state((Input)keepAlive[5]);
        retro_init();
        try {
            var game = new Game { data = image.AddrOfPinnedObject(), size = (UIntPtr)bytes.Length };
            loaded = retro_load_game(ref game);
            if (!loaded) throw new InvalidDataException("Cartridge konnte nicht geladen werden.");
            AV av;
            retro_get_system_av_info(out av);
            fps = av.fps; rate = (int)Math.Round(av.rate);
            if (fps < 60 || fps > 61 || rate < 30000 || rate > 49000 ||
                retro_get_memory_size(0).ToUInt64() != 2048 || retro_get_memory_data(0) == IntPtr.Zero)
                throw new InvalidDataException("Unerwartete SNES-Konfiguration.");
            for (uint port = 0; port < 2; port++) retro_set_controller_port_device(port, 1);
            if (save != null && File.Exists(save)) {
                stored = File.ReadAllBytes(save);
                if (stored.Length != 2048) throw new InvalidDataException("Ungültiger Spielstand. Datei unverändert: " + save);
                Marshal.Copy(stored, 0, retro_get_memory_data(0), stored.Length);
            }
            ready = save != null;
        } catch { Dispose(); throw; }
    }
    public void FlushSave() {
        var current = new byte[2048];
        Marshal.Copy(retro_get_memory_data(0), current, 0, current.Length);
        if (stored != null && System.Linq.Enumerable.SequenceEqual(stored, current)) return;
        File.WriteAllBytes(save + ".tmp", current);
        if (File.Exists(save)) File.Replace(save + ".tmp", save, save + ".bak");
        else File.Move(save + ".tmp", save);
        stored = current;
    }
    public void Dispose() {
        try { if (ready) FlushSave(); }
        finally {
            if (loaded) retro_unload_game();
            retro_deinit();
            image.Free();
            Marshal.FreeHGlobal(directory);
            audio.Dispose();
            GC.KeepAlive(keepAlive);
        }
    }
}
