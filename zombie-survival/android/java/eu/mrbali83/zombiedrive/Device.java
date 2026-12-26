package eu.mrbali83.zombiedrive;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import java.io.BufferedReader;
import java.io.FileReader;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/** What Android tells about the hardware, for the graphics settings and the phone test. It stays on the phone. */
final class Device {
    private Device() { }

    static String about(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("maker", Build.MANUFACTURER).put("model", Build.MODEL).put("android", Build.VERSION.RELEASE);
            o.put("soc", Build.VERSION.SDK_INT >= 31 ? Build.SOC_MANUFACTURER + " " + Build.SOC_MODEL : Build.HARDWARE);
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(m);
            o.put("ram", m.totalMem >> 20).put("gles", am.getDeviceConfigurationInfo().getGlEsVersion());
            int n = Runtime.getRuntime().availableProcessors(), most = 0, fast = 0;
            int[] mhz = new int[n];
            for (int i = 0; i < n; i++) { mhz[i] = speed(i); most = Math.max(most, mhz[i]); }
            for (int v : mhz) if (most > 0 && v > most * 3 / 4) fast++;
            o.put("cores", n).put("mhz", most).put("fast", fast);
        } catch (JSONException | RuntimeException ignored) { }
        return o.toString();
    }

    /** The top speed of one processor core in MHz, 0 when the phone does not say. */
    private static int speed(int core) {
        try (BufferedReader r = new BufferedReader(new FileReader("/sys/devices/system/cpu/cpu" + core + "/cpufreq/cpuinfo_max_freq"))) {
            return Integer.parseInt(r.readLine().trim()) / 1000;
        } catch (IOException | RuntimeException e) { return 0; }
    }

    /** level: Android's own thermal status (from Android 10), battery: degrees Celsius, free: memory in MB. */
    static String heat(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("level", Build.VERSION.SDK_INT >= 29 ? ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).getCurrentThermalStatus() : -1);
            Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b != null) o.put("battery", b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0);
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
            o.put("free", m.availMem >> 20);
        } catch (JSONException | RuntimeException ignored) { }
        return o.toString();
    }
}
