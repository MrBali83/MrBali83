package eu.mrbali83.driverbro;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.ParcelFileDescriptor;
import android.os.Process;
import java.io.File;
import java.io.FileNotFoundException;

/**
 * Lets our other games read the progress, and nothing else: one file, read only, and only for apps signed
 * with the same key. The file is opened directly, because a second AtomicFile could undo a save in progress.
 */
public final class Progress extends ContentProvider {
    @Override public boolean onCreate() { return true; }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (getContext().getPackageManager().checkSignatures(Binder.getCallingUid(), Process.myUid()) != PackageManager.SIGNATURE_MATCH)
            throw new SecurityException("Only for apps by the same maker");
        if (!"r".equals(mode)) throw new SecurityException("Read only");
        if (!"/save.json".equals(uri.getPath())) throw new FileNotFoundException("No such file");
        return ParcelFileDescriptor.open(new File(getContext().getFilesDir(), "save.json"), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public String getType(Uri uri) { return null; }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { throw no(); }
    @Override public Uri insert(Uri u, ContentValues v) { throw no(); }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw no(); }
    @Override public int delete(Uri u, String s, String[] a) { throw no(); }
    private static UnsupportedOperationException no() { return new UnsupportedOperationException("Read only"); }
}
