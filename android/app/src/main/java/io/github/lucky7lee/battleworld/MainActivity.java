package io.github.lucky7lee.battleworld;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.IntentSender;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/**
 * Battle World — Production Android Activity
 *  - Permanent Google Play In-App Updates (AppUpdateType.IMMEDIATE):
 *    Automatically updates the game via Google Play BEFORE gameplay whenever a newer version exists!
 *  - Sideloaded APK fallback check against https://lucky7lee.github.io/battle_world/version.json
 *  - Android 15/16 (targetSdk 36) Edge-to-Edge WindowInsets & Display Cutout safe layout
 *  - Android 13-16 Predictive Back (OnBackInvokedCallback) bridged to window.handleAndroidBack()
 *  - Zero-flash dark tactical WebView loading bundled assets via https://appassets.androidplatform.net/assets/
 */
public class MainActivity extends Activity {

    private static final String APP_START_URL = "https://appassets.androidplatform.net/assets/index.html";
    private static final String VERSION_CHECK_URL = "https://lucky7lee.github.io/battle_world/version.json";
    private static final String FALLBACK_RELEASE_URL = "https://github.com/lucky7lee/battle_world/releases/latest";
    private static final int REQ_CODE_PLAY_UPDATE = 3072;

    private WebView webView;
    private AppUpdateManager appUpdateManager;
    private Object backInvokedCallback;
    private boolean updatePromptHandledThisSession = false;
    private boolean mandatoryUpdateRequired = false;
    private boolean gameLoaded = false;
    private long lastBackPressTime = 0;
    private String appLang = "en";

    private String getLocalizedMsg(String key) {
        if ("ko".equals(appLang)) {
            if ("back_exit".equals(key)) return "뒤로 버튼을 한 번 더 누르면 게임을 종료합니다.";
            if ("update_title".equals(key)) return "새 버전 자동 업데이트 안내";
            if ("update_body".equals(key)) return "배틀 월드의 최신 버전이 출시되었습니다! Google Play에서 업데이트 후 게임을 실행해 주세요.";
            if ("update_go".equals(key)) return "Google Play 업데이트";
            if ("update_later".equals(key)) return "나중에";
            if ("update_exit".equals(key)) return "앱 종료";
            if ("btn_ok".equals(key)) return "확인";
            if ("btn_cancel".equals(key)) return "취소";
        } else if ("es".equals(appLang)) {
            if ("back_exit".equals(key)) return "Pulsa Atrás otra vez para salir del juego.";
            if ("update_title".equals(key)) return "Nueva actualización disponible";
            if ("update_body".equals(key)) return "¡Hay una versión más reciente de Battle World! Actualiza en Google Play antes de jugar.";
            if ("update_go".equals(key)) return "Actualizar ahora";
            if ("update_later".equals(key)) return "Más tarde";
            if ("update_exit".equals(key)) return "Salir";
            if ("btn_ok".equals(key)) return "Aceptar";
            if ("btn_cancel".equals(key)) return "Cancelar";
        } else {
            if ("back_exit".equals(key)) return "Press Back again to exit the game.";
            if ("update_title".equals(key)) return "New Update Available";
            if ("update_body".equals(key)) return "A newer version of Battle World is available! Please update via Google Play before playing.";
            if ("update_go".equals(key)) return "Update on Google Play";
            if ("update_later".equals(key)) return "Later";
            if ("update_exit".equals(key)) return "Exit App";
            if ("btn_ok".equals(key)) return "OK";
            if ("btn_cancel".equals(key)) return "Cancel";
        }
        return "";
    }

    private void initDefaultAppLanguage() {
        try {
            String lang = Locale.getDefault().getLanguage();
            if (lang != null) {
                String lower = lang.toLowerCase(Locale.ROOT);
                if (lower.startsWith("ko")) appLang = "ko";
                else if (lower.startsWith("es")) appLang = "es";
                else appLang = "en";
            }
        } catch (Exception ignored) {
            appLang = "en";
        }
    }

