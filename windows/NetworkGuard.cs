// Windows Filtering Platform. One private, dynamic sublayer and one atomic
// transaction. No persistent firewall rules and no changes to network profiles.
// An exception is a soft permit in our sublayer only, never a firewall override.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;

[assembly: DefaultDllImportSearchPaths(DllImportSearchPath.System32)]

internal sealed class NetworkGuard : IDisposable {
    // FWPM_* definitions in the Windows SDK (fwpmu.h, fwpmtypes.h, fwptypes.h).
    internal static readonly Guid In4 = new Guid("5926dfc8-e3cf-4426-a283-dc393f5d0f9d");
    internal static readonly Guid In6 = new Guid("634a869f-fc23-4b90-b0c1-bf620a36ae6f");
    internal static readonly Guid Out4 = new Guid("09e61aea-d214-46e2-9b21-b26b0b2f28c8");
    internal static readonly Guid Out6 = new Guid("e1735bde-013f-4655-b351-a49e15762df0");
    internal static readonly Guid Forward4 = new Guid("a82acc24-4ee1-4ee1-b465-fd1d25cb10a4");
    internal static readonly Guid Forward6 = new Guid("7b964818-19c7-493a-b71f-832c3684d28c");
    internal static readonly Guid Accept4 = new Guid("e1cd9fe7-f4b5-4273-96c0-592e487b8650");
    internal static readonly Guid Accept6 = new Guid("a3b42c97-9f04-4672-b87e-cee9c483257f");
    internal static readonly Guid Local = new Guid("4cd62a49-59c3-4969-b7f3-bda5d32890a4");
    internal static readonly Guid Arrival = new Guid("618a9b6d-386b-4136-ad6e-b51587cfb1cd");
    internal static readonly Guid Source = new Guid("2311334d-c92d-45bf-9496-edf447820e2d");
    internal static readonly Guid Destination = new Guid("35cf6522-4139-45ee-a0d5-67b80949d879");
    internal static readonly Guid Protocol = new Guid("3971ef2b-623e-4f9a-8cb1-6e79b806b9a7");
    internal static readonly Guid LocalPort = new Guid("0c1ba1af-5765-453f-af22-a8f791ac775b");
    internal static readonly Guid RemotePort = new Guid("c35a604d-d22b-4e1a-91b4-68f674ee674b");
    internal static readonly Guid Application = new Guid("d78e1e87-8644-4ea5-9437-d809ecefc971");

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Display { public string name, description; }
    [StructLayout(LayoutKind.Sequential)]
    struct Session {
        public Guid key; public Display display; public uint flags, timeout, pid;
        public IntPtr sid, user; public int kernelMode;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Blob { public uint size; public IntPtr data; }
    [StructLayout(LayoutKind.Sequential)]
    struct Sublayer {
        public Guid key; public Display display; public uint flags; public IntPtr provider;
        public Blob data; public ushort weight;
    }
    [StructLayout(LayoutKind.Sequential)]
    internal struct Value {
        public uint type; public IntPtr data;
        public Value(uint t, IntPtr d) { type=t; data=d; }
    }
    [StructLayout(LayoutKind.Sequential)]
    internal struct Condition {
        public Guid field; public uint match; public Value value;
        public Condition(Guid f, uint t, IntPtr d) { field=f; match=0; value=new Value(t,d); }
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Filter {
        public Guid key; public Display display; public uint flags; public IntPtr provider;
        public Blob data; public Guid layer, sublayer; public Value weight;
        public uint count; public IntPtr conditions; public uint action; public Guid actionKey;
        public ulong context1, context2; public IntPtr reserved; public ulong id; public Value effective;
    }

