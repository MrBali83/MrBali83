package eu.mrbali83.driverbro;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Saves and opens a progress backup through Android's own file picker, so the app needs no storage permission. */
final class Backup {
    interface Ui { void tell(String state, String detail); }

    static final int SAVE = 11, OPEN = 12;
    private static final int MAX = 1 << 20;
    private final Activity a;
    private final Store store;
    private final Ui ui;
    private String text;

    Backup(Activity a, Store store, Ui ui) { this.a = a; this.store = store; this.ui = ui; }

    /** Main thread. */
    void save(String name, String text) {
        this.text = text;
        pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE);
    }

    /** Main thread. Any type, because file apps label JSON files differently. */
    void open() { pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN); }

    private void pick(Intent i, int code) {
        try { a.startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); } catch (ActivityNotFoundException e) { ui.tell("error", "this phone has no file picker"); }
    }

    void done(int code, int result, Intent data) {
        Uri u = data == null ? null : data.getData();
        if (result != Activity.RESULT_OK || u == null) { text = null; return; }
        new Thread(() -> {
            try {
                if (code == SAVE) write(u); else ui.tell("data", read(u));
            } catch (IOException | RuntimeException e) { ui.tell("error", "the file could not be " + (code == SAVE ? "saved" : "opened")); }
        }).start();
    }

    private void write(Uri u) throws IOException {
        String t = text != null ? text : store.load(); // Android may have restarted the app while the picker was open
        text = null;
        if (t.isEmpty()) throw new IOException("nothing to save");
        try (OutputStream o = a.getContentResolver().openOutputStream(u, "wt")) {
            if (o == null) throw new IOException("no stream");
            o.write(t.getBytes(StandardCharsets.UTF_8));
        }
        ui.tell("saved", "");
    }

    private String read(Uri u) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try (InputStream in = a.getContentResolver().openInputStream(u)) {
            if (in == null) throw new IOException("no stream");
            byte[] k = new byte[8192];
            for (int n; (n = in.read(k)) > 0; ) { b.write(k, 0, n); if (b.size() > MAX) return ""; }
        }
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }
}