    private boolean isInstalledFromGooglePlay() {
        try {
            String installer;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                installer = getPackageManager().getInstallSourceInfo(getPackageName()).getInstallingPackageName();
            } else {
                @SuppressWarnings("deprecation")
                String legacy = getPackageManager().getInstallerPackageName(getPackageName());
                installer = legacy;
            }
            return "com.android.vending".equals(installer);
        } catch (Exception ignored) {
            return false;
        }
    }

    private void openUpdateTarget(String directUrlOverride) {
        final String pkg = getPackageName();
        if (directUrlOverride != null && !directUrlOverride.isEmpty() && !isInstalledFromGooglePlay()) {
            try {
                Intent directIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(directUrlOverride));
                directIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(directIntent);
                return;
            } catch (Exception ignored) {
            }
        }
        try {
            Intent marketIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
            marketIntent.setPackage("com.android.vending");
            marketIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(marketIntent);
        } catch (Exception e1) {
            try {
                String fallback = (directUrlOverride != null && !directUrlOverride.isEmpty())
                        ? directUrlOverride
                        : "https://play.google.com/store/apps/details?id=" + pkg;
                Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(fallback));
                webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(webIntent);
            } catch (Exception ignored) {
            }
        }
    }

    private void loadGameOnce() {
        if (gameLoaded || webView == null || isFinishing() || isDestroyed()) return;
        gameLoaded = true;
        webView.loadUrl(APP_START_URL);
    }

    private void showUpdateDialog(final String directUrlOverride, final boolean mandatoryPlayStore) {
        if (isFinishing() || isDestroyed()) return;
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            try {
                AlertDialog.Builder builder = new AlertDialog.Builder(MainActivity.this)
                        .setTitle(getLocalizedMsg("update_title"))
                        .setMessage(getLocalizedMsg("update_body"))
                        .setCancelable(!mandatoryPlayStore)
                        .setPositiveButton(getLocalizedMsg("update_go"), (dialog, which) -> openUpdateTarget(directUrlOverride));

                if (!mandatoryPlayStore) {
                    builder.setNegativeButton(getLocalizedMsg("update_later"), (dialog, which) -> {
                        dialog.dismiss();
                        loadGameOnce();
                    });
                } else {
                    // When Google Play explicitly confirmed a newer version, enforce update before playing!
                    builder.setNegativeButton(getLocalizedMsg("update_exit"), (dialog, which) -> {
                        dialog.dismiss();
                        finish();
                    });
                }
                builder.show();
            } catch (Exception ignored) {
                loadGameOnce();
            }
        });
    }

    /**
     * Permanent Automatic Google Play Immediate Update Check on Every App Launch!
     * If a newer version exists on Google Play, starts IMMEDIATE update flow BEFORE playing.
     */
    private void checkForAppUpdateOnLaunch() {
        try {
            if (appUpdateManager == null) {
                appUpdateManager = AppUpdateManagerFactory.create(this);
            }
            appUpdateManager.getAppUpdateInfo()
                    .addOnSuccessListener(appUpdateInfo -> {
                        if (isFinishing() || isDestroyed()) return;
                        int avail = appUpdateInfo.updateAvailability();
                        if (avail == UpdateAvailability.UPDATE_AVAILABLE
                                || avail == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                            mandatoryUpdateRequired = true;
                            updatePromptHandledThisSession = true;
                            if (appUpdateInfo.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                                try {
                                    appUpdateManager.startUpdateFlowForResult(
                                            appUpdateInfo,
                                            MainActivity.this,
                                            AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(),
                                            REQ_CODE_PLAY_UPDATE
                                    );
                                    return; // Wait for Google Play update completion/restart!
                                } catch (IntentSender.SendIntentException e) {
                                    showUpdateDialog(null, true);
                                    return;
                                }
                            } else {
                                showUpdateDialog(null, true);
                                return;
                            }
                        }
                        mandatoryUpdateRequired = false;
                        // No Play Store update pending -> boot game immediately!
                        loadGameOnce();
                        if (!isInstalledFromGooglePlay()) {
                            checkRemoteVersionFallback();
                        }
                    })
                    .addOnFailureListener(e -> {
                        loadGameOnce();
                        checkRemoteVersionFallback();
                    });
        } catch (Exception ignored) {
            loadGameOnce();
            checkRemoteVersionFallback();
        }
    }

    private void checkRemoteVersionFallback() {
        if (updatePromptHandledThisSession) return;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(VERSION_CHECK_URL + "?t=" + System.currentTimeMillis());
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4000);
                conn.setReadTimeout(4000);
                conn.setUseCaches(false);
                if (conn.getResponseCode() == 200) {
                    BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = reader.readLine()) != null) {
                        sb.append(line);
                    }
                    reader.close();
                    JSONObject json = new JSONObject(sb.toString());
                    int remoteCode = json.optInt("versionCode", 0);
                    String targetUrl = isInstalledFromGooglePlay()
                            ? json.optString("playStoreUrl", "")
                            : json.optString("apkUrl", FALLBACK_RELEASE_URL);

                    if (remoteCode > BuildConfig.VERSION_CODE && !updatePromptHandledThisSession) {
                        updatePromptHandledThisSession = true;
                        showUpdateDialog(targetUrl, false);
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    private void resumeInProgressPlayUpdate() {
        if (appUpdateManager == null) return;
        try {
            appUpdateManager.getAppUpdateInfo().addOnSuccessListener(appUpdateInfo -> {
                if (isFinishing() || isDestroyed()) return;
                int avail = appUpdateInfo.updateAvailability();
                if (avail == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
                        || (mandatoryUpdateRequired && avail == UpdateAvailability.UPDATE_AVAILABLE)) {
                    try {
                        appUpdateManager.startUpdateFlowForResult(
                                appUpdateInfo,
                                MainActivity.this,
                                AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(),
                                REQ_CODE_PLAY_UPDATE
                        );
                    } catch (IntentSender.SendIntentException ignored) {
                        if (mandatoryUpdateRequired) showUpdateDialog(null, true);
                    }
                } else if (mandatoryUpdateRequired && avail == UpdateAvailability.UPDATE_NOT_AVAILABLE) {
                    mandatoryUpdateRequired = false;
                    loadGameOnce();
                }
            });
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CODE_PLAY_UPDATE) {
            if (resultCode != RESULT_OK) {
                // User cancelled or immediate Play update failed -> prompt store link, then allow fallback load
                showUpdateDialog(null, true);
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        try {
            requestWindowFeature(Window.FEATURE_NO_TITLE);
        } catch (Exception ignored) {
        }
        super.onCreate(savedInstanceState);
        initDefaultAppLanguage();

        try {
            Window window = getWindow();
            if (window != null) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                window.setStatusBarColor(Color.parseColor("#0C120E"));
                window.setNavigationBarColor(Color.parseColor("#0C120E"));
                window.getDecorView().setBackgroundColor(Color.parseColor("#0C120E"));
            }
        } catch (Exception ignored) {
        }

        FrameLayout rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#0C120E"));
        rootLayout.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            rootLayout.setOnApplyWindowInsetsListener((v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                        WindowInsets.Type.systemBars()
                                | WindowInsets.Type.displayCutout()
                                | WindowInsets.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            rootLayout.setFitsSystemWindows(true);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0C120E"));
        webView.setHorizontalScrollBarEnabled(false);
        webView.setVerticalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new BattleWorldBridge(), "BattleWorldAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null) return null;
                Uri url = request.getUrl();
                if (url != null && "appassets.androidplatform.net".equals(url.getHost())) {
                    String path = url.getPath();
                    if (path != null && path.startsWith("/assets/")) {
                        String assetPath = path.substring("/assets/".length());
                        while (assetPath.startsWith("/")) {
                            assetPath = assetPath.substring(1);
                        }
                        if (assetPath.isEmpty() || assetPath.endsWith("/")) {
                            assetPath = "index.html";
                        }
                        try {
                            InputStream is = getAssets().open(assetPath);
                            String mime = getMimeType(assetPath);
                            String encoding = isBinaryMimeType(mime) ? null : "UTF-8";
                            return new WebResourceResponse(mime, encoding, is);
                        } catch (IOException e) {
                            return new WebResourceResponse("text/plain", "UTF-8", null);
                        }
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null) return false;
                Uri url = request.getUrl();
                if (url != null && "appassets.androidplatform.net".equals(url.getHost())) {
                    return false;
                }
                if (!request.isForMainFrame()) return false;
                if (url != null) {
                    String scheme = url.getScheme();
                    if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                        try {
                            Intent browserIntent = new Intent(Intent.ACTION_VIEW, url);
                            startActivity(browserIntent);
                        } catch (Exception ignored) {
                        }
                    }
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
                if (isFinishing() || isDestroyed()) {
                    result.cancel();
                    return true;
                }
                try {
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle(getString(R.string.app_name))
                            .setMessage(message)
                            .setCancelable(true)
                            .setPositiveButton(getLocalizedMsg("btn_ok"), (dialog, which) -> result.confirm())
                            .setNegativeButton(getLocalizedMsg("btn_cancel"), (dialog, which) -> result.cancel())
                            .setOnCancelListener(dialog -> result.cancel())
                            .show();
                } catch (Exception e) {
                    result.cancel();
                }
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
                if (isFinishing() || isDestroyed()) {
                    result.confirm();
                    return true;
                }
                try {
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle(getString(R.string.app_name))
                            .setMessage(message)
                            .setCancelable(true)
                            .setPositiveButton(getLocalizedMsg("btn_ok"), (dialog, which) -> result.confirm())
                            .setOnCancelListener(dialog -> result.confirm())
                            .show();
                } catch (Exception e) {
                    result.confirm();
                }
                return true;
            }
        });

        rootLayout.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        setContentView(rootLayout);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            OnBackInvokedCallback cb = this::handleBackNavigation;
            backInvokedCallback = cb;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    cb
            );
        }

        // Permanent Google Play Auto-Update check runs BEFORE game launch; fallback timer ensures zero hang offline!
        checkForAppUpdateOnLaunch();
        rootLayout.postDelayed(() -> {
            if (!gameLoaded && !updatePromptHandledThisSession) {
                loadGameOnce();
            }
        }, 1800);
    }

    private static boolean isBinaryMimeType(String mime) {
        if (mime == null) return true;
        return mime.startsWith("image/") || "application/octet-stream".equals(mime);
    }

    private static String getMimeType(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    private void handleBackNavigation() {
        if (webView == null) {
            finish();
            return;
        }
        String currentUrl = webView.getUrl();
        if (currentUrl != null && currentUrl.contains("privacy.html")) {
            if (webView.canGoBack()) {
                webView.goBack();
            } else {
                webView.loadUrl(APP_START_URL);
            }
            return;
        }
        webView.evaluateJavascript(
                "(function(){ return !!(window.handleAndroidBack && window.handleAndroidBack()); })()",
                result -> {
                    if ("true".equals(result)) {
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastBackPressTime < 2000) {
                        finish();
                    } else {
                        lastBackPressTime = now;
                        Toast.makeText(
                                MainActivity.this,
                                getLocalizedMsg("back_exit"),
                                Toast.LENGTH_SHORT
                        ).show();
                    }
                }
        );
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBackNavigation();
    }

    public class BattleWorldBridge {
        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public int getVersionCode() {
            return BuildConfig.VERSION_CODE;
        }

        @JavascriptInterface
        public String getVersionName() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public String getDeviceLanguage() {
            try {
                return Locale.getDefault().toLanguageTag();
            } catch (Exception e) {
                return Locale.getDefault().getLanguage();
            }
        }

        @JavascriptInterface
        public void setAppLanguage(final String lang) {
            if ("ko".equals(lang) || "es".equals(lang) || "en".equals(lang)) {
                appLang = lang;
            } else {
                appLang = "en";
            }
        }

        @JavascriptInterface
        public void checkForUpdateNow() {
            runOnUiThread(() -> {
                updatePromptHandledThisSession = false;
                checkForAppUpdateOnLaunch();
            });
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        resumeInProgressPlayUpdate();
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backInvokedCallback != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(
                        (OnBackInvokedCallback) backInvokedCallback
                );
            } catch (Exception ignored) {
            }
            backInvokedCallback = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
