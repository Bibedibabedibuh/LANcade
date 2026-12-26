using System;
using System.IO;
using System.Runtime.InteropServices;

// One process per seat. No local save file, shared emulator globals or
// network listeners. Only the parent can submit a controller word.
static class World {
    const int MapBytes = 115; // 96 level tiles, 15 event bytes, four switches
    static byte[] pending;
    static int Read(IntPtr ram,int offset) { return Marshal.ReadByte(ram,offset); }
    static void Boot(Cartridge core,IntPtr ram) {
        // Original NTSC new game sequence, slot A, single player, dismiss intro.
        for(int frame=1; frame<=1990; frame++) {
            core.pads[0] = frame>=440 && frame<443 || frame>=550 && frame<552 ||
                frame>=740 && frame<742 ? 8 : frame>=1750 && frame<1754 ? 1 : 0;
            Step(core);
        }
        if (Read(ram,0x100)!=14 || Read(ram,0x13d9)!=3) throw new InvalidDataException("Overworld");
    }
    static void Step(Cartridge core) {
        core.audio.SetLength(0);
        Cartridge.retro_run();
        if (core.error!=null) throw new InvalidDataException(core.error);
    }

    // Merge only while the map is idle. Checkpoints, player position,
    // inventory, switches inside a level and active sprites stay private.
    static void Merge(IntPtr ram) {
        if(pending==null || Read(ram,0x100)!=14 || Read(ram,0x13d9)!=3) return;
        bool changed=false;
        for(int i=0;i<MapBytes;i++) {
            int addr=i<111 ? 0x1ea2+i : 0x1f27+i-111;
            int bits=pending[i] & (i<96 ? 0x8f : 255);
            int before=Read(ram,addr);
            if ((before|bits)==before) continue;
            Marshal.WriteByte(ram,addr,(byte)(before|bits));
            // Walking back can add direction bits without new graphics.
            if (i>=96 || (bits & ~before & 0x80)!=0) changed=true;
        }
        int exits=0;
        for(int i=0;i<15;i++) {
            int b=Read(ram,0x1f02+i);
            while(b!=0) { exits++; b&=b-1; }
        }
        if (changed) {
            Marshal.WriteByte(ram,0x1f2e,(byte)exits);
            // Rebuild layers and paths through the game's own overworld load.
            Marshal.WriteByte(ram,0x100,11);
        }
        pending=null;
    }

    static readonly int[] fields={
        0x100,0x13d9,0x1f11,0x13bf,0xce,0xcf,0xd0,0x19,
        0x94,0x95,0x96,0x97,0x1a,0x1b,0x1c,0x1d,
        0x1f17,0x1f18,0x1f19,0x1f1a,0xdbf,0xdbe,0xdc2,0x187a,
        0x1490,0x18d2,0x1420,0x76,0x72,0x13db,0x1df9,0x1f2e,
        0x1493,0x71,0x18e4,0x1434,0x7d,0x1407,0x13d4,0x14a3
    };
    public static void Main(string[] args) {
        using(var input=new BinaryReader(Console.OpenStandardInput()))
        using(var output=new BinaryWriter(Console.OpenStandardOutput()))
        using(var core=new Cartridge(args[0],null)) {
            var ram=core.WorkRam;
            byte[] data=new byte[40+MapBytes+24];
            Boot(core,ram);
            for(;;) {
                int word;
                try { word=input.ReadUInt16(); } catch(EndOfStreamException) { return; }
                if ((word&0x4000)!=0) {
                    pending=input.ReadBytes(MapBytes);
                    if(pending.Length!=MapBytes)return;
                }
                Merge(ram);
                core.pads[0]=word&4095;
                Step(core);
                for(int i=0;i<fields.Length;i++) data[i]=(byte)Read(ram,fields[i]);
                Marshal.Copy(IntPtr.Add(ram,0x1ea2),data,40,111);
                Marshal.Copy(IntPtr.Add(ram,0x1f27),data,151,4);
                Marshal.Copy(IntPtr.Add(ram,0x9e),data,155,12);
                Marshal.Copy(IntPtr.Add(ram,0x14c8),data,167,12);
                output.Write(0x314d5753); // SWM1, resync after libretro startup log
                output.Write(core.rate);
                output.Write((int)core.audio.Length);
                output.Write(data);
                output.Write(core.audio.GetBuffer(),0,(int)core.audio.Length);
                output.Write(core.pixels);
                output.Flush();
            }
        }
    }
}
