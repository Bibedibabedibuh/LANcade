package de.lancade.handheld;

import java.net.InetAddress;

public final class BeaconTest {
    public static void main(String[] args) throws Exception {
        InetAddress local=InetAddress.getByName("192.168.1.3");
        InetAddress guest=InetAddress.getByName("192.168.1.126");
        String packet="LANcade/1 8816 1.31.0";
        Beacon host=Beacon.parse(guest,packet,false);
        String screen="LANcadeTV/1 8816 1.31.0";
        Beacon tv=Beacon.parse(guest,screen,true);
        if(tv==null || !tv.host.equals("192.168.1.126:8816") || !tv.version.equals("1.31.0") ||
           Beacon.parse(guest,screen,false)!=null || Beacon.parse(guest,packet,true)!=null)
            throw new AssertionError("TV- und Spielerzugang müssen getrennt bleiben");
        if(host==null || !host.host.equals("192.168.1.126:8816") || !host.version.equals("1.31.0") ||
           !Beacon.sameSubnet(local,25,guest) || Beacon.sameSubnet(local,26,guest) ||
           Beacon.sameSubnet(local,24,local) || Beacon.sameSubnet(local,24,InetAddress.getByName("192.168.2.3")))
            throw new AssertionError("Ungültige Hostauswahl");
        if(host.name!=null || tv.name!=null)throw new AssertionError("Alter Host ohne Namen");
        for(boolean watching:new boolean[]{false,true}){
            String prefix=(watching?"LANcadeTV":"LANcade")+"/2 8816 1.31.0 ";
            for(String name:new String[]{"Mika Müller","李 雷 🚀","A".repeat(24),"🍕".repeat(24)}){
                Beacon named=Beacon.parse(guest,prefix+name,watching);
                if(named==null || !name.equals(named.name) || !host.host.equals(named.host) ||
                   !host.version.equals(named.version) || Beacon.parse(guest,prefix+name,!watching)!=null)
                    throw new AssertionError("Spielername für Party und TV: "+name);
            }
            for(String name:new String[]{""," "," Mika","A".repeat(25),"A\nB","A\u202eB","B\0C","A\ufffdB"})
                if(Beacon.parse(guest,prefix+name,watching)!=null)throw new AssertionError("Ungültiger Name");
        }
        for(String invalid:new String[]{"LANcade/1 22 1.1.1","LANcade/1 8817 1.2.3","LANcade/1 8787 1.31.0 Extra",
            "LANcade/1 8787 http://example.org","LANcade/2 8787 1.31.0","LANcade/1 8787 1.31.0\nother"})
            if(Beacon.parse(guest,invalid,false)!=null || Beacon.parse(guest,invalid.replace("LANcade","LANcadeTV"),true)!=null)
                throw new AssertionError("Ungültige Ankündigung");
        for(String address:new String[]{"127.0.0.1","203.0.113.1","::1","169.254.1.1"})
            if(Beacon.parse(InetAddress.getByName(address),packet,false)!=null || Beacon.parse(InetAddress.getByName(address),screen,true)!=null)
                throw new AssertionError("Ungültiger Absender");
        System.out.println("PASS LANcade session selection, packet validation and local subnet boundaries");
    }
}
