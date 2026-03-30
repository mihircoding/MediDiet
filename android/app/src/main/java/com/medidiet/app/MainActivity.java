package com.medidiet.app;

import android.os.Build;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/**
 * Large single-page WebViews often crash the GPU compositor on x86/Google emulators
 * (black screen → process death). Software layers avoid that; real devices keep default.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onResume() {
        super.onResume();
        applyWebViewStabilityTweaks();
    }

    private void applyWebViewStabilityTweaks() {
        if (bridge == null) {
            return;
        }
        WebView webView = bridge.getWebView();
        if (webView == null) {
            return;
        }
        try {
            WebSettings s = webView.getSettings();
            s.setDomStorageEnabled(true);
            // Debug builds: software layers avoid GPU/WebView crashes on many emulators (and some GPUs).
            if (BuildConfig.DEBUG || isProbablyEmulator()) {
                webView.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
            }
        } catch (Exception ignored) {
            // WebView not ready yet
        }
    }

    private static boolean isProbablyEmulator() {
        String fp = Build.FINGERPRINT != null ? Build.FINGERPRINT : "";
        String model = Build.MODEL != null ? Build.MODEL : "";
        String product = Build.PRODUCT != null ? Build.PRODUCT : "";
        String hardware = Build.HARDWARE != null ? Build.HARDWARE : "";
        return fp.startsWith("generic")
            || fp.contains("emu64")
            || fp.contains("sdk_gphone")
            || fp.contains("ranchu")
            || model.contains("Emulator")
            || model.contains("Android SDK")
            || product.contains("sdk_gphone")
            || product.contains("emulator")
            || hardware.contains("goldfish")
            || hardware.contains("ranchu");
    }
}
