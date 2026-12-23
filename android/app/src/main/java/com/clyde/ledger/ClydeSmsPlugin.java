package com.clyde.ledger;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "ClydeSms",
    permissions = {
        @Permission(
            alias = "sms",
            strings = {
                Manifest.permission.RECEIVE_SMS,
                Manifest.permission.READ_SMS
            }
        )
    }
)
public class ClydeSmsPlugin extends Plugin {

    public static final String PREFS_NAME = "clyde_bank_sms_prefs";
    public static final String KEY_BINDINGS = "bindings";
    public static final String KEY_PENDING_QUEUE = "pending_queue";

    private static ClydeSmsPlugin activeInstance;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static void notifyJsOfNewSms(JSObject payload) {
        if (activeInstance != null) {
            activeInstance.notifyListeners("bankSmsReceived", payload);
        }
    }

    @PluginMethod
    public void ensurePermission(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.resolve(new JSObject().put("granted", false));
            return;
        }
        boolean hasReceive = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED;
        boolean hasRead = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED;
        if (hasReceive && hasRead) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = ctx != null &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED;
        call.resolve(new JSObject().put("granted", granted));
    }

    @PluginMethod
    public void syncBindings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.resolve();
            return;
        }
        JSArray bindings = call.getArray("bindings");
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_BINDINGS, bindings != null ? bindings.toString() : "[]").apply();
        call.resolve();
    }

    @PluginMethod
    public void drainPendingSms(PluginCall call) {
        Context ctx = getContext();
        JSArray out = new JSArray();
        if (ctx == null) {
            call.resolve(new JSObject().put("items", out));
            return;
        }
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING_QUEUE, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                JSObject item = new JSObject();
                item.put("customerId", obj.optString("customerId", ""));
                item.put("customerName", obj.optString("customerName", ""));
                item.put("sender", obj.optString("sender", ""));
                item.put("body", obj.optString("body", ""));
                item.put("receivedAt", obj.optLong("receivedAt", System.currentTimeMillis()));
                out.put(item);
            }
        } catch (Exception ignored) {
        }
        prefs.edit().putString(KEY_PENDING_QUEUE, "[]").apply();
        call.resolve(new JSObject().put("items", out));
    }

    /**
     * Reads recent distinct SMS senders from device inbox so user can pick their bank/provider
     * cleanly from a list rather than typing sender IDs manually.
     */
    @PluginMethod
    public void getRecentSmsSenders(PluginCall call) {
        Context ctx = getContext();
        JSArray senders = new JSArray();
        if (ctx == null) {
            call.resolve(new JSObject().put("senders", senders).put("granted", false));
            return;
        }
        boolean hasRead = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED;
        if (!hasRead) {
            call.resolve(new JSObject().put("senders", senders).put("granted", false));
            return;
        }

        Cursor cursor = null;
        try {
            Uri uri = Uri.parse("content://sms/inbox");
            cursor = ctx.getContentResolver().query(
                uri,
                new String[]{"address", "body", "date"},
                null,
                null,
                "date DESC"
            );
            if (cursor != null) {
                java.util.LinkedHashMap<String, JSObject> seen = new java.util.LinkedHashMap<>();
                int scanned = 0;
                while (cursor.moveToNext() && scanned < 220 && seen.size() < 40) {
                    scanned++;
                    String address = cursor.getString(0);
                    String body = cursor.getString(1);
                    long dateMs = cursor.getLong(2);
                    if (address == null) continue;
                    String trimmed = address.trim();
                    if (trimmed.isEmpty()) continue;
                    String key = trimmed.toUpperCase();
                    if (!seen.containsKey(key)) {
                        JSObject obj = new JSObject();
                        obj.put("sender", trimmed);
                        String preview = body != null ? body.replaceAll("\\s+", " ").trim() : "";
                        if (preview.length() > 90) preview = preview.substring(0, 87) + "...";
                        obj.put("preview", preview);
                        obj.put("date", dateMs);
                        seen.put(key, obj);
                    }
                }
                for (JSObject item : seen.values()) {
                    senders.put(item);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Exception ignored) {
                }
            }
        }
        call.resolve(new JSObject().put("senders", senders).put("granted", true));
    }
}
