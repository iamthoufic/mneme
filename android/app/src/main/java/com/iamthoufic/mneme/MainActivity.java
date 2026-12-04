package com.iamthoufic.mneme;

import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SystemBarsPlugin.class);
        super.onCreate(savedInstanceState);
        // Phones stay upright (the tab bar would eat half of a landscape phone screen);
        // tablets and foldables (600dp and wider) rotate freely.
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
    }

    /**
     * Paints the area behind the status and navigation bars in the page's background colour and
     * picks light or dark bar icons, so the app looks seamless in both themes (the page itself
     * sits between the bars: capacitor.config.json sets adjustMarginsForEdgeToEdge to "force").
     */
    @CapacitorPlugin(name = "SystemBars")
    public static class SystemBarsPlugin extends Plugin {
        @PluginMethod
        public void setColors(PluginCall call) {
            String hex = call.getString("color", "#0f0f0e");
            boolean light = Boolean.TRUE.equals(call.getBoolean("light", false));
            getActivity().runOnUiThread(() -> {
                try {
                    int color = Color.parseColor(hex);
                    Window w = getActivity().getWindow();
                    View decor = w.getDecorView();
                    decor.setBackgroundColor(color);
                    w.setStatusBarColor(color);
                    w.setNavigationBarColor(color);
                    WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, decor);
                    c.setAppearanceLightStatusBars(light);
                    c.setAppearanceLightNavigationBars(light);
                    call.resolve();
                } catch (Exception e) {
                    call.reject(e.getMessage());
                }
            });
        }
    }
}
