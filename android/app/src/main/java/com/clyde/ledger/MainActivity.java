package com.clyde.ledger;

import android.graphics.Color;
import android.graphics.Rect;
import android.os.Bundle;
import android.view.View;
import android.view.ViewTreeObserver;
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
    private int lastNavBottomPx = 0;
    private int lastLeftBarPx = 0;
    private int lastRightBarPx = 0;
    private int lastInsetsImePx = 0;

    private ViewTreeObserver.OnGlobalLayoutListener imeLayoutListener;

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

    private void applyEffectiveBottomPadding(View contentView, int imePx) {
        float density = getResources().getDisplayMetrics().density;
        int bottomBarDp = Math.max(0, Math.round(lastNavBottomPx / density));
        int imeDp = Math.max(0, Math.round(imePx / density));
        int effectiveBottomPx = Math.max(lastNavBottomPx, imePx);
        int effectiveBottomCss = imePx > lastNavBottomPx ? 0 : bottomBarDp;

        if (contentView.getPaddingBottom() != effectiveBottomPx
            || contentView.getPaddingLeft() != lastLeftBarPx
            || contentView.getPaddingRight() != lastRightBarPx) {
            contentView.setPadding(lastLeftBarPx, 0, lastRightBarPx, effectiveBottomPx);
        }

        if (imeDp != lastImeDp || effectiveBottomCss != lastBottomDp) {
            lastBottomDp = effectiveBottomCss;
            pushSafeInsetsToWeb(lastTopDp, effectiveBottomCss, imeDp);
        }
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

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#0D0D0E"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

                float density = getResources().getDisplayMetrics().density;
                lastTopDp = Math.max(0, Math.round(bars.top / density));
                lastNavBottomPx = bars.bottom;
                lastLeftBarPx = bars.left;
                lastRightBarPx = bars.right;
                lastInsetsImePx = ime.bottom;

                applyEffectiveBottomPadding(view, ime.bottom);
                return WindowInsetsCompat.CONSUMED;
            });

            // Fallback IME observer for OEM Android devices where WindowInsetsCompat.Type.ime() lags or reports 0
            imeLayoutListener = () -> {
                Rect visibleFrame = new Rect();
                contentView.getWindowVisibleDisplayFrame(visibleFrame);
                int rootHeight = contentView.getRootView().getHeight();
                if (rootHeight <= 0) return;
                int keypadHeightPx = rootHeight - visibleFrame.bottom;
                float density = getResources().getDisplayMetrics().density;
                int thresholdPx = Math.round(110 * density);
                int fallbackImePx = keypadHeightPx > thresholdPx ? keypadHeightPx : 0;
                int resolvedImePx = Math.max(lastInsetsImePx, fallbackImePx);
                applyEffectiveBottomPadding(contentView, resolvedImePx);
            };
            contentView.getViewTreeObserver().addOnGlobalLayoutListener(imeLayoutListener);
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    @Override
    public void onDestroy() {
        View contentView = findViewById(android.R.id.content);
        if (contentView != null && imeLayoutListener != null) {
            contentView.getViewTreeObserver().removeOnGlobalLayoutListener(imeLayoutListener);
        }
        super.onDestroy();
    }

    @Override
    public void onResume() {
        super.onResume();
        if (lastTopDp > 0) {
            pushSafeInsetsToWeb(lastTopDp, lastBottomDp, Math.max(0, lastImeDp));
        }
    }
}
