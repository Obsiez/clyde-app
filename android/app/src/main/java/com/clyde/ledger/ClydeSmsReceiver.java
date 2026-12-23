package com.clyde.ledger;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.telephony.SmsMessage;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONObject;

public class ClydeSmsReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !"android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) {
            return;
        }
        Bundle bundle = intent.getExtras();
        if (bundle == null) return;

        Object[] pdus = (Object[]) bundle.get("pdus");
        String format = bundle.getString("format");
        if (pdus == null || pdus.length == 0) return;

        String sender = "";
        StringBuilder fullBody = new StringBuilder();
        for (Object pdu : pdus) {
            SmsMessage msg = format != null
                ? SmsMessage.createFromPdu((byte[]) pdu, format)
                : SmsMessage.createFromPdu((byte[]) pdu);
            if (msg != null) {
                if (sender.isEmpty() && msg.getOriginatingAddress() != null) {
                    sender = msg.getOriginatingAddress();
                }
                if (msg.getMessageBody() != null) {
                    fullBody.append(msg.getMessageBody());
                }
            }
        }

        String body = fullBody.toString().trim();
        if (body.isEmpty()) return;

        SharedPreferences prefs = context.getSharedPreferences(ClydeSmsPlugin.PREFS_NAME, Context.MODE_PRIVATE);
        String bindingsRaw = prefs.getString(ClydeSmsPlugin.KEY_BINDINGS, "[]");
        String senderLower = sender.trim().toLowerCase();
        String senderCompact = senderLower.replaceAll("\\s+", "");
        String bodyLower = body.toLowerCase();

        try {
            JSONArray bindings = new JSONArray(bindingsRaw);
            for (int i = 0; i < bindings.length(); i++) {
                JSONObject b = bindings.getJSONObject(i);
                String linkedSender = b.optString("sender", "").trim().toLowerCase();
                if (linkedSender.isEmpty()) continue;
                String linkedCompact = linkedSender.replaceAll("\\s+", "");

                boolean match =
                    senderLower.equals(linkedSender) ||
                    senderLower.contains(linkedSender) ||
                    linkedSender.contains(senderLower) ||
                    (!senderCompact.isEmpty() && !linkedCompact.isEmpty() &&
                        (senderCompact.contains(linkedCompact) || linkedCompact.contains(senderCompact))) ||
                    bodyLower.contains(linkedSender);

                if (match) {
                    long receivedAt = System.currentTimeMillis();
                    String customerId = b.optString("customerId", "");
                    String customerName = b.optString("customerName", "Card");

                    // Persist to offline queue so entries are recorded even if app is closed or offline
                    JSONArray queue = new JSONArray(prefs.getString(ClydeSmsPlugin.KEY_PENDING_QUEUE, "[]"));
                    JSONObject item = new JSONObject();
                    item.put("customerId", customerId);
                    item.put("customerName", customerName);
                    item.put("sender", sender);
                    item.put("body", body);
                    item.put("receivedAt", receivedAt);
                    queue.put(item);
                    prefs.edit().putString(ClydeSmsPlugin.KEY_PENDING_QUEUE, queue.toString()).apply();

                    // Notify live WebView immediately if open
                    JSObject jsPayload = new JSObject();
                    jsPayload.put("customerId", customerId);
                    jsPayload.put("customerName", customerName);
                    jsPayload.put("sender", sender);
                    jsPayload.put("body", body);
                    jsPayload.put("receivedAt", receivedAt);
                    ClydeSmsPlugin.notifyJsOfNewSms(jsPayload);

                    // Show instant OS notification with pure-white CLYDE emblem (no right-side largeIcon)
                    try {
                        Intent openIntent = new Intent(context, MainActivity.class);
                        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                        PendingIntent pi = PendingIntent.getActivity(
                            context,
                            (int) (receivedAt & 0x7FFFFFFF),
                            openIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                        );
                        NotificationCompat.Builder nb = new NotificationCompat.Builder(context, ClydeNotificationsPlugin.CHANNEL_ID)
                            .setSmallIcon(R.drawable.ic_stat_clyde)
                            .setColor(Color.WHITE)
                            .setContentTitle("CLYDE · SMS Detected (" + customerName + ")")
                            .setContentText(body.replaceAll("\\s+", " "))
                            .setPriority(NotificationCompat.PRIORITY_HIGH)
                            .setAutoCancel(true)
                            .setContentIntent(pi);
                        NotificationManagerCompat.from(context).notify((int) (receivedAt & 0x7FFFFFFF), nb.build());
                    } catch (SecurityException ignored) {
                    }
                    break;
                }
            }
        } catch (Exception ignored) {
        }
    }
}
