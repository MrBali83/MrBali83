package com.brobdbre.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothSocket;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ArrayAdapter;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@SuppressLint("MissingPermission")
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805f9b34fb");
    static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    WebView web;
    final Handler ui = new Handler(Looper.getMainLooper());
    final ExecutorService io = Executors.newSingleThreadExecutor();
    BluetoothAdapter bt;

    // BLE state
    BluetoothGatt gatt;
    int connectCb;
    final ArrayDeque<Runnable> ops = new ArrayDeque<>();
    int opCb;
    boolean opBusy;

    // Classic state
    BluetoothSocket sock;
    OutputStream out;

    Runnable afterPerms;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        BluetoothManager m = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
        bt = m == null ? null : m.getAdapter();

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        web.setBackgroundColor(0xFF0A0B0D);
        web.addJavascriptInterface(this, "NB");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return loader.shouldInterceptRequest(u.buildUpon().path("/www" + u.getPath()).build());
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
        withPerms(null);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        bleClose();
        serClose();
        super.onDestroy();
    }

    // ---- permissions ----
    String[] perms() {
        if (Build.VERSION.SDK_INT >= 31) return new String[]{Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT};
        return new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
    }

    void withPerms(Runnable r) {
        List<String> need = new ArrayList<>();
        for (String p : perms()) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p);
        if (need.isEmpty()) { if (r != null) r.run(); return; }
        afterPerms = r;
        requestPermissions(need.toArray(new String[0]), 1);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] res) {
        Runnable r = afterPerms;
        afterPerms = null;
        if (r != null) r.run();
    }

    // ---- JS callbacks ----
    void js(final String code) {
        ui.post(() -> web.evaluateJavascript(code, null));
    }

    void ok(int id, String data) {
        js("__nb.cb(" + id + ",true," + JSONObject.quote(data == null ? "" : data) + ")");
    }

    void fail(int id, String name, String msg) {
        js("__nb.cb(" + id + ",false," + JSONObject.quote(name + ":" + msg) + ")");
    }

    boolean ready(int id) {
        if (bt == null) { fail(id, "NotFoundError", "This phone has no Bluetooth."); return false; }
        for (String p : perms()) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
            fail(id, "NotAllowedError", "Bluetooth permission was not granted. Allow Nearby devices for BROBDBRE in Android settings.");
            return false;
        }
        if (!bt.isEnabled()) {
            try { startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)); } catch (Exception e) { }
            fail(id, "NotFoundError", "Turn Bluetooth on and try again.");
            return false;
        }
        return true;
    }

    static String nameOf(BluetoothDevice d) {
        String n = d.getName();
        return n == null || n.isEmpty() ? d.getAddress() : n;
    }

    // ---- BLE ----
    @JavascriptInterface
    public void bleRequest(final int id) {
        ui.post(() -> withPerms(() -> {
            if (!ready(id)) return;
            final BluetoothLeScanner sc = bt.getBluetoothLeScanner();
            if (sc == null) { fail(id, "NotFoundError", "Bluetooth scanner unavailable."); return; }
            final List<BluetoothDevice> devs = new ArrayList<>();
            final ArrayAdapter<String> ad = new ArrayAdapter<>(this, android.R.layout.select_dialog_item);
            final boolean[] done = {false};
            final ScanCallback cb = new ScanCallback() {
                @Override
                public void onScanResult(int t, ScanResult r) {
                    BluetoothDevice d = r.getDevice();
                    for (BluetoothDevice x : devs) if (x.getAddress().equals(d.getAddress())) return;
                    devs.add(d);
                    ad.add(nameOf(d) + "   (" + r.getRssi() + " dBm)");
                }
            };
            final AlertDialog dlg = new AlertDialog.Builder(this)
                    .setTitle("Choose your adapter (scanning…)")
                    .setAdapter(ad, (di, i) -> {
                        done[0] = true;
                        try { sc.stopScan(cb); } catch (Exception e) { }
                        BluetoothDevice d = devs.get(i);
                        try {
                            ok(id, new JSONObject().put("id", d.getAddress()).put("name", d.getName() == null ? "" : d.getName()).toString());
                        } catch (Exception e) { fail(id, "NotFoundError", e.toString()); }
                    })
                    .setNegativeButton("Cancel", null)
                    .create();
            dlg.setOnDismissListener(di -> {
                try { sc.stopScan(cb); } catch (Exception e) { }
                if (!done[0]) fail(id, "NotFoundError", "User cancelled the requestDevice() chooser.");
            });
            dlg.show();
            sc.startScan(cb);
        }));
    }

    @JavascriptInterface
    public void bleConnect(final int id, final String addr) {
        ui.post(() -> {
            if (!ready(id)) return;
            bleClose();
            connectCb = id;
            BluetoothDevice d = bt.getRemoteDevice(addr);
            gatt = d.connectGatt(this, false, gcb, BluetoothDevice.TRANSPORT_LE);
        });
    }

    @JavascriptInterface
    public void bleClose() {
        ui.post(() -> {
            if (gatt != null) { try { gatt.disconnect(); gatt.close(); } catch (Exception e) { } }
            gatt = null;
            ops.clear();
            opBusy = false;
        });
    }

    final BluetoothGattCallback gcb = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            if (state == BluetoothProfile.STATE_CONNECTED) {
                ui.postDelayed(g::discoverServices, 300);
            } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                ui.post(() -> {
                    if (connectCb != 0) { fail(connectCb, "NetworkError", "Connection failed (" + status + ")."); connectCb = 0; }
                    if (gatt == g) { g.close(); gatt = null; ops.clear(); opBusy = false; js("__nb.bleLost()"); }
                });
            }
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int status) {
            try {
                JSONArray a = new JSONArray();
                for (BluetoothGattService s : g.getServices()) {
                    JSONArray cs = new JSONArray();
                    for (BluetoothGattCharacteristic c : s.getCharacteristics())
                        cs.put(new JSONObject().put("uuid", c.getUuid().toString()).put("props", c.getProperties()));
                    a.put(new JSONObject().put("uuid", s.getUuid().toString()).put("chars", cs));
                }
                final String r = a.toString();
                ui.post(() -> { if (connectCb != 0) { ok(connectCb, r); connectCb = 0; } });
            } catch (Exception e) {
                ui.post(() -> { if (connectCb != 0) { fail(connectCb, "NetworkError", e.toString()); connectCb = 0; } });
            }
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] v = c.getValue();
            if (v == null) return;
            String key = c.getService().getUuid() + "/" + c.getUuid();
            js("__nb.ble(" + JSONObject.quote(key) + ",'" + Base64.encodeToString(v, Base64.NO_WRAP) + "')");
        }

        @Override
        public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            ui.post(() -> opDone(status == BluetoothGatt.GATT_SUCCESS, "Write failed (" + status + ")."));
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            ui.post(() -> opDone(status == BluetoothGatt.GATT_SUCCESS, "Notify setup failed (" + status + ")."));
        }
    };

    // GATT operations must run one at a time.
    void queue(Runnable r) {
        ops.add(r);
        next();
    }

    void next() {
        if (opBusy || ops.isEmpty()) return;
        opBusy = true;
        ops.poll().run();
    }

    void opDone(boolean good, String msg) {
        if (!opBusy) return;
        opBusy = false;
        int id = opCb;
        opCb = 0;
        if (id != 0) { if (good) ok(id, ""); else fail(id, "NetworkError", msg); }
        next();
    }

    BluetoothGattCharacteristic chr(String s, String c) {
        if (gatt == null) return null;
        BluetoothGattService sv = gatt.getService(UUID.fromString(s));
        return sv == null ? null : sv.getCharacteristic(UUID.fromString(c));
    }

    @JavascriptInterface
    public void bleNotify(final int id, final String s, final String c) {
        ui.post(() -> queue(() -> {
            opCb = id;
            BluetoothGattCharacteristic ch = chr(s, c);
            if (ch == null || !gatt.setCharacteristicNotification(ch, true)) { opDone(false, "Notify not available."); return; }
            BluetoothGattDescriptor d = ch.getDescriptor(CCCD);
            if (d == null) { opDone(true, ""); return; }
            boolean ind = (ch.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) == 0;
            d.setValue(ind ? BluetoothGattDescriptor.ENABLE_INDICATION_VALUE : BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            if (!gatt.writeDescriptor(d)) opDone(false, "Notify setup failed.");
        }));
    }

    @JavascriptInterface
    public void bleWrite(final int id, final String s, final String c, final String data, final boolean resp) {
        final byte[] v = Base64.decode(data, Base64.DEFAULT);
        ui.post(() -> queue(() -> {
            opCb = id;
            BluetoothGattCharacteristic ch = chr(s, c);
            if (ch == null) { opDone(false, "Not connected."); return; }
            ch.setWriteType(resp ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
            ch.setValue(v);
            if (!gatt.writeCharacteristic(ch)) opDone(false, "Write failed.");
        }));
    }

    // ---- Classic Bluetooth (SPP) ----
    @JavascriptInterface
    public void serRequest(final int id) {
        ui.post(() -> withPerms(() -> {
            if (!ready(id)) return;
            final List<BluetoothDevice> devs = new ArrayList<>(bt.getBondedDevices());
            if (devs.isEmpty()) { fail(id, "NotFoundError", "No paired devices."); return; }
            String[] names = new String[devs.size()];
            for (int i = 0; i < names.length; i++) names[i] = nameOf(devs.get(i)) + "\n" + devs.get(i).getAddress();
            final boolean[] done = {false};
            AlertDialog dlg = new AlertDialog.Builder(this)
                    .setTitle("Choose your paired adapter")
                    .setItems(names, (di, i) -> { done[0] = true; ok(id, devs.get(i).getAddress()); })
                    .setNegativeButton("Cancel", null)
                    .create();
            dlg.setOnDismissListener(di -> { if (!done[0]) fail(id, "NotFoundError", "No port selected."); });
            dlg.show();
        }));
    }

    @JavascriptInterface
    public void serOpen(final int id, final String addr) {
        if (!ready(id)) return;
        serClose();
        io.execute(() -> {
            BluetoothDevice d = bt.getRemoteDevice(addr);
            try { bt.cancelDiscovery(); } catch (Exception e) { }
            BluetoothSocket s = null;
            Exception last = null;
            for (int attempt = 0; attempt < 3 && s == null; attempt++) {
                BluetoothSocket t = null;
                try {
                    if (attempt == 0) t = d.createRfcommSocketToServiceRecord(SPP);
                    else if (attempt == 1) t = d.createInsecureRfcommSocketToServiceRecord(SPP);
                    else t = (BluetoothSocket) d.getClass().getMethod("createRfcommSocket", int.class).invoke(d, 1);
                    t.connect();
                    s = t;
                } catch (Exception e) {
                    last = e;
                    try { if (t != null) t.close(); } catch (Exception x) { }
                }
            }
            if (s == null) { fail(id, "NetworkError", String.valueOf(last)); return; }
            try {
                sock = s;
                out = s.getOutputStream();
                final InputStream in = s.getInputStream();
                final BluetoothSocket mine = s;
                new Thread(() -> {
                    byte[] buf = new byte[1024];
                    try {
                        for (;;) {
                            int n = in.read(buf);
                            if (n < 0) break;
                            if (n > 0) js("__nb.ser('" + Base64.encodeToString(buf, 0, n, Base64.NO_WRAP) + "')");
                        }
                    } catch (Exception e) { }
                    if (sock == mine) { sock = null; out = null; }
                    try { mine.close(); } catch (Exception e) { }
                    js("__nb.serEnd()");
                }).start();
                ok(id, "");
            } catch (Exception e) {
                fail(id, "NetworkError", e.toString());
            }
        });
    }

    @JavascriptInterface
    public void serWrite(final int id, final String data) {
        final byte[] v = Base64.decode(data, Base64.DEFAULT);
        io.execute(() -> {
            try {
                if (out == null) throw new Exception("Not connected.");
                out.write(v);
                out.flush();
                ok(id, "");
            } catch (Exception e) {
                fail(id, "NetworkError", e.getMessage());
            }
        });
    }

    @JavascriptInterface
    public void serClose() {
        BluetoothSocket s = sock;
        sock = null;
        out = null;
        if (s != null) try { s.close(); } catch (Exception e) { }
    }

    // ---- Share ----
    @JavascriptInterface
    public void shareText(int id, String text, String title) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_SUBJECT, title);
        startActivity(Intent.createChooser(i, title.isEmpty() ? "Share" : title));
        ok(id, "");
    }

    @JavascriptInterface
    public void shareFile(int id, String data, String name, String mime, String title) {
        try {
            File dir = new File(getCacheDir(), "shared");
            dir.mkdirs();
            File f = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(data, Base64.DEFAULT)); }
            Uri u = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u)
                    .putExtra(Intent.EXTRA_SUBJECT, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, title.isEmpty() ? "Share" : title));
            ok(id, "");
        } catch (Exception e) {
            fail(id, "DataError", e.toString());
        }
    }
}
