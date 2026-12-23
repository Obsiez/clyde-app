package com.clyde.ledger;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Handler;
import android.os.HandlerThread;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashMap;
import java.util.Map;

/**
 * Native UI Sound Synthesizer routed through Android's Notification / Sonification audio stream
 * (USAGE_NOTIFICATION_EVENT + CONTENT_TYPE_SONIFICATION) rather than the Media stream.
 * Pre-computes RMS-normalized 16-bit PCM micro-tones so every channel has matching perceived loudness
 * with near-zero touch latency.
 */
@CapacitorPlugin(name = "ClydeSound")
public class ClydeSoundPlugin extends Plugin {

    private static final int SAMPLE_RATE = 44100;
    private final Map<String, short[]> toneCache = new HashMap<>();
    private HandlerThread audioThread;
    private Handler audioHandler;
    private AudioTrack activeTrack;

    @Override
    public void load() {
        super.load();
        audioThread = new HandlerThread("ClydeSoundThread", android.os.Process.THREAD_PRIORITY_AUDIO);
        audioThread.start();
        audioHandler = new Handler(audioThread.getLooper());

        // All 5 UI channels normalized to the exact same RMS target inside the warm 560-860Hz band
        toneCache.put("touch", buildTone(660.0, 560.0, 14, 0.24));
        toneCache.put("click", buildTone(780.0, 620.0, 16, 0.24));
        toneCache.put("toggle", buildTone(680.0, 820.0, 20, 0.24));
        toneCache.put("swipe", buildTone(760.0, 580.0, 22, 0.24));
        toneCache.put("keypad", buildTone(720.0, 640.0, 15, 0.24));
        toneCache.put("pin_digit", buildTone(720.0, 640.0, 15, 0.24));
        toneCache.put("pin_success", buildSuccessChord(0.24));
        toneCache.put("pin_error", buildTone(360.0, 310.0, 55, 0.24));
    }

    @Override
    protected void handleOnDestroy() {
        try {
            if (activeTrack != null) {
                activeTrack.release();
                activeTrack = null;
            }
        } catch (Exception ignored) {
        }
        if (audioThread != null) {
            audioThread.quitSafely();
            audioThread = null;
        }
        super.handleOnDestroy();
    }

    private short[] buildTone(double startHz, double endHz, int durationMs, double targetRms) {
        int count = Math.max(1, (SAMPLE_RATE * durationMs) / 1000);
        double[] raw = new double[count];
        double phase = 0.0;
        double sumSq = 0.0;

        for (int i = 0; i < count; i++) {
            double progress = (double) i / (double) count;
            double freq = startHz + (endHz - startHz) * progress;
            phase += (2.0 * Math.PI * freq) / SAMPLE_RATE;

            // Fast 1.5ms attack + smooth exponential decay so zero click artifacts
            double attack = Math.min(1.0, (double) i / (SAMPLE_RATE * 0.0015));
            double decay = Math.exp(-5.5 * progress);
            double sample = Math.sin(phase) * attack * decay;
            raw[i] = sample;
            sumSq += sample * sample;
        }

        double rms = Math.sqrt(sumSq / count);
        double scale = rms > 1e-6 ? (targetRms / rms) : 1.0;

        short[] pcm = new short[count];
        for (int i = 0; i < count; i++) {
            double clamped = Math.max(-0.92, Math.min(0.92, raw[i] * scale));
            pcm[i] = (short) (clamped * Short.MAX_VALUE);
        }
        return pcm;
    }

    private short[] buildSuccessChord(double targetRms) {
        int count = (SAMPLE_RATE * 90) / 1000;
        double[] raw = new double[count];
        double p1 = 0.0;
        double p2 = 0.0;
        double sumSq = 0.0;
        int half = count / 2;

        for (int i = 0; i < count; i++) {
            double sample = 0.0;
            if (i < half) {
                double prog = (double) i / half;
                p1 += (2.0 * Math.PI * 660.0) / SAMPLE_RATE;
                sample = Math.sin(p1) * Math.min(1.0, (double) i / (SAMPLE_RATE * 0.002)) * Math.exp(-4.0 * prog);
            } else {
                double prog = (double) (i - half) / (count - half);
                p2 += (2.0 * Math.PI * 880.0) / SAMPLE_RATE;
                sample = Math.sin(p2) * Math.min(1.0, (double) (i - half) / (SAMPLE_RATE * 0.002)) * Math.exp(-4.5 * prog);
            }
            raw[i] = sample;
            sumSq += sample * sample;
        }

        double rms = Math.sqrt(sumSq / count);
        double scale = rms > 1e-6 ? (targetRms / rms) : 1.0;
        short[] pcm = new short[count];
        for (int i = 0; i < count; i++) {
            double clamped = Math.max(-0.92, Math.min(0.92, raw[i] * scale));
            pcm[i] = (short) (clamped * Short.MAX_VALUE);
        }
        return pcm;
    }

    @PluginMethod
    public void play(PluginCall call) {
        final String channel = call.getString("channel", "click");
        final float volume = Math.max(0f, Math.min(1f, call.getFloat("volume", 0.5f)));
        call.resolve();

        if (volume <= 0.005f || audioHandler == null) return;
        final short[] pcm = toneCache.getOrDefault(channel, toneCache.get("click"));
        if (pcm == null) return;

        audioHandler.post(() -> {
            try {
                if (activeTrack != null) {
                    try {
                        activeTrack.stop();
                        activeTrack.release();
                    } catch (Exception ignored) {
                    }
                    activeTrack = null;
                }

                int byteLen = pcm.length * 2;
                AudioTrack track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build())
                    .setAudioFormat(new AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(SAMPLE_RATE)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build())
                    .setBufferSizeInBytes(byteLen)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build();

                track.write(pcm, 0, pcm.length);
                track.setVolume(volume);
                track.play();
                activeTrack = track;
            } catch (Exception ignored) {
            }
        });
    }
}
