package dev.paul1064.amenti;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.webkit.JavascriptInterface;

/**
 * Native Haptics Bridge für Worte der Macht (KININIGEN), Kurven-Dash und Schutzkreise.
 */
public class AmentiNativeBridge {
    private final Context context;

    public AmentiNativeBridge(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public void vibrate(String patternCsv) {
        if (patternCsv == null || patternCsv.isEmpty()) return;
        try {
            String[] parts = patternCsv.split(",");
            long[] timings = new long[parts.length + 1];
            timings[0] = 0L;
            for (int i = 0; i < parts.length; i++) {
                timings[i + 1] = Math.max(5L, Math.min(500L, Long.parseLong(parts[i].trim())));
            }

            Vibrator vibrator = resolveVibrator();
            if (vibrator == null || !vibrator.hasVibrator()) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (timings.length == 2) {
                    vibrator.vibrate(VibrationEffect.createOneShot(timings[1], VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate(VibrationEffect.createWaveform(timings, -1));
                }
            } else {
                vibrator.vibrate(timings, -1);
            }
        } catch (Exception ignored) {
        }
    }

    private Vibrator resolveVibrator() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
    }
}
