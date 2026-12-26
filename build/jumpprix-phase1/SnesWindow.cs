using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using Ptr = System.IntPtr;

// SDL 3.4 on Windows x64. The reference mode shares only SDL with the
// native build. No game-specific code, patches or save states intervene.
static class SnesWindow {
    [StructLayout(LayoutKind.Sequential)] struct Spec { public int format, channels, freq; }
    [StructLayout(LayoutKind.Explicit, Size=128)] struct Event {
        [FieldOffset(0)] public uint type;
        [FieldOffset(16)] public uint device;
    }
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_Init(uint flags);
    [DllImport("SDL3")] static extern void SDL_Quit();
    [DllImport("SDL3")] static extern Ptr SDL_GetError();
    [DllImport("SDL3")] static extern Ptr SDL_CreateWindow(string title,int w,int h,ulong flags);
    [DllImport("SDL3")] static extern Ptr SDL_CreateRenderer(Ptr window,Ptr driver);
    [DllImport("SDL3")] static extern Ptr SDL_CreateTexture(Ptr renderer,uint format,int access,int width,int height);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_SetTextureScaleMode(Ptr texture,int mode);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_SetRenderLogicalPresentation(Ptr renderer,int w,int h,int mode);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_UpdateTexture(Ptr texture,Ptr rect,byte[] pixels,int pitch);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_RenderClear(Ptr renderer);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_RenderTexture(Ptr renderer,Ptr texture,Ptr src,Ptr dst);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_RenderPresent(Ptr renderer);
    [DllImport("SDL3")] static extern void SDL_DestroyRenderer(Ptr renderer);
    [DllImport("SDL3")] static extern void SDL_DestroyTexture(Ptr texture);
    [DllImport("SDL3")] static extern void SDL_DestroyWindow(Ptr window);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_SetWindowFullscreen(Ptr window,byte enabled);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_SetWindowMinimumSize(Ptr window,int w,int h);
    [DllImport("SDL3")] static extern Ptr SDL_OpenAudioDeviceStream(uint device,ref Spec spec,Ptr cb,Ptr data);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_ResumeAudioStreamDevice(Ptr stream);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_PutAudioStreamData(Ptr stream,byte[] data,int len);
    [DllImport("SDL3")] static extern int SDL_GetAudioStreamQueued(Ptr stream);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_ClearAudioStream(Ptr stream);
    [DllImport("SDL3")] static extern void SDL_DestroyAudioStream(Ptr stream);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_PollEvent(out Event ev);
    [DllImport("SDL3")] static extern Ptr SDL_GetKeyboardState(out int length);
    [DllImport("SDL3")] static extern Ptr SDL_OpenGamepad(uint id);
    [DllImport("SDL3")] static extern void SDL_CloseGamepad(Ptr pad);
    [DllImport("SDL3")] [return: MarshalAs(UnmanagedType.I1)] static extern bool SDL_GetGamepadButton(Ptr pad,int button);
    [DllImport("SDL3")] static extern short SDL_GetGamepadAxis(Ptr pad,int axis);
    [DllImport("SDL3")] static extern void SDL_DelayPrecise(ulong ns);
    static void Check(bool ok) {
        if (!ok) throw new InvalidOperationException(Marshal.PtrToStringAnsi(SDL_GetError()));
    }

    // SDL physical scancodes and controller buttons in libretro order:
    // B Y Select Start Up Down Left Right A X L R.
    static readonly int[] keys = {29,4,229,40,82,81,80,79,27,22,6,25};
    static readonly int[] buttons = {0,2,4,6,11,12,13,14,1,3,9,10};
    static int ReadPad(Ptr pad, Ptr keyboard) {
        int mask = 0;
        for (int i = 0; i < keys.Length; i++)
            if ((keyboard != Ptr.Zero && Marshal.ReadByte(keyboard, keys[i]) != 0) ||
                (pad != Ptr.Zero && SDL_GetGamepadButton(pad,buttons[i]))) mask |= 1 << i;
        if (pad != Ptr.Zero) {
            short x = SDL_GetGamepadAxis(pad,0), y = SDL_GetGamepadAxis(pad,1);
            if (x < -12000) mask |= 64;
            if (x > 12000) mask |= 128;
            if (y < -12000) mask |= 16;
            if (y > 12000) mask |= 32;
        }
        if ((mask & 48) == 48) mask &= ~48;
        if ((mask & 192) == 192) mask &= ~192;
        return mask;
    }

