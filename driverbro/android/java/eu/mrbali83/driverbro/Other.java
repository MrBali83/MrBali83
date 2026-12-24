package eu.mrbali83.driverbro;

import android.content.Context;
import android.content.pm.PackageManager;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Reads the progress of another of our games. It answers only apps signed with our key, and we only believe an app that has the same one. */
final class Other {
    private static final int MAX = 1 << 20;

    static String save(Context c, String game) {
        if (c.getPackageManager().checkSignatures(c.getPackageName(), game) != PackageManager.SIGNATURE_MATCH) return "";
        try (InputStream in = c.getContentResolver().openInputStream(Uri.parse("content://" + game + ".progress/save.json"))) {
            if (in == null) return "";
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > MAX) return ""; }
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; } // an older version without a provider, or nothing saved yet
    }
}
