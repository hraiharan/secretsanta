package com.secretsantahouse.app;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * The whole app: a WebView on the live Worker. Pages, cookies, WebSockets and WebGL go straight to the server.
 * Three things a WebView can't do on its own are handled here:
 *  - Google sign-in: Google refuses its web button inside apps, so the GSI script is swapped for assets/gsi-shim.js,
 *    which asks this Activity for a native Google ID token and hands it to the page's usual callback.
 *  - navigator.share / clipboard: assets/bridge.js routes them to Android's share sheet and clipboard.
 *  - Links to other sites (WhatsApp etc.) open in their own apps.
 */
public class MainActivity extends ComponentActivity {

    private static final String HOST = BuildConfig.SITE_HOST;
    private static final String ORIGIN = "https://" + HOST;
    private static final int SNOW = Color.rgb(0xDF, 0xEA, 0xF3);
    private static final int INK = Color.rgb(0x23, 0x24, 0x3A);

    private WebView web;
    private View splash;
    private View offline;
    private String gsiShim;
    private boolean mainFrameFailed;

    // A Google sign-in waiting on the browser tab (public/app-login.html): its random state and who to answer.
    private String browserState;
    private int browserId;
    private JavaScriptReplyProxy browserReply;
    private boolean browserOpen;
    private boolean browserCovered;     // the browser tab has really hidden us: only then does coming back mean "closed it"

    private long lastBack;
    private String crashedUrl;          // the page to open again after the WebView's renderer died
    private PermissionRequest micAsked; // the page wants the microphone, and Android is asking the player about it
    private final ActivityResultLauncher<String> askMic = registerForActivityResult(new ActivityResultContracts.RequestPermission(), ok -> {
        PermissionRequest req = micAsked;
        micAsked = null;
        if (req != null) answerMic(req, ok);
    });

    private static void answerMic(PermissionRequest req, boolean ok) {
        if (ok) req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else req.deny();
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        // Full screen like a game: draw behind the camera cutout too. The page keeps its buttons clear of it
        // with env(safe-area-inset-*) (viewport-fit=cover in house.html).
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        } else if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(SNOW);
        web = new WebView(this);
        web.setBackgroundColor(SNOW);
        root.addView(web, match());
        splash = makeSplash();
        root.addView(splash, match());
        offline = makeOffline();
        offline.setVisibility(View.GONE);
        root.addView(offline, match());
        setContentView(root);