    static Dictionary<int,int> Script(string path) {
        var names = "B Y SELECT START UP DOWN LEFT RIGHT A X L R".Split(' ');
        var steps = new Dictionary<int,int>();
        foreach (var line in File.ReadAllLines(path)) {
            var fields = line.Split(' ');
            int mask = 0;
            if (fields[1] != "-") foreach (string key in fields[1].Split('+')) {
                int bit = Array.IndexOf(names,key);
                if (bit < 0) throw new InvalidDataException(key);
                mask |= 1 << bit;
            }
            steps.Add(int.Parse(fields[0]),mask);
        }
        return steps;
    }

    public static void Run(string rom, string dir, string script, int limit) {
        bool test = script != null;
        var steps = test ? Script(script) : null;
        bool unattended = limit > 0;
        if (unattended) {
            Environment.SetEnvironmentVariable("SDL_VIDEO_DRIVER","dummy");
            Environment.SetEnvironmentVariable("SDL_AUDIO_DRIVER","dummy");
        }
        Ptr window = Ptr.Zero, renderer = Ptr.Zero, texture = Ptr.Zero, stream = Ptr.Zero;
        var controllers = new Dictionary<uint,Ptr>();
        Check(SDL_Init(0x20 | 0x10 | 0x2000)); // video, audio, gamepad
        try {
            window = SDL_CreateWindow("Jump Prix - Super Mario World (USA) - SNES",
                test ? 256 : 768, test ? 224 : 672, unattended ? 8UL : 32UL);
            Check(window != Ptr.Zero);
            Check(SDL_SetWindowMinimumSize(window,256,224));
            renderer = SDL_CreateRenderer(window,Ptr.Zero);
            Check(renderer != Ptr.Zero);
            Check(SDL_SetRenderLogicalPresentation(renderer,256,224,4)); // integer
            texture = SDL_CreateTexture(renderer,0x15151002,1,256,224); // RGB565, streaming
            Check(texture != Ptr.Zero);
            Check(SDL_SetTextureScaleMode(texture,0)); // nearest
            using (var cart = new Cartridge(rom,dir))
            using (var videoHash = test ? SHA256.Create() : null)
            using (var fieldHash = test ? SHA256.Create() : null)
            using (var fields = test ? File.Create(Path.Combine(dir,"fields.bin")) : null)
            using (var trace = test ? File.Create(Path.Combine(dir,"frames.rgb565")) : null)
            using (var pcm = test ? File.Create(Path.Combine(dir,"audio.s16")) : null) {
                var format = new Spec {format=0x8010, channels=2, freq=cart.rate};
                stream = SDL_OpenAudioDeviceStream(uint.MaxValue,ref format,Ptr.Zero,Ptr.Zero);
                Check(stream != Ptr.Zero);
                // Queue two fields before playback to absorb scheduler jitter.
                var timer = Stopwatch.StartNew();
                double next = 0;
                bool focused = true, altEnter = false, reset = false, fullscreen = false;
                Ptr[] pads = new Ptr[2];
                for (int frame = 1; !unattended || frame <= limit;) {
                    Event ev;
                    while (SDL_PollEvent(out ev)) {
                        switch (ev.type) {
                        case 0x100: case 0x210: return;
                        case 0x20e: focused = true; break;
                        case 0x20f: focused = false; SDL_ClearAudioStream(stream); break;
                        case 0x653:
                            if (!controllers.ContainsKey(ev.device)) {
                                var handle = SDL_OpenGamepad(ev.device);
                                if (handle != Ptr.Zero) controllers.Add(ev.device,handle);
                            }
                            break;
                        case 0x654:
                            if (controllers.ContainsKey(ev.device)) {
                                SDL_CloseGamepad(controllers[ev.device]);
                                controllers.Remove(ev.device);
                            }
                            break;
                        }
                    }
                    if (test) {
                        int mask;
                        if (steps.TryGetValue(frame,out mask)) cart.pads[0] = mask;
                    } else {
                        if (!focused && !unattended) { Thread.Sleep(20); next = timer.Elapsed.TotalSeconds; continue; }
                        double now = timer.Elapsed.TotalSeconds;
                        if (next > now) SDL_DelayPrecise((ulong)((next-now)*1e9));
                        if (now > next + .08) next = now;
                        next += 1.0 / cart.fps;
                        int length;
                        Ptr keyboard = SDL_GetKeyboardState(out length);
                        Check(length > 230);
                        bool toggle = Marshal.ReadByte(keyboard,226)!=0 && Marshal.ReadByte(keyboard,40)!=0;
                        if (toggle && !altEnter) {
                            fullscreen = !fullscreen;
                            Check(SDL_SetWindowFullscreen(window,(byte)(fullscreen ? 1 : 0)));
                        }
                        altEnter = toggle;
                        bool ctrlR = Marshal.ReadByte(keyboard,224)!=0 && Marshal.ReadByte(keyboard,21)!=0;
                        if (ctrlR && !reset) Cartridge.retro_reset();
                        reset = ctrlR;
                        int i = 0;
                        Array.Clear(pads,0,2);
                        foreach (var handle in controllers.Values) { pads[i++] = handle; if (i == 2) break; }
                        cart.pads[0] = ReadPad(pads[0],keyboard);
                        if (toggle) cart.pads[0] &= ~8;
                        cart.pads[1] = ReadPad(pads[1],Ptr.Zero);
                    }
                    cart.audio.SetLength(0);
                    Cartridge.retro_run();
                    if (cart.error != null) throw new InvalidDataException(cart.error);
                    int n = (int)cart.audio.Length;
                    if (test) {
                        videoHash.TransformBlock(cart.pixels,0,cart.pixels.Length,null,0);
                        fields.Write(fieldHash.ComputeHash(cart.pixels),0,32);
                        if ((frame-1)%25 == 0) trace.Write(cart.pixels,0,cart.pixels.Length);
                        pcm.Write(cart.audio.GetBuffer(),0,n);
                        SDL_ClearAudioStream(stream);
                    }
                    if (n > 0) Check(SDL_PutAudioStreamData(stream,cart.audio.GetBuffer(),n));
                    if (frame == 2) Check(SDL_ResumeAudioStreamDevice(stream));
                    // Bound drift between the NTSC clock and the audio device.
                    if (!test && SDL_GetAudioStreamQueued(stream) > cart.rate * 4 / 12)
                        next += .001;
                    Check(SDL_UpdateTexture(texture,Ptr.Zero,cart.pixels,512));
                    Check(SDL_RenderClear(renderer));
                    Check(SDL_RenderTexture(renderer,texture,Ptr.Zero,Ptr.Zero));
                    Check(SDL_RenderPresent(renderer));
                    if (frame % 120 == 0) cart.FlushSave();
                    frame++;
                }
                if (test) {
                    videoHash.TransformFinalBlock(new byte[0],0,0);
                    File.WriteAllText(Path.Combine(dir,"video.sha256"),
                        BitConverter.ToString(videoHash.Hash).Replace("-","").ToLowerInvariant());
                }
            }
        } finally {
            foreach (var handle in controllers.Values) SDL_CloseGamepad(handle);
            if (stream != Ptr.Zero) SDL_DestroyAudioStream(stream);
            if (texture != Ptr.Zero) SDL_DestroyTexture(texture);
            if (renderer != Ptr.Zero) SDL_DestroyRenderer(renderer);
            if (window != Ptr.Zero) SDL_DestroyWindow(window);
            SDL_Quit();
        }
    }
}
