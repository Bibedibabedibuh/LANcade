package de.lancade.handheld;

import android.content.Context;
import android.net.*;
import android.net.wifi.WifiManager;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import java.io.IOException;
import java.net.*;
import java.util.HashMap;
import java.util.Map;
import java.nio.charset.StandardCharsets;

// Listen only while the host picker is visible. No probing or automatic connections.
final class SessionSearch implements AutoCloseable {
    interface Listener {
        void found(Beacon beacon);
        void finished(String error);
    }

    private final Context context;
    private final Listener listener;
    private final boolean tv;
    private volatile DatagramSocket socket;
    private volatile boolean closed;
    private final Handler main=new Handler(Looper.getMainLooper());

    SessionSearch(Context context, boolean tv, Listener listener) {
        this.context=context.getApplicationContext();
        this.tv=tv;
        this.listener=listener;
        new Thread(this::listen,"LANcade host search").start();
    }

    private boolean nearby(InetAddress source) {
        if(!(source instanceof Inet4Address) || !source.isSiteLocalAddress())return false;
        ConnectivityManager manager=context.getSystemService(ConnectivityManager.class);
        for(Network network:manager.getAllNetworks()){
            NetworkCapabilities caps=manager.getNetworkCapabilities(network);
            LinkProperties link=manager.getLinkProperties(network);
            if(caps==null || link==null || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) ||
               !(caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                 caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)))continue;
            for(LinkAddress local:link.getLinkAddresses()){
                if(Beacon.sameSubnet(local.getAddress(),local.getPrefixLength(),source))return true;
            }
        }
        return false;
    }

    private void listen(){
        WifiManager.MulticastLock lock=null;
        Map<String,String> seen=new HashMap<>();
        try(DatagramSocket udp=new DatagramSocket(null)){
            socket=udp;
            if(closed)return;
            udp.setReuseAddress(true);
            udp.bind(new InetSocketAddress(47877));
            udp.setSoTimeout(500);
            WifiManager wifi=context.getSystemService(WifiManager.class);
            if(wifi!=null){
                lock=wifi.createMulticastLock("LANcade:search");
                lock.acquire();
            }
            long end=SystemClock.elapsedRealtime()+10000;
            // One extra byte detects truncated datagrams above the protocol limit.
            byte[] data=new byte[129];
            while(!closed && seen.size()<12 && SystemClock.elapsedRealtime()<end){
                DatagramPacket packet=new DatagramPacket(data,data.length);
                try{udp.receive(packet);}catch(SocketTimeoutException timeout){continue;}
                if(packet.getLength()>128)continue;
                Beacon beacon=Beacon.parse(packet.getAddress(),new String(data,0,packet.getLength(),StandardCharsets.UTF_8),tv);
                if(beacon==null)continue;
                if(seen.containsKey(beacon.host) && (beacon.name==null || beacon.name.equals(seen.get(beacon.host))))continue;
                if(!nearby(packet.getAddress()))continue;
                seen.put(beacon.host,beacon.name);
                main.post(()->{if(!closed)listener.found(beacon);});
            }
            finish(!seen.isEmpty()?"":tv?"Kein TV-Host gefunden. Prüfe die TV-Freigabe oder gib den Link ein.":
                "Kein Host gefunden. Prüfe dein WLAN oder gib die Adresse ein.");
        }catch(IOException|SecurityException e){
            finish("Suche nicht verfügbar. Gib die Adresse des Hosts ein.");
        }finally{
            if(lock!=null && lock.isHeld())lock.release();
        }
    }

    private void finish(String error){
        main.post(()->{if(!closed)listener.finished(error);});
    }

    public void close(){
        closed=true;
        DatagramSocket current=socket;
        if(current!=null)current.close();
    }
}