    const string Wfp="fwpuclnt.dll";
    [DllImport(Wfp)] static extern uint FwpmEngineOpen0(IntPtr server, uint auth, IntPtr identity, ref Session session, out IntPtr engine);
    [DllImport(Wfp)] static extern uint FwpmEngineClose0(IntPtr engine);
    [DllImport(Wfp)] static extern uint FwpmTransactionBegin0(IntPtr engine, uint flags);
    [DllImport(Wfp)] static extern uint FwpmTransactionCommit0(IntPtr engine);
    [DllImport(Wfp)] static extern uint FwpmSubLayerAdd0(IntPtr engine, ref Sublayer layer, IntPtr sd);
    [DllImport(Wfp)] static extern uint FwpmFilterAdd0(IntPtr engine, ref Filter filter, IntPtr sd, out ulong id);
    [DllImport(Wfp)] static extern uint FwpmFilterGetById0(IntPtr engine, ulong id, out IntPtr filter);
    [DllImport(Wfp, CharSet=CharSet.Unicode, ExactSpelling=true)] static extern uint FwpmGetAppIdFromFileName0(string path, out IntPtr blob);
    [DllImport(Wfp)] static extern void FwpmFreeMemory0(ref IntPtr ptr);
    [DllImport("iphlpapi.dll")] static extern uint ConvertInterfaceGuidToLuid(ref Guid guid, out ulong luid);
    [DllImport("iphlpapi.dll")] static extern uint ConvertInterfaceLuidToIndex(ref ulong luid, out uint index);

    readonly Guid key=Guid.NewGuid();
    readonly Dictionary<Guid,Tuple<ulong,uint>> protectedIds=new Dictionary<Guid,Tuple<ulong,uint>>();
    readonly Dictionary<ulong,Guid> filters=new Dictionary<ulong,Guid>();
    readonly Display label=new Display { name="LANcade | Party-WLAN", description="Temporärer Schutz des Spiele-PCs" };
    IntPtr engine;
    Process owner;
    static void Check(uint error) { if(error!=0) throw new InvalidOperationException("WFP "+error.ToString("X8")); }

    internal static void Layout() {
        if (IntPtr.Size!=8 || Marshal.SizeOf(typeof(Filter))!=200 ||
            Marshal.OffsetOf(typeof(Filter),"conditions").ToInt32()!=120 ||
            Marshal.OffsetOf(typeof(Filter),"context1").ToInt32()!=152 ||
            Marshal.SizeOf(typeof(Condition))!=40 || Marshal.SizeOf(typeof(Sublayer))!=72 ||
            Marshal.SizeOf(typeof(Session))!=72) throw new PlatformNotSupportedException();
    }

    internal delegate void Install(Guid layer, bool allow, params Condition[] conditions);
    // FWP_UINT64 is a pointer. FWP_UINT8/16/32 are stored in the union itself.
    internal static void Policy(Install add, ushort port, IntPtr app, IntPtr luid, uint index) {
        if(port<8787 || port>8816 || index==0 || app==IntPtr.Zero || luid==IntPtr.Zero)
            throw new InvalidOperationException();
        var nic=new Condition(Local,4,luid);
        var arrival=new Condition(Arrival,4,luid);
        var tcp=new Condition(Protocol,1,new IntPtr(6));
        var game=new Condition(LocalPort,2,new IntPtr(port));
        var udp=new Condition(Protocol,1,new IntPtr(17));
        var server=new Condition(LocalPort,2,new IntPtr(67));
        var client=new Condition(RemotePort,2,new IntPtr(68));
        foreach(Guid layer in new[]{In4,Out4}) {
            add(layer,true,nic,tcp,game);
            add(layer,true,nic,udp,server,client);
            add(layer,false,nic);
        }
        // Check the receiving process as well as the actual arrival interface.
        add(Accept4,true,arrival,nic,tcp,game,new Condition(Application,12,app));
        add(Accept4,true,arrival,udp,server,client);
        add(Accept4,false,arrival);
        add(Accept6,false,arrival);
        add(In6,false,nic);
        add(Out6,false,nic);
        foreach(Guid layer in new[]{Forward4,Forward6}) {
            add(layer,false,new Condition(Source,3,new IntPtr(index)));
            add(layer,false,new Condition(Destination,3,new IntPtr(index)));
        }
    }

