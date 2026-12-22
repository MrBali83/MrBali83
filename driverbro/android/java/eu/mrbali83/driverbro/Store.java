package eu.mrbali83.driverbro;

import android.content.Context;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;

/**
 * Keeps the progress in a file of our own. WebView's localStorage reaches the disk late, so progress
 * was lost when Android stopped the app, for example while installing an update.
 */
final class Store {
    private static final int MAX = 1 << 20;
    private final AtomicFile file;
    private final File dir, scanned;

    Store(Context c) {
        file = new AtomicFile(new File(c.getFilesDir(), "save.json"));
        scanned = new File(c.getFilesDir(), "recovered");
        dir = new File(c.getDataDir(), "app_webview");
    }

    /** Returns only after the data is on the disk. */
    @JavascriptInterface public synchronized boolean save(String json) {
        if (json == null || json.length() > MAX) return false;
        FileOutputStream o = null;
        try {
            o = file.startWrite();
            o.write(json.getBytes(StandardCharsets.UTF_8));
            file.finishWrite(o);
            return true;
        } catch (IOException e) {
            if (o != null) file.failWrite(o);
            return false;
        }
    }

    @JavascriptInterface public synchronized String load() {
        try { return new String(file.readFully(), StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
    }

    /** Once per install: km records that older versions left in WebView's own database files, as a JSON list. */
    @JavascriptInterface public synchronized String oldRecords() {
        JSONArray out = new JSONArray();
        try {
            if (!scanned.createNewFile()) return "[]";
            scan(dir, out, 0);
        } catch (IOException ignored) { }
        return out.toString();
    }

    private static void scan(File f, JSONArray out, int depth) throws IOException {
        File[] l = f.listFiles();
        if (l != null) { if (depth < 6) for (File k : l) scan(k, out, depth + 1); return; }
        String n = f.getName();
        if (!f.getPath().contains("Local Storage") || !(n.endsWith(".log") || n.endsWith(".ldb")) || f.length() > 16 * MAX) return;
        Matcher m = Pattern.compile("\"km\":(\\{[^{}]{2,400}\\})").matcher(new String(Files.readAllBytes(f.toPath()), StandardCharsets.ISO_8859_1));
        while (m.find() && out.length() < 5000) out.put(m.group(1));
    }
}
