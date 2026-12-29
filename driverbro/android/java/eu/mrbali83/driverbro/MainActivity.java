package eu.mrbali83.driverbro;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;

public class MainActivity extends Activity {
    /** Updates are only ever fetched from here, and must also carry our signature. */
    private static final String FILES = "https://cncvzoekquuegkclkbtg.supabase.co/storage/v1/object/public/apks/";
    private WebView web;
    private Updater updater;
    private Backup backup;
    private Place place;
    private Photo photo;
    private volatile String link = "";

    /** The link that opened the game: a room, or a car in the showroom. Nothing for any other. */
    private static String linkOf(Intent i) {
        String s = i == null || i.getData() == null ? "" : i.getData().toString();
        return s.matches("driverland://(join/[A-Z0-9]{4,12}|showroom/[a-z0-9]{2,12})") ? s : "";
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        link = linkOf(i);
        if (!link.isEmpty() && web != null) web.evaluateJavascript("window.__link&&__link(PhoneApp.link())", null);
    }

    /** Called by the game page. */
    private final class Bridge {
        @JavascriptInterface public void update(String file, boolean install) { updater.fetch(FILES + Uri.encode(file), install); }
        @JavascriptInterface public void restart() { runOnUiThread(() -> web.loadUrl(updater.page())); }
        @JavascriptInterface public void saveBackup(String name, String json) { runOnUiThread(() -> backup.save(name, json)); }
        @JavascriptInterface public void openBackup() { runOnUiThread(() -> backup.open()); }
        @JavascriptInterface public void locate(boolean ask) { runOnUiThread(() -> place.find(ask)); }
        @JavascriptInterface public int maxHz() { return fastest() == null ? 60 : Math.round(fastest().getRefreshRate()); }
        @JavascriptInterface public void refresh(int hz) { runOnUiThread(() -> rate(hz)); }
        /** Opens our zombie game, which reads the garage by itself. False when it is not installed. */
        @JavascriptInterface public boolean zombie() { return go("eu.mrbali83.zombiedrive"); }
        /** Opens our car battle game. False when it is not installed. */
        @JavascriptInterface public boolean scrap() { return go("eu.mrbali83.scrapland"); }
        private boolean go(String game) {
            Intent i = getPackageManager().getLaunchIntentForPackage(game);
            if (i == null) return false;
            try { startActivity(i); return true; } catch (ActivityNotFoundException e) { return false; }
        }
        /** The zombie game's progress as text, or nothing. */
        @JavascriptInterface public String zombieSave() {
            return Other.save(MainActivity.this, "eu.mrbali83.zombiedrive");
        }
        /** The room or the car another of our games sent us to, once. Empty when there is none. */
        @JavascriptInterface public String link() { String l = link; link = ""; return l; }
        /** Opens a room of one of the other two games. False when that game is not installed or does not know the link. */
        @JavascriptInterface public boolean openLink(String url) {
            if (url == null || !url.matches("(zombieland|scrapland)://join/[A-Z0-9]{4,12}")) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException e) { return false; }
        }
        /** The player picks one picture for the driver licence. It comes back small, through __pic. */
        @JavascriptInterface public void pickPhoto() { runOnUiThread(() -> photo.pick()); }
        @JavascriptInterface public void started() { updater.started(); }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b == null) link = linkOf(getIntent());
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(199, 154, 98));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if ("https".equals(r.getUrl().getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException ignored) { }
                }
                return true;
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
        });
        setContentView(web);
        Store store = new Store(this);
        web.addJavascriptInterface(store, "PhoneStore");
        backup = new Backup(this, store, (state, detail) -> runOnUiThread(() -> tellBackup("window.__bak?(__bak(" + JSONObject.quote(state) + "," + JSONObject.quote(detail) + "),1):0", 40)));
        photo = new Photo(this, (state, data) -> runOnUiThread(() -> tellBackup("window.__pic?(__pic(" + JSONObject.quote(state) + "," + JSONObject.quote(data) + "),1):0", 40)));
        s.setAllowFileAccess(true); // a downloaded update is opened from the app's private folder
        updater = new Updater(this, (state, detail) -> runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__upd&&__upd(" + JSONObject.quote(state) + "," + JSONObject.quote(detail) + ")", null); }));
        place = new Place(this, (state, lat, lon) -> { if (web != null) web.evaluateJavascript("window.__loc&&__loc(" + JSONObject.quote(state) + "," + lat + "," + lon + ")", null); });
        web.addJavascriptInterface(new Bridge(), "PhoneApp");
        web.loadUrl(updater.page());
        immersive();
    }

    /** The screen mode with today's resolution and the highest refresh rate. */
    private Display.Mode fastest() {
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode now = d.getMode(), best = now;
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
        return best;
    }

    /** Asks for a screen rate: up to hz. Android and the battery saver have the last word. */
    private void rate(int hz) {
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode now = d.getMode(), pick = null;
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() < hz + 1 && (pick == null || m.getRefreshRate() > pick.getRefreshRate())) pick = m;
        if (pick == null) return;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredDisplayModeId = pick.getModeId();
        p.preferredRefreshRate = pick.getRefreshRate();
        getWindow().setAttributes(p);
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    /** Android may have restarted the app while the file picker was open, so the page can still be loading: try again until it answers. */
    private void tellBackup(String js, int tries) {
        if (web == null) return;
        web.evaluateJavascript(js, r -> { if (!"1".equals(r) && tries > 0 && web != null) web.postDelayed(() -> tellBackup(js, tries - 1), 250); });
    }
    @Override protected void onActivityResult(int code, int result, Intent data) { if (code == Backup.SAVE || code == Backup.OPEN) backup.done(code, result, data); else if (code == Photo.PICK) photo.done(result, data); else super.onActivityResult(code, result, data); }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) { if (code == Place.ASK) place.answered(results); }
    @Override protected void onPause() { place.stop(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); updater.resume(); }
    @Override protected void onDestroy() { web.destroy(); web = null; super.onDestroy(); }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.__back ? __back() : false", v -> { if (!"true".equals(v)) finish(); });
    }
}
