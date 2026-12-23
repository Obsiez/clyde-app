package com.clyde.ledger;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;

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
            // Strip data URL prefix if present
            int commaIdx = base64.indexOf(',');
            String pureBase64 = commaIdx >= 0 ? base64.substring(commaIdx + 1) : base64;
            byte[] bytes = Base64.decode(pureBase64, Base64.DEFAULT);

            File shareDir = new File(ctx.getCacheDir(), "shared_receipts");
            if (!shareDir.exists()) {
                shareDir.mkdirs();
            }
            // Sanitize file name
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
}
