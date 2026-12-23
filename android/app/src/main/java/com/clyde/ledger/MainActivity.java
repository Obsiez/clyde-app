package com.clyde.ledger;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private int lastTopDp = 0;
    private int lastBottomDp = 0;
    private int lastImeDp = -1;

    private void pushSafeInsetsToWeb(int topDp, int bottomDp, int imeDp) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView wv = getBridge().getWebView();
        boolean imeChanged = imeDp != lastImeDp;
        lastImeDp = imeDp;
        final String js =
            "window.__clydeSafeTop=" + topDp + ";" +
            "window.__clydeImeHeight=" + imeDp + ";" +
            "document.documentElement.style.setProperty('--clyde-safe-top','" + topDp + "px');" +
            "document.documentElement.style.setProperty('--clyde-safe-bottom','" + bottomDp + "px');" +
            "document.documentElement.style.setProperty('--clyde-ime-bottom','" + imeDp + "px');" +
            (imeChanged ? "window.dispatchEvent(new CustomEvent('clyde-ime-changed',{detail:{imeHeight:" + imeDp + "}}));" : "");
        wv.post(() -> wv.evaluateJavascript(js, null));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);

        // Register custom native CLYDE plugins before bridge initialization
        registerPlugin(ClydeContactsPlugin.class);
        registerPlugin(ClydeBiometricPlugin.class);
        registerPlugin(ClydeSystemUiPlugin.class);
        registerPlugin(ClydeHapticsPlugin.class);
        registerPlugin(ClydeNotificationsPlugin.class);
        registerPlugin(ClydeSharePlugin.class);
        registerPlugin(ClydeSmsPlugin.class);
        registerPlugin(ClydeSoundPlugin.class);

        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Disable Android WebView's default system vibration on empty-area long press
        // (JS handles targeted long-press feedback like customer pin popup exclusively)
        // NOTE: Do NOT force LAYER_TYPE_HARDWARE on the whole WebView as that distorts backdrop-filter blur in Chromium!
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setHapticFeedbackEnabled(false);
            wv.setLongClickable(false);
            wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
            wv.setVerticalScrollBarEnabled(false);
            wv.setHorizontalScrollBarEnabled(false);
        }

        // Seamless edge-to-edge background & texture under status bar + glitch-free IME inset handling:
        // - Top inset is exposed to CSS as --clyde-safe-top so the background & grain pass right through
        //   while sticky navbars & headers stay strictly below the clock and notification icons.
        // - Bottom inset pads IME keyboard cleanly with windowSoftInputMode="adjustNothing".
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#0D0D0E"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

                float density = getResources().getDisplayMetrics().density;
                int topDp = Math.max(0, Math.round(bars.top / density));
                int bottomBarDp = Math.max(0, Math.round(bars.bottom / density));
                int imeDp = Math.max(0, Math.round(ime.bottom / density));
                int effectiveBottomCss = ime.bottom > 0 ? 0 : bottomBarDp;

                view.setPadding(bars.left, 0, bars.right, ime.bottom > 0 ? ime.bottom : bars.bottom);

                lastTopDp = topDp;
                lastBottomDp = effectiveBottomCss;
                pushSafeInsetsToWeb(topDp, effectiveBottomCss, imeDp);

                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (lastTopDp > 0) {
            pushSafeInsetsToWeb(lastTopDp, lastBottomDp, Math.max(0, lastImeDp));
        }
    }
}
