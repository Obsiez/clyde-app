package com.clyde.ledger;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "ClydeShare")
public class ClydeSharePlugin extends Plugin {

    @PluginMethod
    public void shareFile(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("CONTEXT_UNAVAILABLE");
            return;
        }
        String base64 = call.getString("base64", "");
        String fileName = call.getString("fileName", "receipt.pdf");
        String mimeType = call.getString("mimeType", "application/pdf");
        String title = call.getString("title", "Share Receipt");
        String text = call.getString("text", "");

        if (base64 == null || base64.isEmpty()) {
            call.reject("EMPTY_FILE");
            return;
        }

        try {
            int commaIdx = base64.indexOf(',');
            String pureBase64 = commaIdx >= 0 ? base64.substring(commaIdx + 1) : base64;
            byte[] bytes = Base64.decode(pureBase64, Base64.DEFAULT);

            File shareDir = new File(ctx.getCacheDir(), "shared_receipts");
            if (!shareDir.exists()) {
                shareDir.mkdirs();
            }
            String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
            File outFile = new File(shareDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }

            Uri uri = FileProvider.getUriForFile(
                ctx,
                ctx.getPackageName() + ".fileprovider",
                outFile
            );

            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType(mimeType);
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            if (text != null && !text.isEmpty()) {
                shareIntent.putExtra(Intent.EXTRA_TEXT, text);
            }
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, title);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("shared", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("SHARE_FAILED: " + e.getMessage());
        }
    }

    /**
     * Saves PDF, PNG receipts, QR images, JSON backups, or CSV exports directly into
     * the device's public Downloads/CLYDE folder (MediaStore on API 29+, Downloads dir on legacy).
     */
    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("CONTEXT_UNAVAILABLE");
            return;
        }
        String base64 = call.getString("base64", "");
        String textContent = call.getString("textContent", null);
        String fileName = call.getString("fileName", "clyde_export.bin");
        String mimeType = call.getString("mimeType", "application/octet-stream");

        byte[] bytes;
        try {
            if (textContent != null) {
                bytes = textContent.getBytes(StandardCharsets.UTF_8);
            } else if (base64 != null && !base64.isEmpty()) {
                int commaIdx = base64.indexOf(',');
                String pureBase64 = commaIdx >= 0 ? base64.substring(commaIdx + 1) : base64;
                bytes = Base64.decode(pureBase64, Base64.DEFAULT);
            } else {
                call.reject("EMPTY_FILE");
                return;
            }
        } catch (Exception e) {
            call.reject("DECODE_FAILED: " + e.getMessage());
            return;
        }

        String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CLYDE");
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("MEDIASTORE_INSERT_FAILED");
                    return;
                }
                try (OutputStream os = resolver.openOutputStream(uri)) {
                    if (os == null) {
                        resolver.delete(uri, null, null);
                        call.reject("OUTPUT_STREAM_NULL");
                        return;
                    }
                    os.write(bytes);
                    os.flush();
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, values, null, null);

                JSObject ret = new JSObject();
                ret.put("saved", true);
                ret.put("fileName", safeName);
                ret.put("path", "Downloads/CLYDE/" + safeName);
                call.resolve(ret);
                return;
            }

            File downloadsRoot = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File clydeDir = new File(downloadsRoot, "CLYDE");
            if (!clydeDir.exists()) {
                clydeDir.mkdirs();
            }
            File outFile = new File(clydeDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("fileName", safeName);
            ret.put("path", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("DOWNLOAD_SAVE_FAILED: " + e.getMessage());
        }
    }
}
