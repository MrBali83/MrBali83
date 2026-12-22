package eu.mrbali83.driverbro;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

/** One approximate position for the real weather option. Asks for permission only when the player turned that on. */
final class Place {
    interface Ui { void found(String state, double lat, double lon); }

    static final int ASK = 7;
    private static final long FRESH = 2 * 3600000L, WAIT = 20000;
    private final Activity a;
    private final Ui ui;
    private final Handler main = new Handler(Looper.getMainLooper());
    private LocationListener busy;

    Place(Activity a, Ui ui) { this.a = a; this.ui = ui; }

    /** Main thread. State "ok", "denied" (no permission), "off" (location switched off) or "slow". */
    void find(boolean ask) {
        if (a.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            if (ask) a.requestPermissions(new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, ASK); else ui.found("denied", 0, 0);
            return;
        }
        locate();
    }

    void answered(int[] results) {
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) locate();
        else ui.found("denied", 0, 0);
    }

    private void locate() {
        LocationManager m = (LocationManager) a.getSystemService(Context.LOCATION_SERVICE);
        try {
            Location best = null;
            String use = null;
            for (String p : m.getProviders(true)) {
                Location l = m.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                if (!LocationManager.PASSIVE_PROVIDER.equals(p) && (use == null || LocationManager.NETWORK_PROVIDER.equals(p) || "fused".equals(p))) use = p;
            }
            if (best != null && System.currentTimeMillis() - best.getTime() < FRESH) { ui.found("ok", best.getLatitude(), best.getLongitude()); return; }
            if (use == null) { ui.found("off", 0, 0); return; }
            stop();
            final Location old = best;
            busy = new LocationListener() {
                @Override public void onLocationChanged(Location l) { stop(); ui.found("ok", l.getLatitude(), l.getLongitude()); }
                @Override public void onStatusChanged(String p, int s, Bundle b) { } // these three have no default before Android 11
                @Override public void onProviderEnabled(String p) { }
                @Override public void onProviderDisabled(String p) { }
            };
            final LocationListener mine = busy;
            m.requestLocationUpdates(use, 0, 0, mine, Looper.getMainLooper());
            main.postDelayed(() -> {
                if (busy != mine) return;
                stop();
                if (old != null) ui.found("ok", old.getLatitude(), old.getLongitude()); else ui.found("slow", 0, 0); // yesterday's place beats none
            }, WAIT);
        } catch (SecurityException e) { ui.found("denied", 0, 0); }
    }

    void stop() {
        if (busy != null) ((LocationManager) a.getSystemService(Context.LOCATION_SERVICE)).removeUpdates(busy);
        busy = null;
    }
}
