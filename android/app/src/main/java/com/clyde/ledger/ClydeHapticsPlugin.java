package com.clyde.ledger;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ClydeHaptics")
public class ClydeHapticsPlugin extends Plugin {

    private Vibrator getVibrator() {
        Context ctx = getContext();
        if (ctx == null) return null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private void playEffect(Vibrator vibrator, VibrationEffect effect) {
        if (vibrator == null || effect == null) return;
        try {
            // Cancel any in-flight pulse so rapid taps never stack into accidental double/triple buzzes
            vibrator.cancel();
            // Do NOT use USAGE_TOUCH — OEM firmware (Samsung/Xiaomi/OnePlus) clamps USAGE_TOUCH amplitude.
            // USAGE_MEDIA / USAGE_GAME passes our exact duration + amplitude directly to the actuator.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                VibrationAttributes attrs = new VibrationAttributes.Builder()
                    .setUsage(VibrationAttributes.USAGE_MEDIA)
                    .build();
                vibrator.vibrate(effect, attrs);
            } else {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                vibrator.vibrate(effect, attrs);
            }
        } catch (Exception ignored) {
            try {
                vibrator.vibrate(effect);
            } catch (Exception ignored2) {
            }
        }
    }

    @PluginMethod
    public void oneShot(PluginCall call) {
        Vibrator vibrator = getVibrator();
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.resolve();
            return;
        }
        long duration = Math.max(15L, Math.min(400L, call.getInt("duration", 34)));
        int amplitude = Math.max(75, Math.min(255, call.getInt("amplitude", 180)));

        if (vibrator.hasAmplitudeControl()) {
            playEffect(vibrator, VibrationEffect.createOneShot(duration, amplitude));
        } else {
            playEffect(vibrator, VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE));
        }
        call.resolve();
    }

    @PluginMethod
    public void pattern(PluginCall call) {
        Vibrator vibrator = getVibrator();
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.resolve();
            return;
        }
        JSArray timingsArr = call.getArray("timings");
        if (timingsArr == null || timingsArr.length() == 0) {
            call.resolve();
            return;
        }
        int amplitude = Math.max(60, Math.min(255, call.getInt("amplitude", 190)));
        try {
            long[] timings = new long[timingsArr.length()];
            int[] amplitudes = new int[timingsArr.length()];
            for (int i = 0; i < timingsArr.length(); i++) {
                long raw = timingsArr.getLong(i);
                if (i % 2 == 0) {
                    timings[i] = Math.max(10L, Math.min(600L, raw));
                    amplitudes[i] = vibrator.hasAmplitudeControl() ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE;
                } else {
                    timings[i] = Math.max(30L, Math.min(600L, raw));
                    amplitudes[i] = 0;
                }
            }
            if (vibrator.hasAmplitudeControl()) {
                playEffect(vibrator, VibrationEffect.createWaveform(timings, amplitudes, -1));
            } else {
                long[] compat = new long[timings.length + 1];
                compat[0] = 0;
                System.arraycopy(timings, 0, compat, 1, timings.length);
                playEffect(vibrator, VibrationEffect.createWaveform(compat, -1));
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
