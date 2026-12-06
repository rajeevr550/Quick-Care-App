package com.quickcare.sultanganj;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStart() {
        super.onStart();
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setWebViewClient(new BridgeWebViewClient(this.bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri uri = request.getUrl();
                    if (uri != null && handleExternalIntent(uri)) {
                        return true;
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Deprecated
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, String url) {
                    if (url != null && handleExternalIntent(Uri.parse(url))) {
                        return true;
                    }
                    return super.shouldOverrideUrlLoading(view, url);
                }
            });
        }
    }

    private boolean handleExternalIntent(Uri uri) {
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
        String path = uri.getPath() != null ? uri.getPath().toLowerCase() : "";

        boolean isPhone = "tel".equals(scheme);
        boolean isDirectExternalScheme =
            "mailto".equals(scheme) ||
            "sms".equals(scheme) ||
            "whatsapp".equals(scheme) ||
            "geo".equals(scheme);
        boolean isWhatsAppWeb =
            host.equals("wa.me") ||
            host.equals("api.whatsapp.com") ||
            host.endsWith(".whatsapp.com");
        boolean isGoogleMaps =
            host.equals("maps.google.com") ||
            host.equals("maps.app.goo.gl") ||
            ((host.equals("www.google.com") || host.equals("google.com")) && path.startsWith("/maps"));

        if (!isPhone && !isDirectExternalScheme && !isWhatsAppWeb && !isGoogleMaps) {
            return false;
        }

        try {
            Intent intent = new Intent(isPhone ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException ignored) {
            return false;
        }
    }
}
