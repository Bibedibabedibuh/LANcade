package de.lancade.handheld;

import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

// A local, touch-only view of the existing tab. Games and gamepads stay on the main display.
final class PartyDisplay implements DisplayManager.DisplayListener {
    private final MainActivity activity;
    private final DisplayManager manager;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView main, panel;
    private Presentation window;
    private String reader, previous;
    private boolean listening;
    private final Runnable tick = () -> sync("");

    PartyDisplay(MainActivity activity) {
        this.activity=activity;
        manager=activity.getSystemService(DisplayManager.class);
    }
    private Display second() {
        int primary=activity.getWindowManager().getDefaultDisplay().getDisplayId();
        for(Display d:manager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)){
            if(d.getDisplayId()==primary || !d.isValid() || d.getState()==Display.STATE_OFF)continue;
            // Do not automatically expose lobby chat on TVs, cast targets or virtual displays.
            if(enabled(d))return d;
        }
        return null;
    }
    Display candidate() {
        Display preferred=second();
        if(preferred!=null)return preferred;
        int primary=activity.getWindowManager().getDefaultDisplay().getDisplayId();
        for(Display d:manager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION))
            if(d.getDisplayId()!=primary&&d.isValid()&&d.getState()!=Display.STATE_OFF)return d;
        return null;
    }
    boolean enabled(Display display){
        boolean thor="Screen-2".equals(display.getName()) && Build.MODEL.toLowerCase(java.util.Locale.ROOT).contains("thor");
        return activity.getPreferences(0).getBoolean("second:"+display.getName(),thor);
    }
    void attach(WebView view) {
        if(main!=view)hide();
        main=view;
        if(!listening){manager.registerDisplayListener(this,ui);listening=true;}
        refresh();
    }
    void detach() {
        if(listening)manager.unregisterDisplayListener(this);
        listening=false;
        main=null;
        hide();
    }
    private String asset(String name) throws IOException {
        try(InputStream input=activity.getAssets().open(name);ByteArrayOutputStream data=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];
            for(int n;(n=input.read(buf))!=-1;)data.write(buf,0,n);
            return data.toString(StandardCharsets.UTF_8.name());
        }
    }
    private void refresh() {
        if(main==null||activity.isFinishing()||activity.isDestroyed())return;
        Display display=second();
        if(window!=null&&window.isShowing()&&display!=null&&window.getDisplay().getDisplayId()==display.getDisplayId())return;
        hide();
        if(display==null||!enabled(display))return;
        try{
            reader=asset("companion.js").trim();
            String html=asset("party-display.html");
            Presentation presentation=new Presentation(activity,display,android.R.style.Theme_Material_NoActionBar_Fullscreen);
            window=presentation;
            Window target=presentation.getWindow();
            target.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            target.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
            WebView local=new WebView(presentation.getContext());
            panel=local;
            local.setBackgroundColor(Color.rgb(9,12,24));
            local.setFocusable(false);
            local.getSettings().setAllowFileAccess(false);
            local.getSettings().setAllowContentAccess(false);
            local.getSettings().setBlockNetworkLoads(true);
            local.getSettings().setJavaScriptEnabled(true);
            local.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                    String url=r.getUrl().toString();
                    if(w==panel&&r.hasGesture()&&r.isForMainFrame()&&url.matches("https://panel[.]invalid/(invite|ready|keys|chat|game-[a-z0-9]{1,32})"))
                        sync(r.getUrl().getLastPathSegment());
                    return true;
                }
                @Override public void onPageFinished(WebView w,String url){if(w==panel)sync("");}
            });
            presentation.setContentView(local);
            presentation.setOnDismissListener(dialog->{if(window==presentation)hide();});
            presentation.show();
            local.loadDataWithBaseURL("https://panel.invalid/",html,"text/html","UTF-8",null);
        }catch(IOException|RuntimeException e){
            android.util.Log.w("LANcade","Zweitdisplay nicht verfügbar",e);
            hide();
        }
    }
    private void sync(String action){
        WebView src=main,dest=panel;
        if(src==null||dest==null)return;
        ui.removeCallbacks(tick);
        src.evaluateJavascript(reader+"("+JSONObject.quote(action)+")",raw->{
            if(src!=main||dest!=panel)return;
            if(action.isEmpty()&&raw!=null&&raw.startsWith("{")&&raw.length()<131072&&!raw.equals(previous)){
                previous=raw;
                dest.evaluateJavascript("window.update?.(JSON.parse("+JSONObject.quote(raw)+"))",null);
            }
            ui.removeCallbacks(tick);
            ui.postDelayed(tick,action.isEmpty()?850:140);
        });
    }
    private void hide(){
        ui.removeCallbacks(tick);
        Presentation old=window;
        WebView local=panel;
        window=null;panel=null;previous=null;
        if(old!=null)old.dismiss();
        if(local!=null){
            if(local.getParent() instanceof ViewGroup)((ViewGroup)local.getParent()).removeView(local);
            local.destroy();
        }
    }
    public void onDisplayAdded(int id){refresh();}
    public void onDisplayRemoved(int id){refresh();}
    public void onDisplayChanged(int id){refresh();}
}
