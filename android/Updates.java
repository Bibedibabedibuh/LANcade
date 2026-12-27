package de.lancade.handheld;

import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.provider.Settings;
import android.widget.*;
import org.json.*;
import java.net.*;
import java.io.*;
import java.util.Arrays;
import javax.net.ssl.HttpsURLConnection;
import java.util.concurrent.*;

final class Updates {
    private final MainActivity app;
    private final SharedPreferences prefs;
    private final PackageInfo current;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final File apk;
    private TextView message;
    private boolean settings;

    Updates(MainActivity activity) {
        app = activity;
        prefs = app.getSharedPreferences("updates",0);
        apk = new File(app.getCacheDir(),"update.apk");
        try {
            current = app.getPackageManager().getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
        } catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
    }

    private void screen(String text, String action, Runnable next) {
        LinearLayout box = new LinearLayout(app);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setBackgroundColor(0xff090c18);
        message = new TextView(app);
        message.setTextSize(19);
        message.setGravity(android.view.Gravity.CENTER);
        message.setText("LANcade " + current.versionName + "\n\n" + text);
        box.addView(message);
        if (next != null) {
            Button button = new Button(app);
            button.setText(action);
            button.setOnClickListener(v -> next.run());
            box.addView(button);
            button.requestFocus();
        }
        app.setContentView(box);
    }

    private void ui(Runnable task) {
        app.runOnUiThread(() -> { if (!app.isFinishing() && !app.isDestroyed()) task.run(); });
    }

    private static InputStream open(URL url, boolean asset) throws IOException {
        for(int i=0;i<5;i++){
            String host=url.getHost();
            if (!"https".equals(url.getProtocol()) || url.getUserInfo()!=null || url.getPort()!=-1 ||
                !(asset ? host.equals("github.com") || host.endsWith(".githubusercontent.com") : host.equals("api.github.com")))
                throw new IOException("Unerwartetes Downloadziel");
            HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent","LANcade-Android");
            c.setConnectTimeout(asset?15000:4000);
            c.setReadTimeout(asset?60000:5000);
            int status=c.getResponseCode();
            if(status==200) return c.getInputStream();
            String location=c.getHeaderField("Location");
            c.disconnect();
            if(!asset || status<300 || status>=400 || location==null) throw new IOException("HTTP "+status);
            url=new URL(url,location);
        }
        throw new IOException("Zu viele Weiterleitungen");
    }

    void check() {
        screen("Prüfe GitHub auf Updates …",null,null);
        worker.execute(() -> {
            boolean required = prefs.getInt("minimum",0)>current.getLongVersionCode();
            try {
                ByteArrayOutputStream data=new ByteArrayOutputStream();
                try(InputStream in=open(new URL("https://api.github.com/repos/"+Release.REPO+"/releases/latest"),false)){
                    byte[] b=new byte[8192];
                    for(int n;(n=in.read(b))!=-1;){
                        if(data.size()+n>1048576) throw new IOException();
                        data.write(b,0,n);
                    }
                }
                JSONObject json=new JSONObject(data.toString("UTF-8"));
                if(json.getBoolean("draft") || json.getBoolean("prerelease")) throw new IOException();
                Release release=new Release(json.getString("tag_name"));
                if(release.code<prefs.getInt("minimum",0)) throw new IOException();
                if(release.code<=current.getLongVersionCode()){
                    apk.delete();
                    ui(() -> app.home(""));
                    return;
                }
                required=true;
                if(!prefs.edit().putInt("minimum",release.code).commit()) throw new IOException();
                JSONArray files=json.getJSONArray("assets");
                JSONObject file=null;
                for(int i=0;i<files.length();i++){
                    JSONObject a=files.getJSONObject(i);
                    if(!release.name.equals(a.getString("name"))) continue;
                    if(file!=null || !"uploaded".equals(a.getString("state"))) throw new IOException();
                    file=a;
                }
                if(file==null) throw new IOException();
                long size=file.getLong("size");
                String digest=file.getString("digest");
                ui(() -> screen("Pflichtupdate "+release.version+" wird geladen …",null,null));
                try(InputStream in=open(release.download(),true); OutputStream out=new FileOutputStream(apk)){
                    Release.copy(in,out,size,digest,pct->ui(()->message.setText("LANcade "+release.version+" · "+pct+" %")));
                }
                PackageInfo next=app.getPackageManager().getPackageArchiveInfo(apk.getPath(),PackageManager.GET_SIGNING_CERTIFICATES);
                if(next==null || !current.packageName.equals(next.packageName) ||
                   !release.version.equals(next.versionName) || next.getLongVersionCode()!=release.code ||
                   next.signingInfo==null || !Arrays.equals(current.signingInfo.getApkContentsSigners(),next.signingInfo.getApkContentsSigners())){
                    apk.delete();
                    ui(()->screen("APK oder Signatur passt nicht. Prüfe, ob noch die Testversion installiert ist.","Erneut prüfen",this::check));
                    return;
                }
                ui(this::install);
            } catch(Exception error) {
                apk.delete();
                if(required) ui(()->screen("Pflichtupdate konnte nicht geladen oder geprüft werden.","Erneut versuchen",this::check));
                else ui(()->app.home("GitHub nicht erreichbar · Updateprüfung beim nächsten Start"));
            }
        });
    }

    private void install(){
        try {
            if(!app.getPackageManager().canRequestPackageInstalls()){
                screen("Erlaube LANcade in Android einmalig die Installation von Apps.","Einstellungen öffnen",()->{
                    try {
                        settings=true;
                        app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+app.getPackageName())));
                    } catch(ActivityNotFoundException|SecurityException e){ settings=false; retry(); }
                });
                return;
            }
            if(!apk.isFile()){check();return;}
            screen("Bitte bestätige das Update in Android.","Installation erneut öffnen",this::install);
            app.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(UpdateProvider.URI,UpdateProvider.TYPE)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch(ActivityNotFoundException|SecurityException e){ retry(); }
    }

    private void retry(){screen("Installation nicht verfügbar. Prüfe die Android-Einstellungen.","Erneut prüfen",this::check);}
    void resume(){if(settings){settings=false;install();}}
    void close(){worker.shutdownNow();}
}
