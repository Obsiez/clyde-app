package com.clyde.ledger;

import android.app.Activity;
import android.graphics.Color;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ClydeSystemUi")
public class ClydeSystemUiPlugin extends Plugin {

    @PluginMethod
    public void getInsets(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve(new JSObject().put("top", 0).put("bottom", 0));
            return;
        }
        View decor = activity.getWindow() != null ? activity.getWindow().getDecorView() : null;
        if (decor == null) {
            call.resolve(new JSObject().put("top", 0).put("bottom", 0));
            return;
        }
        WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
        if (insets == null) {
            call.resolve(new JSObject().put("top", 0).put("bottom", 0));
            return;
        }
        Insets bars = insets.getInsets(
            WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
        );
        float density = activity.getResources().getDisplayMetrics().density;
        int topDp = Math.max(0, Math.round(bars.top / density));
        int bottomDp = Math.max(0, Math.round(bars.bottom / density));
        call.resolve(new JSObject().put("top", topDp).put("bottom", bottomDp));
    }

    @PluginMethod
    public void setTheme(PluginCall call) {
        String colorHex = call.getString("color", "#0D0D0E");
        boolean isDark = call.getBoolean("isDark", true);
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                int color = Color.parseColor(colorHex);
                View contentView = activity.findViewById(android.R.id.content);
                if (contentView != null) {
                    contentView.setBackgroundColor(color);
                }
                Window window = activity.getWindow();
                if (window != null) {
                    window.setStatusBarColor(Color.TRANSPARENT);
                    window.setNavigationBarColor(Color.TRANSPARENT);
                    window.getDecorView().setBackgroundColor(color);
                    WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(window, window.getDecorView());
                    controller.setAppearanceLightStatusBars(!isDark);
                    controller.setAppearanceLightNavigationBars(!isDark);
                }
            } catch (Exception ignored) {
            }
            call.resolve();
        });
    }
}
