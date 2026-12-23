package eu.mrbali83.floorrally;

import android.content.pm.PackageManager;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** Opens the game full screen on Chrome's engine, which is what gives it camera AR. */
public class GameActivity extends LauncherActivity {
    private static final String CHROME = "com.android.chrome";

    @Override
    protected TwaLauncher createTwaLauncher() {
        // Other browsers do not offer camera AR, so use Chrome even when it is not the default.
        try {
            if (getPackageManager().getApplicationInfo(CHROME, 0).enabled) return new TwaLauncher(this, CHROME);
        } catch (PackageManager.NameNotFoundException ignored) { }
        return super.createTwaLauncher();
    }
}
