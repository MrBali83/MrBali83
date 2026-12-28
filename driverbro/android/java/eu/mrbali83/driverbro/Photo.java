package eu.mrbali83.driverbro;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.ImageDecoder;
import android.graphics.BitmapFactory;
import android.graphics.Paint;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** One picture for the driver licence, picked in the phone's own picker. The game only gets this one, made small. It needs no permission and nothing is sent anywhere. */
final class Photo {
    /** Called on any thread. */
    interface Ui { void tell(String state, String data); }

    static final int PICK = 13;
    private static final int W = 240, H = 264;
    private final Activity a;
    private final Ui ui;

    Photo(Activity a, Ui ui) { this.a = a; this.ui = ui; }

    /** Main thread. */
    void pick() {
        try { a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), PICK); }
        catch (ActivityNotFoundException e) { ui.tell("error", "This phone has no picture picker"); }
    }

    void done(int result, Intent data) {
        Uri u = data == null ? null : data.getData();
        if (result != Activity.RESULT_OK || u == null) return;
        new Thread(() -> {
            try { ui.tell("data", small(read(u))); } catch (IOException | RuntimeException | OutOfMemoryError e) { ui.tell("error", "This picture could not be opened"); }
        }).start();
    }

    private Bitmap read(Uri u) throws IOException {
        if (Build.VERSION.SDK_INT >= 28) return ImageDecoder.decodeBitmap(ImageDecoder.createSource(a.getContentResolver(), u), (d, info, s) -> { // turned the right way up by itself
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            int k = Math.max(1, Math.min(info.getSize().getWidth() / W, info.getSize().getHeight() / H));
            d.setTargetSampleSize(k);
        });
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = a.getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
        o.inJustDecodeBounds = false;
        o.inSampleSize = Math.max(1, Math.min(o.outWidth / W, o.outHeight / H));
        try (InputStream in = a.getContentResolver().openInputStream(u)) { return BitmapFactory.decodeStream(in, null, o); }
    }

    /** Cut to the shape of the card, a little above the middle where the face is. */
    private static String small(Bitmap b) throws IOException {
        if (b == null) throw new IOException("no picture");
        float k = Math.min(b.getWidth() / (float) W, b.getHeight() / (float) H);
        int w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), x = (b.getWidth() - w) / 2, y = (b.getHeight() - h) / 3;
        Bitmap c = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas v = new Canvas(c);
        v.drawColor(0xffffffff);
        v.drawBitmap(b, new Rect(x, y, x + w, y + h), new Rect(0, 0, W, H), new Paint(Paint.FILTER_BITMAP_FLAG));
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        c.compress(Bitmap.CompressFormat.JPEG, 82, o);
        return "data:image/jpeg;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    }
}
