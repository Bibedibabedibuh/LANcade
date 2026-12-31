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
    private static final int LOGIN_TAB = 41;
    private Runnable loginWatch;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        address = getPreferences(0).getString("address", "");
        companion = new PartyDisplay(this);
        updates = new Updates(this);
        updates.check(false);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        else if (web != null && !watchingTV) pad.reset(web);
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

    private SessionSearch search;
    private Runnable restartSearch;
    private boolean joining, watchingTV;

    private LinearLayout menu() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff212045, NIGHT, 0xff0a242c}));
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(20),dp(12),dp(20),dp(12));
        scroll.addView(panel);
        setContentView(scroll);
        return panel;
    }

    private Button action(String title,int background,int foreground) {
        Button button = new Button(this);
        button.setText(title);
        button.setAllCaps(false);
        button.setTextSize(17);
        button.setTypeface(Typeface.DEFAULT_BOLD);
        button.setTextColor(foreground);
        button.setBackgroundTintList(android.content.res.ColorStateList.valueOf(background));
        return button;
    }

    private LinearLayout resetMenu() {
        stopLoginWatch();
        stopSearch();
        joining=false;
        watchingTV=false;
        restartSearch=null;
        companion.detach();
        WebView previous = web;
        web = null;
        stopEngine();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        LinearLayout panel = menu();
        if (previous != null) previous.destroy();
        return panel;
    }

    void home(String error) {
        LinearLayout panel = resetMenu();
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.controller);
        panel.addView(icon, dp(54), dp(54));
        TextView title = label("LANcade", 30, Color.WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD, Typeface.ITALIC);
        panel.addView(title);
        Button solo = offlineButton = action("Offline gegen Bots spielen",MINT,NIGHT);
        Button hostParty = action("LANcade Session starten",0xff91caff,NIGHT);
        Button join = action("LANcade Session beitreten",0xff26364e,Color.WHITE);
        Button tv = action("LANcade TV",0xff183c45,MINT);
        panel.addView(solo,dp(400),dp(54));
        panel.addView(hostParty,dp(400),dp(54));
        panel.addView(join,dp(400),dp(54));
        panel.addView(tv,dp(400),dp(54));
        TextView hint = label("LANcade findet Hosts im selben Netzwerk automatisch.",14,SUB);
        panel.addView(hint);
        if (!error.isEmpty()) panel.addView(label(error,14,0xffffb891));
        LinearLayout updateRow = new LinearLayout(this);
        updateRow.setGravity(Gravity.CENTER);
        updateRow.addView(label("Version " + updates.version(),14,SUB),
            new LinearLayout.LayoutParams(0,dp(48),1));
        Button checkUpdate = action("Nach Updates suchen",0xff26364e,MINT);
        checkUpdate.setTextSize(15);
        checkUpdate.setOnClickListener(v -> {
            if (!v.isEnabled() || !v.isAttachedToWindow()) return;
            offlineButton = null;
            updates.check(true);
        });
        updateRow.addView(checkUpdate,dp(228),dp(52));
        panel.addView(updateRow,dp(400),dp(52));
        Display secondary=companion.candidate();
        if(secondary!=null){
            CheckBox use=new CheckBox(this);
            use.setText("Lobby und Chat auf "+secondary.getName());
            use.setChecked(companion.enabled(secondary));
            use.setTextColor(SUB);
            use.setOnCheckedChangeListener((button,checked)->getPreferences(0).edit()
                .putBoolean("second:"+secondary.getName(),checked).apply());
            panel.addView(use,dp(400),dp(48));
        }
        View.OnClickListener start = v -> {
            if (!v.isEnabled() || !v.isAttachedToWindow()) return;
            hosting = v == hostParty;
            solo.setEnabled(false);
            hostParty.setEnabled(false);
            join.setEnabled(false);
            tv.setEnabled(false);
            checkUpdate.setEnabled(false);
            ((Button)v).setText(hosting ? "Session startet …" : "Spiele werden geladen …");
            hint.setText(hosting ? "Gäste können deine Session im selben Netzwerk finden." :
                "Beim ersten Start werden die Spiele auf diesem Gerät eingerichtet.");
            startEngine();
        };
        solo.setOnClickListener(start);
        hostParty.setOnClickListener(start);
        View.OnClickListener find = v -> {
            if(v.isEnabled() && v.isAttachedToWindow()) joinMenu(v==tv);
        };
        join.setOnClickListener(find);
        tv.setOnClickListener(find);
        solo.requestFocus();
    }

    private void stopSearch() {
        if(search!=null)search.close();
        search=null;
    }

    private void joinMenu(boolean tv) {
        LinearLayout panel=resetMenu();
        offlineButton=null;
        joining=true;
        watchingTV=tv;
        TextView title=label(tv?"LANcade TV":"LANcade Session beitreten",24,Color.WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        panel.addView(title);
        TextView status=label("",15,SUB);
        panel.addView(status);
        LinearLayout results=new LinearLayout(this);
        results.setOrientation(LinearLayout.VERTICAL);
        panel.addView(results,dp(400),LinearLayout.LayoutParams.WRAP_CONTENT);
        LinearLayout actions=new LinearLayout(this);
        actions.setGravity(Gravity.CENTER);
        Button back=action("Zurück",0xff26364e,Color.WHITE);
        Button retry=action("Erneut suchen",0xff26364e,MINT);
        actions.addView(back,dp(160),dp(52));
        actions.addView(retry,dp(240),dp(52));
        panel.addView(actions);
        panel.addView(label(tv?"TV-Link oder Gästeadresse manuell eingeben":"Oder Gästeadresse manuell eingeben",15,SUB));
        LinearLayout row=new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        EditText input=new EditText(this);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint(tv?"192.168.1.10:8787/tv":"192.168.1.10:8787");
        input.setText(tv?getPreferences(0).getString("tvAddress",""):address);
        input.setTextSize(18);
        input.setSelectAllOnFocus(true);
        input.setContentDescription(tv?"TV-Adresse":"Gästeadresse");
        input.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        row.addView(input,dp(255),dp(54));
        Button join=action(tv?"Zuschauen":"Verbinden",MINT,NIGHT);
        row.addView(join,dp(145),dp(54));
        panel.addView(row);
        back.setOnClickListener(v -> home(""));
        join.setOnClickListener(v -> {
            String text=input.getText().toString().trim();
            String host=guestHost(tv?text.replaceFirst("/tv/?$",""):text);
            if(host==null) {
                input.setError("Gib die lokale IPv4-Adresse des Hosts ein, bei Bedarf mit Port.");
                return;
            }
            joinSession(host);
        });
        input.setOnEditorActionListener((v, action, event) -> {
            if (action != EditorInfo.IME_ACTION_GO) return false;
            join.performClick();
            return true;
        });
        restartSearch=() -> {
            stopSearch();
            results.removeAllViews();
            status.setText(tv?"Suche nach TV-Übertragungen im LAN …":"Suche automatisch nach Hosts im selben Netzwerk …");
            retry.setEnabled(false);
            back.requestFocus();
            search=new SessionSearch(this,tv,new SessionSearch.Listener(){
                public void found(Beacon beacon) {
                    Button session=results.findViewWithTag(beacon.host);
                    if(session==null){
                        session=action("",MINT,NIGHT);
                        session.setTag(beacon.host);
                        session.setMaxLines(2);
                        session.setAutoSizeTextTypeUniformWithConfiguration(12,17,1,android.util.TypedValue.COMPLEX_UNIT_SP);
                        session.setOnClickListener(v -> joinSession(beacon.host));
                        results.addView(session,dp(400),dp(64));
                        if(results.getChildCount()==1 && back.hasFocus())session.requestFocus();
                    }
                    String address=beacon.host+"   ·   v"+beacon.version;
                    if(beacon.name==null)session.setText(address);
                    else{
                        android.text.SpannableString text=new android.text.SpannableString(beacon.name+"\n"+address);
                        text.setSpan(new android.text.style.RelativeSizeSpan(0.82f),beacon.name.length()+1,
                            text.length(),android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                        session.setText(text);
                    }
                    status.setText(tv?"Host auswählen und im Vollbild zuschauen":"Session zum Beitreten auswählen");
                }
                public void finished(String error) {
                    if(!error.isEmpty())status.setText(error);
                    retry.setEnabled(true);
                }
            });
        };
        retry.setOnClickListener(v -> restartSearch.run());
        restartSearch.run();
    }

    private void joinSession(String host){
        if(!joining)return;
        joining=false;
        restartSearch=null;
        stopSearch();
        if(!watchingTV)address=host;
        getSystemService(InputMethodManager.class).hideSoftInputFromWindow(getWindow().getDecorView().getWindowToken(),0);
        connect(host);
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
                if (code == 3) { home("Netzwerkverbindung geändert. Bitte starte die Session neu."); return; }
                if (code != 1) { home(hosting ? "Session konnte nicht starten. Prüfe die Netzwerkverbindung." :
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

    // Keep browser cookies in the user's browser. A Custom Tab belongs to this
    // task, so we can dismiss just this tab when the lobby receives approval.
    private void openLogin(WebView lobby, Uri uri) {
        if (web != lobby || loginWatch != null) return;
        Intent tab = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        tab.putExtras(extras);
        try {
            startActivityForResult(tab, LOGIN_TAB);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this,"Browser fehlt. Bitte Kopplungscode nutzen.",Toast.LENGTH_LONG).show();
            return;
        }
        long deadline = SystemClock.elapsedRealtime() + 300000;
        loginWatch = new Runnable() {
            @Override public void run() {
                if (loginWatch != this || web != lobby) return;
                if (SystemClock.elapsedRealtime() >= deadline) { stopLoginWatch(); return; }
                // Only read the lobby's linked state. Never inspect browser content,
                // pass credentials to Android or expose a JS bridge to a LAN host.
                lobby.evaluateJavascript("document.getElementById('profileSection')?.hidden === false", linked -> {
                    if (loginWatch != this || web != lobby) return;
                    if ("true".equals(linked)) {
                        stopLoginWatch();
                        finishActivity(LOGIN_TAB);
                    } else lobby.postDelayed(this, 750);
                });
            }
        };
        lobby.postDelayed(loginWatch, 750);
    }

    private void stopLoginWatch() {
        if (loginWatch != null && web != null) web.removeCallbacks(loginWatch);
        loginWatch = null;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == LOGIN_TAB) stopLoginWatch();
    }

    private void connect(String host) {
        final boolean tv=watchingTV;
        final String url="http://"+host+(tv?"/tv":"/");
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
        settings.setUserAgentString(settings.getUserAgentString().replace(" Mobile", "") +
            (tv ? " LANcadeTV/1" : " LANcadeHandheld/1"));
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
                if(tv && request.isForMainFrame())return !url.equals(uri.toString());
                if(request.isForMainFrame()&&request.hasGesture()&&
                    uri.toString().matches("https://landash[.]dg-media[.]com/[?]login#lancade=[0-9a-f]{32}")){
                    openLogin(w, uri);
                    return true;
                }
                return !"http".equals(uri.getScheme()) || !host.equals(uri.getEncodedAuthority());
            }
            private void fail(WebResourceRequest r) {
                if (r.isForMainFrame()) view.post(() -> {
                    if (web != view) return;
                    if(tv){
                        joinMenu(true);
                        Toast.makeText(MainActivity.this,"TV nicht erreichbar. Prüfe den Host und die TV-Freigabe.",Toast.LENGTH_LONG).show();
                    } else home(engine == null ? "Verbindung fehlgeschlagen. Prüfe WLAN und Gästeadresse." : "Die lokale Lobby konnte nicht geladen werden.");
                });
            }
            @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { fail(r); }
            @Override public void onReceivedHttpError(WebView w, WebResourceRequest r, WebResourceResponse e) { fail(r); }
            @Override public void onPageFinished(WebView w, String loaded) {
                if (web == view && url.equals(loaded)) {
                    if(tv){
                        getPreferences(0).edit().putString("tvAddress",host).apply();
                        return;
                    }
                    if (engine == null) getPreferences(0).edit().putString("address", host).apply();
                    pad.reset(view);
                    view.evaluateJavascript("document.getElementById('loginBrowser')?.setAttribute('target','_self')",null);
                }
            }
        });
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(view);
        view.requestFocus();
        view.loadUrl(url);
        if(!tv&&!isFinishing()&&!isDestroyed()&&resumed)companion.attach(view);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if(watchingTV && e.getKeyCode()==KeyEvent.KEYCODE_BUTTON_B){
            if(e.getAction()==KeyEvent.ACTION_UP && !e.isCanceled())onBackPressed();
            return true;
        }
        if (web == null && engine == null && e.getKeyCode() == KeyEvent.KEYCODE_BUTTON_START) {
            View action = getCurrentFocus() instanceof Button ? getCurrentFocus() : offlineButton;
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0 &&
                action != null && action.isAttachedToWindow() && action.isEnabled()) action.performClick();
            return true;
        }
        return (web != null && !watchingTV && pad.key(web,e)) || super.dispatchKeyEvent(e);
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        return (web != null && !watchingTV && pad.motion(web,e)) || super.dispatchGenericMotionEvent(e);
    }

    @Override public void onBackPressed() {
        if (updates.backToMenu()) return;
        if (joining) { home(""); return; }
        if (watchingTV) { joinMenu(true); return; }
        if (web == null && engine != null) { home(""); return; }
        if (web == null) { super.onBackPressed(); return; }
        new AlertDialog.Builder(this).setTitle(hosting ? "Session für alle beenden?" :
                engine == null ? "Session verlassen?" : "Offline-Spiel beenden?")
            .setNegativeButton("Bleiben", null)
            .setPositiveButton(engine == null ? "Trennen" : "Beenden", (dialog, which) -> home("")).show();
    }

    private boolean resumed;
    @Override protected void onPause() {
        resumed=false;
        stopSearch();
        companion.detach();
        if (web != null) { if(!watchingTV)pad.reset(web); if (loginWatch == null) web.onPause(); }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed=true;
        if (restartSearch!=null && search==null) restartSearch.run();
        updates.resume();
        if (web != null) { web.onResume(); if(!watchingTV)companion.attach(web); }
    }

    @Override protected void onDestroy() {
        stopLoginWatch();
        stopSearch();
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
