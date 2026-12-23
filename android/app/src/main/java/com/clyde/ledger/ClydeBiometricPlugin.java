package com.clyde.ledger;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.concurrent.Executor;

@CapacitorPlugin(name = "ClydeBiometric")
public class ClydeBiometricPlugin extends Plugin {

    private static final int ALLOWED_AUTHENTICATORS =
        BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK;

    @PluginMethod
    public void isAvailable(PluginCall call) {
        BiometricManager manager = BiometricManager.from(getContext());
        int canAuth = manager.canAuthenticate(ALLOWED_AUTHENTICATORS);
        JSObject ret = new JSObject();
        boolean available = (canAuth == BiometricManager.BIOMETRIC_SUCCESS);
        ret.put("available", available);
        ret.put("biometryType", available ? "fingerprint" : "none");
        ret.put("code", canAuth);
        call.resolve(ret);
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        FragmentActivity activity = getActivity();
        if (activity == null) {
            JSObject ret = new JSObject();
            ret.put("verified", false);
            ret.put("error", "ACTIVITY_UNAVAILABLE");
            call.resolve(ret);
            return;
        }

        BiometricManager manager = BiometricManager.from(getContext());
        int canAuth = manager.canAuthenticate(ALLOWED_AUTHENTICATORS);
        if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
            JSObject ret = new JSObject();
            ret.put("verified", false);
            ret.put("error", "BIOMETRIC_NOT_AVAILABLE");
            call.resolve(ret);
            return;
        }

        String title = call.getString("title", "CLYDE Security");
        String subtitle = call.getString("subtitle", "Verify your fingerprint to unlock your ledger");
        String negativeButtonText = call.getString("negativeButtonText", "Cancel");

        activity.runOnUiThread(() -> {
            Executor executor = ContextCompat.getMainExecutor(activity);
            BiometricPrompt prompt = new BiometricPrompt(
                activity,
                executor,
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        super.onAuthenticationSucceeded(result);
                        JSObject ret = new JSObject();
                        ret.put("verified", true);
                        call.resolve(ret);
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                        super.onAuthenticationError(errorCode, errString);
                        JSObject ret = new JSObject();
                        ret.put("verified", false);
                        boolean cancelled =
                            errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                            errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                            errorCode == BiometricPrompt.ERROR_CANCELED;
                        ret.put("cancelled", cancelled);
                        ret.put("error", errString.toString());
                        call.resolve(ret);
                    }

                    @Override
                    public void onAuthenticationFailed() {
                        super.onAuthenticationFailed();
                        // Keep prompt open so user can retry fingerprint
                    }
                }
            );

            BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle(subtitle)
                .setNegativeButtonText(negativeButtonText)
                .setAllowedAuthenticators(ALLOWED_AUTHENTICATORS)
                .build();

            prompt.authenticate(promptInfo);
        });
    }
}
