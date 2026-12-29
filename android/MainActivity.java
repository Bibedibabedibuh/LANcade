package de.lancade.handheld;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.text.InputType;
import android.view.*;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.*;
import android.widget.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class MainActivity extends Activity {
    private static final int MINT = 0xff50f5c6, NIGHT = 0xff090c18, SUB = 0xffbbc1dc;
    private static final Pattern ADDRESS = Pattern.compile(
        "(?:http://)?((?:[0-9]{1,3}\\.){3}[0-9]{1,3})(?::([0-9]{1,5}))?/?");
    private Updates updates;
    private PartyDisplay companion;
    private WebView web;
    private Button offlineButton;
    private final Controller pad = new Controller();
    private String address;
    private ServiceConnection engine;
    private boolean hosting;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        address = getPreferences(0).getString("address", "");
        companion = new PartyDisplay(this);
        updates = new Updates(this);
        updates.check();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        else if (web != null) pad.reset(web);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView label(String text, int size, int color) {
        TextView item = new TextView(this);
        item.setText(text);
        item.setTextColor(color);
        item.setTextSize(size);
        item.setGravity(Gravity.CENTER);
        item.setPadding(0, dp(4), 0, dp(4));
        return item;
    }

    void home(String error) {
        companion.detach();
        WebView previous = web;
        web = null;
        stopEngine();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff212045, NIGHT, 0xff0a242c}));
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(20),dp(12),dp(20),dp(12));
        scroll.addView(panel);
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.controller);
        panel.addView(icon, dp(54), dp(54));
        TextView title = label("LANcade", 30, Color.WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD, Typeface.ITALIC);
        panel.addView(title);
        Button solo = offlineButton = new Button(this);
        solo.setText("Offline spielen");
        solo.setTextColor(NIGHT);
        solo.setTextSize(18);
        solo.setBackgroundTintList(android.content.res.ColorStateList.valueOf(MINT));
        panel.addView(solo,dp(400),dp(54));
        Button hostParty = new Button(this);
        hostParty.setText("LAN-Party erstellen");
        hostParty.setTextSize(17);
        hostParty.setTextColor(NIGHT);
        hostParty.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff91caff));
        panel.addView(hostParty,dp(400),dp(54));
        panel.addView(label("Einer LAN-Party beitreten", 15, SUB));
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        row.setPadding(0,dp(4),0,dp(4));
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("192.168.1.10:8787");
        input.setText(address);
        input.setTextSize(20);
        input.setSelectAllOnFocus(true);
        input.setContentDescription("Gästeadresse");
        input.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        row.addView(input, dp(255),dp(54));
        Button join = new Button(this);
        join.setText("Verbinden");
        join.setTextColor(MINT);
        join.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff26364e));
        row.addView(join,dp(145),dp(56));
        panel.addView(row);
        TextView hint = label(error.isEmpty() ? "Für LAN-Spiele alle Geräte mit demselben Netzwerk verbinden." : error,
            14, error.isEmpty() ? SUB : 0xffffb891);
        panel.addView(hint);
        Display secondary=companion.candidate();
        if(secondary!=null){
            CheckBox use=new CheckBox(this);
            use.setText("Lobby und Chat auf "+secondary.getName());
            use.setChecked(companion.enabled(secondary));
            use.setTextColor(SUB);
            use.setOnCheckedChangeListener((button,checked)->getPreferences(0).edit()
                .putBoolean("second:"+secondary.getName(),checked).apply());
            panel.addView(use);
        }
        View.OnClickListener start = v -> {
            hosting = v == hostParty;
            getSystemService(InputMethodManager.class).hideSoftInputFromWindow(input.getWindowToken(),0);
            solo.setEnabled(false);
            hostParty.setEnabled(false);
            join.setEnabled(false);
            input.setEnabled(false);
            ((Button)v).setText(hosting ? "LAN-Party startet …" : "Spiele werden geladen …");
            hint.setText(hosting ? "Gäste können über die Adresse in der Lobby beitreten." :
                "Beim ersten Start werden die Spiele auf diesem Gerät eingerichtet.");
            startEngine();
        };
        solo.setOnClickListener(start);
        hostParty.setOnClickListener(start);
        join.setOnClickListener(v -> {
            address = input.getText().toString().trim();
            String host = guestHost(address);
            if (host == null) {
                hint.setTextColor(0xffffb891);
                hint.setText("Gib die lokale IPv4-Adresse des Hosts ein, bei Bedarf mit Port.");
                return;
            }
            getSystemService(InputMethodManager.class).hideSoftInputFromWindow(input.getWindowToken(),0);
            connect(host);
        });
        input.setOnEditorActionListener((v, action, event) -> {
            if (action != EditorInfo.IME_ACTION_GO) return false;
            join.performClick();
            return true;
        });
        setContentView(scroll);
        solo.requestFocus();
        if (previous != null) previous.destroy();
    }

    private void stopEngine() {
        hosting = false;
        if (engine == null) return;
        unbindService(engine);
        engine = null;
    }

    private void startEngine() {
        ServiceConnection link = new ServiceConnection() {
            public void onServiceConnected(ComponentName name, IBinder binder) {}
            public void onServiceDisconnected(ComponentName name) {
                if (engine == this) home("Die Spielsitzung wurde beendet. Bitte erneut starten.");
            }
        };
        Intent launch = new Intent(this,OfflineService.class);
        launch.putExtra("lan", hosting);
        launch.putExtra("result",new ResultReceiver(new Handler(getMainLooper())) {
            @Override protected void onReceiveResult(int code, Bundle info) {
                if (engine != link) return;
                if (code == 2) { home("Verbinde das Gerät mit einem WLAN oder LAN mit privater IPv4-Adresse."); return; }
                if (code == 3) { home("Netzwerkverbindung geändert. Bitte erstelle die LAN-Party neu."); return; }
                if (code != 1) { home(hosting ? "LAN-Party konnte nicht starten. Prüfe die Netzwerkverbindung." :
                    "Offline-Start fehlgeschlagen. Bitte starte LANcade erneut."); return; }
                String host = info.getString("host");
                CookieManager.getInstance().setCookie("http://"+host+"/", info.getString("cookie"), ok -> {
                    if (engine != link) return;
                    if (ok) connect(host);
                    else home("Die lokale Spielsitzung konnte nicht eingerichtet werden.");
                });
            }
        });
        if (bindService(launch,link,BIND_AUTO_CREATE)) engine = link;
        else home("Spielsitzung konnte nicht gestartet werden.");
    }

    static String guestHost(String text) {
        Matcher match = ADDRESS.matcher(text);
        if (!match.matches()) return null;
        String[] parts = match.group(1).split("\\.");
        for (String part : parts) {
            if (Integer.parseInt(part) > 255 || (part.length() > 1 && part.startsWith("0"))) return null;
        }
        int a = Integer.parseInt(parts[0]), b = Integer.parseInt(parts[1]);
        if (!(a == 10 || (a == 172 && b >= 16 && b <= 31) || (a == 192 && b == 168))) return null;
        int port = match.group(2) == null ? 8787 : Integer.parseInt(match.group(2));
        return port > 0 && port <= 65535 ? match.group(1) + ":" + port : null;
    }

    private void connect(String host) {
        WebView view = web = new WebView(this);
        // Android's focus tint otherwise covers the entire game after pressing Start.
        view.setDefaultFocusHighlightEnabled(false);
        view.setBackgroundColor(NIGHT);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // Request the tablet layout on a landscape handheld with physical game controls.
        settings.setUserAgentString(settings.getUserAgentString().replace(" Mobile", "") + " LANcadeHandheld/1");
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                if (engine != null && m.messageLevel() == ConsoleMessage.MessageLevel.ERROR)
                    Log.e("LANcade",m.sourceId()+":"+m.lineNumber()+" "+m.message());
                return true;
            }
        });
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if(request.isForMainFrame()&&request.hasGesture()&&
                    uri.toString().matches("https://landash[.]dg-media[.]com/[?]login#lancade=[0-9a-f]{32}")){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(ActivityNotFoundException e){Toast.makeText(MainActivity.this,"Browser fehlt. Bitte Kopplungscode nutzen.",Toast.LENGTH_LONG).show();}
                    return true;
                }
                return !"http".equals(uri.getScheme()) || !host.equals(uri.getEncodedAuthority());
            }
            private void fail(WebResourceRequest r) {
                if (r.isForMainFrame()) view.post(() -> {
                    if (web == view) home(engine == null ? "Verbindung fehlgeschlagen. Prüfe WLAN und Gästeadresse." : "Die lokale Lobby konnte nicht geladen werden.");
                });
            }
            @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { fail(r); }
            @Override public void onReceivedHttpError(WebView w, WebResourceRequest r, WebResourceResponse e) { fail(r); }
            @Override public void onPageFinished(WebView w, String url) {
                if (web == view && url.equals("http://" + host + "/")) {
                    if (engine == null) getPreferences(0).edit().putString("address", host).apply();
                    pad.reset(view);
                    view.evaluateJavascript("document.getElementById('loginBrowser')?.setAttribute('target','_self')",null);
                }
            }
        });
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(view);
        view.requestFocus();
        view.loadUrl("http://" + host + "/");
        if(!isFinishing()&&!isDestroyed()&&resumed)companion.attach(view);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (offlineButton != null && web == null && engine == null && e.getKeyCode() == KeyEvent.KEYCODE_BUTTON_START) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0)
                (getCurrentFocus() instanceof Button ? getCurrentFocus() : offlineButton).performClick();
            return true;
        }
        return (web != null && pad.key(web,e)) || super.dispatchKeyEvent(e);
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        return (web != null && pad.motion(web,e)) || super.dispatchGenericMotionEvent(e);
    }

    @Override public void onBackPressed() {
        if (web == null && engine != null) { home(""); return; }
        if (web == null) { super.onBackPressed(); return; }
        new AlertDialog.Builder(this).setTitle(hosting ? "LAN-Party für alle beenden?" :
                engine == null ? "Party verlassen?" : "Offline-Spiel beenden?")
            .setNegativeButton("Bleiben", null)
            .setPositiveButton(engine == null ? "Trennen" : "Beenden", (dialog, which) -> home("")).show();
    }

    private boolean resumed;
    @Override protected void onPause() {
        resumed=false;
        companion.detach();
        if (web != null) { pad.reset(web); web.onPause(); }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed=true;
        updates.resume();
        if (web != null) { web.onResume(); companion.attach(web); }
    }

    @Override protected void onDestroy() {
        companion.detach();
        updates.close();
        stopEngine();
        if (web != null) {
            ((ViewGroup)web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