    void Add(Guid layer, bool allow, params Condition[] conditions) {
        var pinned=GCHandle.Alloc(conditions,GCHandleType.Pinned);
        try {
            var filter=new Filter {
                key=Guid.NewGuid(), display=label, layer=layer, sublayer=key,
                weight=new Value(1,new IntPtr(allow?14:1)),
                count=(uint)conditions.Length, conditions=pinned.AddrOfPinnedObject(),
                action=allow?0x1002u:0x1001u // FWP_ACTION_PERMIT / FWP_ACTION_BLOCK
            };
            ulong id;
            Check(FwpmFilterAdd0(engine,ref filter,IntPtr.Zero,out id));
            filters.Add(id,filter.key);
        } finally { pinned.Free(); }
    }

    static Tuple<ulong,uint> Lookup(Guid guid) {
        ulong luid; uint index;
        Check(ConvertInterfaceGuidToLuid(ref guid,out luid));
        Check(ConvertInterfaceLuidToIndex(ref luid,out index));
        if(luid==0 || index==0) throw new InvalidOperationException();
        return Tuple.Create(luid,index);
    }

    internal void Protect(NetworkInterface[] adapters, ushort port, int pid) {
        Layout();
        if(adapters.Length==0 || adapters.Any(n=>n.OperationalStatus==OperationalStatus.Up))
            throw new InvalidOperationException();
        foreach(var adapter in adapters) {
            var id=new Guid(adapter.Id);
            protectedIds.Add(id,Lookup(id));
        }
        owner=Process.GetProcessById(pid);
        string file=owner.MainModule.FileName;
        if(!System.Text.RegularExpressions.Regex.IsMatch(file,@"^[A-Za-z]:\\") ||
           new DriveInfo(file.Substring(0,3)).DriveType==DriveType.Network) throw new InvalidOperationException();
        var session=new Session {display=label,flags=1,timeout=2000}; // FWPM_SESSION_FLAG_DYNAMIC
        Check(FwpmEngineOpen0(IntPtr.Zero,10,IntPtr.Zero,ref session,out engine));
        IntPtr app;
        Check(FwpmGetAppIdFromFileName0(file,out app));
        try {
            Check(FwpmTransactionBegin0(engine,0));
            var sub=new Sublayer {key=key,display=label,weight=65535};
            Check(FwpmSubLayerAdd0(engine,ref sub,IntPtr.Zero));
            foreach(var pair in protectedIds.Values) {
                var luid=Marshal.AllocHGlobal(8);
                try {
                    Marshal.WriteInt64(luid,unchecked((long)pair.Item1));
                    Policy(Add,port,app,luid,pair.Item2);
                } finally { Marshal.FreeHGlobal(luid); }
            }
            Check(FwpmTransactionCommit0(engine));
        } finally { FwpmFreeMemory0(ref app); }
        Verify();
    }

    internal bool Covers(NetworkInterface adapter) {
        var id=new Guid(adapter.Id);
        Tuple<ulong,uint> expected;
        return protectedIds.TryGetValue(id,out expected) && expected.Equals(Lookup(id));
    }

    internal void Verify() {
        if(engine==IntPtr.Zero || owner.HasExited || filters.Count==0) throw new InvalidOperationException();
        foreach(var entry in filters) {
            IntPtr ptr;
            Check(FwpmFilterGetById0(engine,entry.Key,out ptr));
            try {
                if(ptr==IntPtr.Zero || !entry.Value.Equals((Guid)Marshal.PtrToStructure(ptr,typeof(Guid))))
                    throw new InvalidOperationException();
            } finally { FwpmFreeMemory0(ref ptr); }
        }
    }

    public void Dispose() {
        // Closing also aborts any uncommitted transaction after a failed setup.
        if(engine!=IntPtr.Zero) { FwpmEngineClose0(engine); engine=IntPtr.Zero; }
        if(owner!=null) owner.Dispose();
    }
}