        // The page fills the whole screen; only the keyboard pushes it up (so chat stays visible while typing).
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets kb = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(0, 0, 0, kb.bottom);
            return insets;
        });
        hideSystemBars();

        gsiShim = readAsset("gsi-shim.js");

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);                            // a large system font would push the game's buttons off the screen
        s.setSupportZoom(false);                       // the game has its own pinch; a zoomed page would not zoom back
        s.setSupportMultipleWindows(false);            // window.open(...) → same view → shouldOverrideUrlLoading
        s.setUserAgentString(s.getUserAgentString() + " SecretSantaHouseApp/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        Set<String> origins = Collections.singleton(ORIGIN);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "SantaApp", origins,
                    (view, message, sourceOrigin, isMainFrame, reply) -> {
                        if (isMainFrame && message.getData() != null) onPageMessage(message.getData(), reply);
                    });
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, readAsset("bridge.js"), origins);
        }

        web.setWebChromeClient(new WebChromeClient() {
            // The voice call of a game: only for our own site, only the microphone, and only if the player allows it.
            @Override
            public void onPermissionRequest(PermissionRequest req) {
                Uri from = req.getOrigin();
                boolean ours = "https".equals(from.getScheme()) && HOST.equalsIgnoreCase(from.getHost())
                        && java.util.Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                if (!ours || micAsked != null) { req.deny(); return; }
                if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    answerMic(req, true);
                    return;
                }
                micAsked = req;
                askMic.launch(android.Manifest.permission.RECORD_AUDIO);
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest req) {
                if (req == micAsked) micAsked = null;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            // Android killed or crashed the page's renderer (usually low memory). Unhandled, the whole app dies with it.
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                crashedUrl = view.getUrl();
                ((ViewGroup) view.getParent()).removeView(view);
                view.destroy();
                web = null;
                recreate();
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost())) return false;
                openElsewhere(u);
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (req.getUrl().toString().startsWith("https://accounts.google.com/gsi/client")) {
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Cache-Control", "no-store");
                    return new WebResourceResponse("text/javascript", "utf-8", 200, "OK", h,
                            new ByteArrayInputStream(gsiShim.getBytes(StandardCharsets.UTF_8)));
                }
                return null;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                mainFrameFailed = false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                CookieManager.getInstance().flush();
                if (mainFrameFailed) return;
                offline.setVisibility(View.GONE);
                if (splash.getVisibility() == View.VISIBLE) {
                    splash.animate().alpha(0f).setDuration(250).withEndAction(() -> splash.setVisibility(View.GONE));
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (!req.isForMainFrame()) return;
                mainFrameFailed = true;
                splash.setVisibility(View.GONE);
                offline.setVisibility(View.VISIBLE);
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (web == null) return;
                // one stray back swipe must not throw a player out of the house in the middle of a game
                String at = web.getUrl();
                if (offline.getVisibility() != View.VISIBLE && at != null && at.startsWith(ORIGIN + "/h/")
                        && SystemClock.elapsedRealtime() - lastBack > 2500) {
                    lastBack = SystemClock.elapsedRealtime();
                    Toast.makeText(MainActivity.this, "Press back again to leave", Toast.LENGTH_SHORT).show();
                    return;
                }
                if (offline.getVisibility() != View.VISIBLE && web.canGoBack()) web.goBack();
                else finish();
            }
        });

        String again = state == null ? null : state.getString("crashedUrl");
        if (again != null) { web.loadUrl(again); return; }
        if (state != null) web.restoreState(state);
        if (state == null || web.getUrl() == null) web.loadUrl(startUrl(getIntent()));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri d = intent.getData();
        if (d == null) return;
        if ("secretsantahouse".equals(d.getScheme()) && "signin".equals(d.getHost())) { onBrowserSignIn(intent); return; }
        // tapping the invite of the house you are already in must not reload it (that would drop you out of a game)
        String url = startUrl(intent), now = web.getUrl();
        if (now != null && offline.getVisibility() != View.VISIBLE && Uri.parse(url).getPath().startsWith("/h/")
                && Uri.parse(url).getPath().equals(Uri.parse(now).getPath())) return;
        web.loadUrl(url);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
        else out.putString("crashedUrl", crashedUrl);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemBars();
        // Back from the browser tab without a token (closed it): let the page's button work again.
        // (not the resume that can follow Google's own sheet closing, before the tab is even up)
        if (browserOpen && browserCovered) {
            browserOpen = false;
            if (browserReply != null) {
                JavaScriptReplyProxy r = browserReply;
                int id = browserId;
                browserReply = null;
                browserState = null;
                answer(r, id, null, "");
            }
        }
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (browserOpen) browserCovered = true;
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();     // e.g. after the share sheet or Google's sign-in sheet closes
    }

    /** Status bar and navigation bar out of the way; a swipe from the edge shows them for a moment. */
    private void hideSystemBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.setAppearanceLightStatusBars(true);
        bars.setAppearanceLightNavigationBars(true);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    private static String startUrl(Intent intent) {
        Uri d = intent == null ? null : intent.getData();
        if (d != null && "https".equals(d.getScheme()) && HOST.equalsIgnoreCase(d.getHost())) return d.toString();
        return ORIGIN + "/";
    }

    // ───────── messages from the page (bridge.js / gsi-shim.js) ─────────

    private void onPageMessage(String data, JavaScriptReplyProxy reply) {
        JSONObject m;
        try { m = new JSONObject(data); } catch (Exception e) { return; }
        switch (m.optString("t")) {
            case "signin": googleSignIn(m.optString("clientId"), m.optInt("id"), reply); break;
            case "share": share(m.optString("text"), m.optString("title")); break;
            case "copy": copy(m.optString("text")); break;
            default: break;
        }
    }

    private void googleSignIn(String clientId, int id, JavaScriptReplyProxy reply) {
        if (clientId.isEmpty()) { answer(reply, id, null, "Google sign-in isn't switched on for this site."); return; }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(this).getCredentialAsync(this, request, new CancellationSignal(),
                ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse result) {
                        Credential c = result.getCredential();
                        if (c instanceof CustomCredential
                                && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                answer(reply, id, GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), null);
                            } catch (Exception e) {
                                nativeFailed(id, reply, "bad credential: " + e);
                            }
                        } else {
                            nativeFailed(id, reply, "unexpected credential type " + c.getType());
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) { answer(reply, id, null, ""); return; }
                        nativeFailed(id, reply, e.getType() + ": " + e.getMessage());
                    }
                });
    }

    /** The phone's own Google sign-in didn't give a token: say why in the log, then sign in through the browser. */
    private void nativeFailed(int id, JavaScriptReplyProxy reply, String why) {
        Log.w("SantaSignIn", "Native Google sign-in failed, using the browser instead. " + why);
        browserSignIn(id, reply);
    }

    /** Opens public/app-login.html in a browser tab; it comes back through onNewIntent with the Google ID token. */
    private void browserSignIn(int id, JavaScriptReplyProxy reply) {
        byte[] b = new byte[24];
        new SecureRandom().nextBytes(b);
        browserState = android.util.Base64.encodeToString(b, android.util.Base64.URL_SAFE | android.util.Base64.NO_PADDING | android.util.Base64.NO_WRAP);
        browserId = id;
        browserReply = reply;
        CustomTabsIntent tab = new CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(new CustomTabColorSchemeParams.Builder().setToolbarColor(SNOW).build())
                .setShowTitle(true)
                .build();
        // Prefer Chrome: some browsers (e.g. Brave with Shields up) stop Google's sign-in pop-up from finishing.
        String chrome = androidx.browser.customtabs.CustomTabsClient.getPackageName(this,
                java.util.Collections.singletonList("com.android.chrome"), true);
        if (chrome != null) tab.intent.setPackage(chrome);
        try {
            browserOpen = true;
            browserCovered = false;
            tab.launchUrl(this, Uri.parse(ORIGIN + "/app-login?state=" + browserState));
        } catch (ActivityNotFoundException ex) {
            browserOpen = false;
            browserReply = null;
            browserState = null;
            answer(reply, id, null, "Google sign-in needs a web browser on this phone. You can join with a name + PIN instead.");
        }
    }

    private void onBrowserSignIn(Intent intent) {
        Uri d = intent.getData();
        String state = d == null ? null : d.getQueryParameter("state");
        String token = intent.getStringExtra("credential");
        if (browserReply == null || browserState == null || !browserState.equals(state) || token == null || token.isEmpty()) return;
        JavaScriptReplyProxy r = browserReply;
        browserReply = null;
        browserState = null;
        browserOpen = false;
        answer(r, browserId, token, null);
    }

    private void answer(JavaScriptReplyProxy reply, int id, String token, String error) {
        try {
            JSONObject o = new JSONObject().put("t", "signin").put("id", id);
            if (token != null) o.put("token", token);
            if (error != null) o.put("error", error);
            reply.postMessage(o.toString());
        } catch (Exception ignored) { }
    }

    private void share(String text, String title) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
        if (!title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        startActivity(Intent.createChooser(send, title.isEmpty() ? "Share" : title));
    }

    private void copy(String text) {
        ClipboardManager cm = ContextCompat.getSystemService(this, ClipboardManager.class);
        if (cm == null) return;
        cm.setPrimaryClip(ClipData.newPlainText("Secret Santa House", text));
        if (Build.VERSION.SDK_INT < 33) Toast.makeText(this, "Copied", Toast.LENGTH_SHORT).show(); // 13+ shows its own
    }

    private void openElsewhere(Uri u) {
        try {
            Intent i = "intent".equals(u.getScheme())
                    ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME)
                    : new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.setComponent(null);
            i.setSelector(null);
            startActivity(i);
        } catch (ActivityNotFoundException | java.net.URISyntaxException e) {
            Toast.makeText(this, "No app can open that link.", Toast.LENGTH_SHORT).show();
        }
    }

    // ───────── views ─────────

    private View makeSplash() {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(SNOW);
        ImageView gift = new ImageView(this);
        gift.setImageResource(R.drawable.gift);
        int size = dp(160);
        f.addView(gift, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
        f.setClickable(true);
        return f;
    }

    private View makeOffline() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(SNOW);
        box.setPadding(dp(32), dp(32), dp(32), dp(32));
        box.setClickable(true);

        TextView title = new TextView(this);
        title.setText("Can't reach the house");
        title.setTextColor(INK);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setGravity(Gravity.CENTER);
        TextView body = new TextView(this);
        body.setText("Check your internet connection, then try again.");
        body.setTextColor(0xFF6D6874);
        body.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        body.setGravity(Gravity.CENTER);
        body.setPadding(0, dp(8), 0, dp(20));
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(v -> {
            offline.setVisibility(View.GONE);
            String url = web.getUrl();
            if (url == null || url.startsWith("about:") || url.startsWith("data:")) web.loadUrl(ORIGIN + "/");
            else web.reload();
        });

        box.addView(title);
        box.addView(body);
        box.addView(retry, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return box;
    }

    private FrameLayout.LayoutParams match() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }
}
