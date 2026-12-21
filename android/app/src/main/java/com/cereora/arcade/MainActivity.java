package com.cereora.arcade;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

public final class MainActivity extends ComponentActivity {
    static final String ORIGIN = "https://cereora.com";
    static final String START = ORIGIN + "/index.html#/home";
    private static final Pattern APIS = Pattern.compile(
        "/api/(me|register|login|logout|reset-password|recovery|delete-account|launch|session|preference|rift|skyspell|mine|draw|heist|sunfall)");
    private static final String CSP = "default-src 'self'; script-src 'self'; connect-src 'self'; " +
        "img-src 'self' data: blob:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; " +
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'";
    private static final String BACK = """
        (() => {
          const dialog=document.querySelector('dialog[open]');
          if(dialog) { dialog.close(); return true; }
          const button=document.querySelector('[data-resume], [data-pause]');
          if(button && button.getClientRects().length && !button.disabled){button.click();return true;}
          return false;
        })()
        """;
    WebView arcade;
    private byte[] pending;
    private final ActivityResultLauncher<Intent> saveFile = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(), result -> {
            byte[] bytes = pending;
            pending = null;
            if (result.getResultCode() != RESULT_OK || result.getData() == null) return;
            Uri dest = result.getData().getData();
            if (dest == null || !"content".equals(dest.getScheme()) || bytes == null) {
                inform("Please export again."); return;
            }
            new Thread(() -> {
                try (OutputStream stream = getContentResolver().openOutputStream(dest,"wt")) {
                    if (stream == null) throw new IOException("No destination");
                    stream.write(bytes);
                } catch (IOException | RuntimeException e) {
                    runOnUiThread(() -> inform("Could not save. Try another folder.")); return;
                }
                runOnUiThread(() -> inform("Export saved."));
            }).start();
        });

    private void inform(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    static boolean firstParty(Uri u) {
        return "https".equals(u.getScheme()) && "cereora.com".equals(u.getEncodedAuthority());
    }
    static boolean api(Uri u, String method, boolean mainFrame) {
        return !mainFrame && firstParty(u) && u.getEncodedQuery() == null &&
            APIS.matcher(u.getEncodedPath()).matches() &&
            ("/api/me".equals(u.getEncodedPath()) ? "GET" : "POST").equals(method);
    }
    static boolean document(Uri u) {
        return firstParty(u) && ("/".equals(u.getEncodedPath()) || "/index.html".equals(u.getEncodedPath()));
    }
    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain","UTF-8",403,"Unavailable",
            Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        arcade = new WebView(this);
        arcade.setBackgroundColor(Color.rgb(11,13,16));
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(arcade);
        setContentView(frame);
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        WebSettings settings = arcade.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(arcade,false);
        WebViewAssetLoader.AssetsPathHandler assets = new WebViewAssetLoader.AssetsPathHandler(this);
        // A local document and local scripts, with same-origin requests to the existing API only.
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .setDomain("cereora.com")
            .addPathHandler("/", path -> assets.handle(path.isEmpty() ? "index.html" : path))
            .build();
        arcade.setWebChromeClient(new WebChromeClient());
        arcade.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (firstParty(u) && "/credits/audio-credits.txt".equals(u.getEncodedPath())) {
                    showCredits(); return true;
                }
                return !request.isForMainFrame() || !document(u);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (api(u,req.getMethod(),req.isForMainFrame())) return null;
                if (!firstParty(u) || !"GET".equals(req.getMethod())) return denied();
                String p = u.getEncodedPath();
                if (p == null || p.contains("..") || p.contains("%2f") || p.contains("%2F")) return denied();
                if (!document(u) && (req.isForMainFrame() ||
                     !(p.startsWith("/assets/") || p.startsWith("/credits/") || p.equals("/manifest.webmanifest")))) return denied();
                WebResourceResponse local = loader.shouldInterceptRequest(u);
                if (local == null || local.getData() == null) return denied();
                if (p.endsWith(".js")) local.setMimeType("text/javascript");
                if (p.endsWith(".woff2")) local.setMimeType("font/woff2");
                if (p.endsWith(".svg")) local.setMimeType("image/svg+xml");
                Map<String,String> headers = new HashMap<>();
                headers.put("Content-Security-Policy",CSP);
                headers.put("X-Content-Type-Options","nosniff");
                headers.put("Referrer-Policy","same-origin");
                headers.put("Cache-Control","no-store");
                local.setResponseHeaders(headers);
                return local;
            }
        });
        // Only the packaged top-level page can request a user-confirmed document save.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(arcade, "CereoraSave", Collections.singleton(ORIGIN),
                (view,message,source,main,reply) -> {
                    if (main && firstParty(source)) exportData(message.getData());
                });
        }
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed() {
                arcade.evaluateJavascript(BACK, handled -> {
                    if ("true".equals(handled) || arcade == null) return;
                    if (START.equals(arcade.getUrl())) moveTaskToBack(true);
                    else if (arcade.canGoBack()) arcade.goBack();
                    else arcade.loadUrl(START);
                });
            }
        });
        arcade.loadUrl(START);
    }

    private void showCredits() {
        try (InputStream in = getAssets().open("credits/audio-credits.txt");
             java.util.Scanner scanner = new java.util.Scanner(in,"UTF-8")) {
            String text = scanner.useDelimiter("\\A").next();
            new AlertDialog.Builder(this).setTitle("Audio credits").setMessage(text)
                .setPositiveButton(android.R.string.ok,null).show();
        } catch (IOException | java.util.NoSuchElementException e) { inform("Credits unavailable."); }
    }

    private void exportData(String message) {
        if (message == null || pending != null) return;
        boolean json = message.startsWith("json\n");
        if (!json && !message.startsWith("csv\n")) return;
        pending = message.substring(json ? 5 : 4).getBytes(StandardCharsets.UTF_8);
        Intent choose = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(json ? "application/json" : "text/csv")
            .putExtra(Intent.EXTRA_TITLE, json ? "Cereora-data.json" : "Cereora-training.csv");
        try { saveFile.launch(choose); }
        catch (android.content.ActivityNotFoundException e) { pending=null; inform("No file picker available."); }
    }

    @Override protected void onResume() {
        super.onResume();
        if (arcade != null) arcade.onResume();
    }
    @Override protected void onPause() {
        if (arcade != null) {
            arcade.evaluateJavascript("document.querySelector('[data-pause]:not(:disabled)')?.click()",null);
            arcade.onPause();
            CookieManager.getInstance().flush();
        }
        super.onPause();
    }
    @Override protected void onDestroy() {
        if (arcade != null) {
            ((android.view.ViewGroup)arcade.getParent()).removeView(arcade);
            arcade.destroy();
            arcade = null;
        }
        super.onDestroy();
    }
}
