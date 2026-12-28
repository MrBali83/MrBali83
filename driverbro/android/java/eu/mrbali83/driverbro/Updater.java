package eu.mrbali83.driverbro;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * Updates from inside the game. The new APK is downloaded and Android checks that it carries our own
 * signature. If only the game itself changed (same "shell" number in the manifest) its page is taken out
 * of the APK and used from the next start, so there is nothing to install. Otherwise the APK goes to
 * Android's installer.
 */
final class Updater {
    interface Ui { void state(String state, String detail); }

    private static final String SHELL = "driverbro.shell", ACTION = "eu.mrbali83.driverbro.INSTALLED", GO = "go";
    private static final int MAX = 60 << 20;
    private final Context c;
    private final Ui ui;
    private final SharedPreferences prefs;
    private final File dir, apk;
    private boolean busy;

    Updater(Context c, Ui ui) {
        this.c = c; this.ui = ui;
        prefs = c.getSharedPreferences("update", Context.MODE_PRIVATE);
        dir = new File(c.getFilesDir(), "web");
        apk = new File(c.getCacheDir(), "update.apk");
    }

    /** The page to open: the newest downloaded one, or the one inside the app. */
    String page() {
        long own = code(self()), use = prefs.getLong("code", 0), trying = prefs.getLong("trying", 0);
        File f = new File(dir, use + ".html");
        if (use <= own || !f.isFile() || trying == use) { // app is newer, file is gone, or it did not start last time
            File[] l = dir.listFiles();
            if (l != null) for (File k : l) k.delete();
            prefs.edit().remove("code").remove("trying").putLong("bad", trying == use ? use : prefs.getLong("bad", 0)).commit();
            return "file:///android_asset/index.html";
        }
        prefs.edit().putLong("trying", use).commit();
        return Uri.fromFile(f).toString();
    }

    /** The page is up and drawing, so it can be kept. */
    void started() { prefs.edit().remove("trying").apply(); }

    synchronized void fetch(String url, boolean install) {
        if (busy) return;
        busy = true;
        new Thread(() -> {
            try {
                download(url);
                accept(apk, install);
            } catch (Exception e) {
                ui.state("error", String.valueOf(e.getMessage()));
            } finally { synchronized (this) { busy = false; } }
        }).start();
    }

    private void download(String url) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setInstanceFollowRedirects(false);
        try {
            if (h.getResponseCode() != 200) throw new IOException("Store answered " + h.getResponseCode());
            long all = h.getContentLength(), n = 0; int last = -1; byte[] b = new byte[32768];
            try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                for (int r; (r = in.read(b)) > 0; ) {
                    out.write(b, 0, r); n += r;
                    if (n > MAX) throw new IOException("File too large");
                    int p = all > 0 ? (int) (n * 100 / all) : 0;
                    if (p / 10 != last / 10) { last = p; ui.state("progress", String.valueOf(p)); }
                }
            }
            if (all > 0 && n != all) throw new IOException("Download was cut off");
        } finally { h.disconnect(); }
    }

    /** Checks a downloaded APK, then switches the page or installs. Returns what it did. */
    String accept(File f, boolean install) throws IOException {
        PackageInfo me = self(), it = c.getPackageManager().getPackageArchiveInfo(f.getPath(), flags());
        if (it == null || !c.getPackageName().equals(it.packageName)) throw new IOException("Not a file of this game");
        if (!signers(me).equals(signers(it)) || signers(me).isEmpty()) throw new IOException("Signature does not match");
        long code = code(it);
        if (code <= code(me)) throw new IOException("Not newer than this app");
        if (shell(me) == shell(it) && shell(me) != 0 && code != prefs.getLong("bad", 0)) {
            unpack(f, code);
            f.delete();
            ui.state("ready", it.versionName);
            return "ready";
        }
        if (!install) { ui.state("install", it.versionName); return "install"; }
        return install(f);
    }

    private void unpack(File f, long code) throws IOException {
        dir.mkdirs();
        File t = new File(dir, "tmp"), to = new File(dir, code + ".html");
        try (ZipFile z = new ZipFile(f)) {
            ZipEntry e = z.getEntry("assets/index.html");
            if (e == null) throw new IOException("Game page missing");
            try (InputStream in = z.getInputStream(e); FileOutputStream out = new FileOutputStream(t)) { copy(in, out); out.getFD().sync(); }
        }
        if (!t.renameTo(to)) throw new IOException("Could not save the update");
        prefs.edit().putLong("code", code).remove("trying").commit();
    }

    private String install(File f) throws IOException {
        PackageManager pm = c.getPackageManager();
        if (!pm.canRequestPackageInstalls()) { // asked once; the install goes on when the person comes back
            prefs.edit().putBoolean(GO, true).commit();
            ui.state("allow", "");
            c.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return "allow";
        }
        prefs.edit().remove(GO).commit();
        PackageInstaller pi = pm.getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(p);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("app", 0, f.length())) { copy(in, out); s.fsync(out); }
            listen();
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, new Intent(ACTION).setPackage(c.getPackageName()), fl).getIntentSender());
        }
        ui.state("installing", "");
        return "installing";
    }

    /** Back from the permission screen: finish an install that was waiting for it. */
    void resume() {
        if (!prefs.getBoolean(GO, false) || !apk.isFile() || !c.getPackageManager().canRequestPackageInstalls()) return;
        prefs.edit().remove(GO).commit();
        new Thread(() -> { try { accept(apk, true); } catch (Exception e) { ui.state("error", String.valueOf(e.getMessage())); } }).start();
    }

    private void listen() {
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override public void onReceive(Context x, Intent i) {
                int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Bundle b = i.getExtras();
                    Intent ask = b == null ? null : (Intent) b.get(Intent.EXTRA_INTENT);
                    if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    return;
                }
                c.unregisterReceiver(this);
                if (st != PackageInstaller.STATUS_SUCCESS) ui.state("error", String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
            }
        };
        IntentFilter f = new IntentFilter(ACTION);
        if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(r, f);
    }

    private PackageInfo self() {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), flags()); } catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
    }
    private static int flags() { return PackageManager.GET_META_DATA | (Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES); }
    private static long code(PackageInfo p) { return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode; }
    private static int shell(PackageInfo p) { return p.applicationInfo == null || p.applicationInfo.metaData == null ? 0 : p.applicationInfo.metaData.getInt(SHELL, 0); }
    private static Set<Signature> signers(PackageInfo p) {
        Signature[] s = Build.VERSION.SDK_INT >= 28 ? (p.signingInfo == null ? null : p.signingInfo.getApkContentsSigners()) : p.signatures;
        return s == null ? new HashSet<>() : new HashSet<>(Arrays.asList(s));
    }
    private static void copy(InputStream in, OutputStream out) throws IOException { byte[] b = new byte[32768]; for (int r; (r = in.read(b)) > 0; ) out.write(b, 0, r); }
}
