package com.memox.learning;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private SplashScreenViewProvider launchView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
        splash.setOnExitAnimationListener(provider -> {
            launchView = provider;
            provider.getView().postDelayed(this::dismissLaunch, 8000);
            awaitFirstLayout(bridge.getWebView());
        });
    }

    private void dismissLaunch() {
        if (launchView == null || isDestroyed()) return;
        launchView.remove();
        launchView = null;
    }

    private void awaitFirstLayout(WebView view) {
        if (launchView == null || isFinishing() || isDestroyed()) return;
        view.evaluateJavascript("Boolean(document.getElementById('launch')?.offsetHeight || document.getElementById('root')?.offsetHeight)", ready -> {
            if (launchView == null || isFinishing() || isDestroyed()) return;
            if ("true".equals(ready)) {
                view.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                    @Override
                    public void onComplete(long requestId) {
                        view.evaluateJavascript("window.__launchReplay?.()", null);
                        dismissLaunch();
                    }
                });
            } else {
                view.postDelayed(() -> awaitFirstLayout(view), 50);
            }
        });
    }
}
