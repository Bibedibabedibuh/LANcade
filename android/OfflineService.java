package de.lancade.handheld;

import android.app.Service;
import android.content.Intent;
import android.net.*;
import android.os.*;
import android.system.Os;
import android.util.Log;
import java.io.*;
import java.net.Inet4Address;
import java.nio.file.*;
import java.util.Enumeration;
import java.util.zip.*;

public final class OfflineService extends Service {
    private static native int runNode(String script);
    private final Binder binder = new Binder();

    // Android supplies the actual Wi-Fi/Ethernet interface, even in a LAN without Internet.
    private String address(Network network) {
        ConnectivityManager manager = getSystemService(ConnectivityManager.class);
        NetworkCapabilities caps = manager.getNetworkCapabilities(network);
        LinkProperties link = manager.getLinkProperties(network);
        if (caps == null || link == null || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) ||
            !(caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
              caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET))) return null;
        for (LinkAddress item : link.getLinkAddresses()) {
            if (item.getAddress() instanceof Inet4Address && item.getAddress().isSiteLocalAddress())
                return item.getAddress().getHostAddress();
        }
        return null;
    }

    @Override public IBinder onBind(Intent intent) {
        ResultReceiver result = intent.getParcelableExtra("result");
        new Thread(() -> {
            try {
                Network lan = null;
                String ip = null;
                if (intent.getBooleanExtra("lan", false)) {
                    for (Network candidate : getSystemService(ConnectivityManager.class).getAllNetworks()) {
                        ip = address(candidate);
                        if (ip != null) { lan = candidate; break; }
                    }
                    if (lan == null) { result.send(2,null); return; }
                    Os.setenv("LANCADE_HANDHELD_ADDRESS",ip,true);
                } else Os.unsetenv("LANCADE_HANDHELD_ADDRESS");
                Os.setenv("LANCADE_NATIVE_DIR",getApplicationInfo().nativeLibraryDir,true);
                String model = Build.MODEL;
                Os.setenv("LANCADE_HANDHELD_NAME",model.contains("Thor")?"Thor":
                    model.contains("477V")?"RG477V":model.contains("Odin")?"Odin":"Handheld",true);
                Os.setenv("TMPDIR",getCacheDir().getAbsolutePath(),true);
                System.loadLibrary("lancade");
                Path game = unpack();
                Path ready = game.resolve("ready"), failed = game.resolve("failed");
                Files.deleteIfExists(ready);
                Files.deleteIfExists(failed);
                Thread engine = new Thread(null, () -> runNode(game.resolve("start.cjs").toString()),
                    "LANcade", 8 * 1024 * 1024);
                engine.start();
                for (int i=0; i<600; i++) {
                    if (Files.exists(failed)) throw new IOException(new String(Files.readAllBytes(failed)));
                    if (Files.exists(ready)) {
                        String[] parts = new String(Files.readAllBytes(ready)).split(" ");
                        if (!parts[0].matches("[0-9]{5}") || !parts[1].matches("[0-9a-f]{64}"))
                            throw new IOException("Invalid engine response");
                        Bundle info = new Bundle();
                        info.putString("host","127.0.0.1:"+parts[0]);
                        info.putString("cookie","lcOffline="+parts[1]+"; Path=/; HttpOnly; SameSite=Strict");
                        result.send(1,info);
                        while (lan != null && engine.isAlive()) {
                            Thread.sleep(2000);
                            if (!ip.equals(address(lan))) { result.send(3,null); return; }
                        }
                        if (lan != null) result.send(0,null);
                        return;
                    }
                    if (!engine.isAlive()) break;
                    Thread.sleep(100);
                }
                throw new IOException("Engine did not start");
            } catch (Exception | LinkageError error) {
                Log.e("LANcade", "Local session failed", error);
                result.send(0,null);
            }
        }, "Prepare offline games").start();
        return binder;
    }

    private Path unpack() throws Exception {
        Path game = getFilesDir().toPath().resolve("offline");
        Path stamp = game.resolve(".installed");
        String version = Long.toString(getPackageManager().getPackageInfo(getPackageName(),0).lastUpdateTime);
        if (Files.exists(stamp) && version.equals(new String(Files.readAllBytes(stamp)))) return game;
        // Only the private, reproducible game cache is replaced. WebView profiles live separately.
        clear(game.toFile());
        Files.createDirectories(game);
        String prefix = "assets/offline/";
        try (ZipFile apk = new ZipFile(getApplicationInfo().sourceDir)) {
            Enumeration<? extends ZipEntry> files = apk.entries();
            while (files.hasMoreElements()) {
                ZipEntry entry = files.nextElement();
                if (entry.isDirectory() || !entry.getName().startsWith(prefix)) continue;
                Path dest = game.resolve(entry.getName().substring(prefix.length())).normalize();
                if (!dest.startsWith(game)) throw new IOException("Invalid APK path");
                Files.createDirectories(dest.getParent());
                try (InputStream input = apk.getInputStream(entry)) {
                    Files.copy(input,dest);
                }
            }
        }
        Files.write(stamp,version.getBytes());
        return game;
    }

    private static void clear(File file) throws IOException {
        if (Files.isDirectory(file.toPath(),LinkOption.NOFOLLOW_LINKS)) {
            File[] children = file.listFiles();
            if (children != null) for (File child:children) clear(child);
        }
        Files.deleteIfExists(file.toPath());
    }

    @Override public void onDestroy() {
        super.onDestroy();
        // node::Start is single-use. The dedicated :offline process owns no user data.
        android.os.Process.killProcess(android.os.Process.myPid());
    }
}
