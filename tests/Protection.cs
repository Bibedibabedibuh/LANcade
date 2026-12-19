// Read-only policy tests. No WFP transaction, no UAC and no radio operations.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Runtime.InteropServices;
using G = NetworkGuard;

internal static class Protection {
    static readonly List<Tuple<Guid,bool,G.Condition[]>> rules = new List<Tuple<Guid,bool,G.Condition[]>>();
    static void Expect(bool value) { if (!value) throw new Exception("Protection check failed"); }
    static void Record(Guid layer, bool allow, params G.Condition[] conditions) {
        Expect(conditions.Length>0 && conditions.All(c=>c.match==0));
        Expect(conditions.Any(c=>c.field==G.Local || c.field==G.Arrival || c.field==G.Source || c.field==G.Destination));
        foreach (var c in conditions) {
            uint type=c.field==G.Application?12u:c.field==G.Local||c.field==G.Arrival?4u:
                c.field==G.Source||c.field==G.Destination?3u:c.field==G.Protocol?1u:2u;
            Expect(c.value.type==type);
        }
        var handle=GCHandle.Alloc(conditions,GCHandleType.Pinned);
        try { Expect(handle.AddrOfPinnedObject()!=IntPtr.Zero); } finally { handle.Free(); }
        rules.Add(Tuple.Create(layer,allow,conditions));
    }

    // Only the private sublayer is modeled. Other filters may still block.
    static int Match(Guid layer,int proto,int port,int remote,int app=101,int nic=55,int src=42,int dst=1) {
        var verdict=0;
        foreach(var rule in rules) {
            if(rule.Item1!=layer) continue;
            bool matches=true;
            foreach(var condition in rule.Item3) {
                Guid k=condition.field;
                int value=(k==G.Local || k==G.Arrival)?nic:k==G.Source?src:k==G.Destination?dst:
                    k==G.Application?app:k==G.Protocol?proto:k==G.LocalPort?port:k==G.RemotePort?remote:-1;
                if(condition.value.data.ToInt64()!=value){matches=false;break;}
            }
            if(matches) {
                if(rule.Item2)return 1;
                verdict=-1;
            }
        }
        return verdict;
    }

    static void Main() {
        G.Layout();
        var lookup=typeof(G).GetMethod("Lookup",BindingFlags.NonPublic|BindingFlags.Static);
        int devices=0;
        foreach(var card in NetworkInterface.GetAllNetworkInterfaces()) {
            if(!card.Description.Contains("Wi-Fi Direct") || !card.Supports(NetworkInterfaceComponent.IPv4)) continue;
            var pair=(Tuple<ulong,uint>)lookup.Invoke(null,new object[]{new Guid(card.Id)});
            Expect(pair.Item1!=0 && pair.Item2==card.GetIPProperties().GetIPv4Properties().Index);
            devices++;
        }
        Console.WriteLine("PASS x64 WFP layout and native LUID/index lookup for "+devices+" Wi-Fi Direct adapters");
        G.Policy(Record,8788,new IntPtr(101),new IntPtr(55),42);
        Expect(rules.Count==16);
        foreach(Guid layer in new[]{G.In4,G.Out4,G.Accept4}) {
            for(int port=0;port<=65535;port++) {
                Expect(Match(layer,6,port,49844)==(port==8788?1:-1));
                Expect(Match(layer,17,port,68)==(port==67?1:-1));
                Expect(Match(layer,17,port,2000)==-1);
            }
            for(int proto=0;proto<=255;proto++)
                Expect(Match(layer,proto,8788,5000)==(proto==6?1:-1));
            Expect(Match(layer,6,445,50505,101,56)==0);
        }
        Expect(Match(G.Accept4,6,8788,49822,999)==-1);
        foreach(Guid layer in new[]{G.In6,G.Out6,G.Accept6}) {
            Expect(Match(layer,6,8788,49822)==-1);
            Expect(Match(layer,17,67,68)==-1);
        }
        foreach(Guid layer in new[]{G.Forward4,G.Forward6}) {
            Expect(Match(layer,6,443,80)==-1);
            Expect(Match(layer,6,443,80,101,55,1,42)==-1);
            Expect(Match(layer,6,443,80,101,55,1,2)==0);
        }
        Console.WriteLine("PASS policy model: TCP/UDP 0..65535, DHCP pair, app ID, IPv6, forwarding, unrelated network");
    }
}

