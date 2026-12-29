package com.madrasa.portal;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private static final int BRAND_COLOR = Color.parseColor("#0D6B4F");
    private static final String PREFS_NAME = "madrasa_portal_prefs";
    private static final String KEY_PORTAL_URL = "portal_url";

    private boolean launched = false;
    private CustomTabsServiceConnection connection;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private LinearLayout rootLayout;
    private ProgressBar progressBar;
    private TextView statusTitle;
    private TextView statusDesc;
    private LinearLayout configBox;
    private EditText urlInput;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) {
            launched = savedInstanceState.getBoolean("launched", false);
        }
        buildUi();
    }

    private void buildUi() {
        int pad = dp(24);
        rootLayout = new LinearLayout(this);
        rootLayout.setOrientation(LinearLayout.VERTICAL);
        rootLayout.setGravity(Gravity.CENTER);
        rootLayout.setBackgroundColor(Color.parseColor("#F6F8F7"));
        rootLayout.setPadding(pad, pad, pad, pad);

        progressBar = new ProgressBar(this);
        rootLayout.addView(progressBar);

        statusTitle = new TextView(this);
        statusTitle.setText("মাদ্রাসা পোর্টাল চালু হচ্ছে...");
        statusTitle.setTextColor(Color.parseColor("#13231D"));
        statusTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        statusTitle.setTypeface(null, Typeface.BOLD);
        statusTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        titleLp.topMargin = dp(16);
        rootLayout.addView(statusTitle, titleLp);

        statusDesc = new TextView(this);
        statusDesc.setTextColor(Color.parseColor("#52665E"));
        statusDesc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        statusDesc.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams descLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        descLp.topMargin = dp(8);
        rootLayout.addView(statusDesc, descLp);

        configBox = new LinearLayout(this);
        configBox.setOrientation(LinearLayout.VERTICAL);
        configBox.setVisibility(View.GONE);
        LinearLayout.LayoutParams boxLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        boxLp.topMargin = dp(20);

        urlInput = new EditText(this);
        urlInput.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        urlInput.setHint("https://...");
        urlInput.setTextColor(Color.parseColor("#13231D"));
        urlInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        urlInput.setBackgroundColor(Color.WHITE);
        urlInput.setPadding(dp(12), dp(12), dp(12), dp(12));
        configBox.addView(urlInput);

        Button saveBtn = new Button(this);
        saveBtn.setText("সেভ করে খুলুন");
        saveBtn.setTextColor(Color.WHITE);
        saveBtn.setBackgroundColor(BRAND_COLOR);
        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(48));
        btnLp.topMargin = dp(12);
        saveBtn.setOnClickListener(v -> {
            String entered = urlInput.getText().toString().trim();
            if (!entered.startsWith("http://") && !entered.startsWith("https://")) {
                entered = "https://" + entered;
            }
            getPrefs().edit().putString(KEY_PORTAL_URL, entered).apply();
            launched = false;
            checkAndLaunch();
        });
        configBox.addView(saveBtn, btnLp);

        Button retryBtn = new Button(this);
        retryBtn.setText("আবার চেষ্টা করুন");
        retryBtn.setTextColor(BRAND_COLOR);
        retryBtn.setBackgroundColor(Color.parseColor("#E6EFEA"));
        LinearLayout.LayoutParams retryLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(46));
        retryLp.topMargin = dp(8);
        retryBtn.setOnClickListener(v -> {
            launched = false;
            checkAndLaunch();
        });
        configBox.addView(retryBtn, retryLp);

        rootLayout.addView(configBox, boxLp);
        setContentView(rootLayout);
    }

    private SharedPreferences getPrefs() {
        return getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
    }

    private String getSavedPortalUrl() {
        String saved = getPrefs().getString(KEY_PORTAL_URL, "");
        return saved.isEmpty() ? BuildConfig.PORTAL_URL : saved;
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putBoolean("launched", launched);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (launched) {
            finish();
            return;
        }
        checkAndLaunch();
    }

    private void checkAndLaunch() {
        final String targetUrl = getSavedPortalUrl();
        progressBar.setVisibility(View.VISIBLE);
        configBox.setVisibility(View.GONE);
        statusTitle.setText("মাদ্রাসা পোর্টাল চালু হচ্ছে...");
        statusDesc.setText("");

        executor.execute(() -> {
            int code = -1;
            try {
                HttpURLConnection conn = (HttpURLConnection) new URL(targetUrl).openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4500);
                conn.setReadTimeout(4500);
                conn.setInstanceFollowRedirects(true);
                code = conn.getResponseCode();
                conn.disconnect();
            } catch (Throwable ignored) {
                code = -1;
            }

            final int finalCode = code;
            mainHandler.post(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (finalCode >= 200 && finalCode < 400) {
                    launched = true;
                    launchPortal(targetUrl);
                } else {
                    showUrlSetup(targetUrl, finalCode);
                }
            });
        });
    }

    private void showUrlSetup(String currentUrl, int httpCode) {
        progressBar.setVisibility(View.GONE);
        configBox.setVisibility(View.VISIBLE);
        urlInput.setText(currentUrl);
        if (httpCode == 404) {
            statusTitle.setText("অ্যাপটি এখনো পাবলিশ করা হয়নি (404)");
            statusDesc.setText("AI Studio থেকে Share অথবা Publish করুন, তারপর নিচে লিংক দিয়ে খুলুন।");
        } else {
            statusTitle.setText("সংযোগ পাওয়া যায়নি");
            statusDesc.setText("ইন্টারনেট সংযোগ অথবা নিচের পোর্টাল লিংকটি যাচাই করুন।");
        }
    }

    private void launchPortal(String targetUrl) {
        final Uri uri = Uri.parse(targetUrl);
        final String packageName = CustomTabsClient.getPackageName(this, null);

        if (packageName == null) {
            openFallbackBrowser(uri);
            return;
        }

        connection = new CustomTabsServiceConnection() {
            @Override
            public void onCustomTabsServiceConnected(@NonNull ComponentName name, @NonNull CustomTabsClient client) {
                client.warmup(0L);
                CustomTabsSession session = client.newSession(new CustomTabsCallback());
                CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(BRAND_COLOR)
                        .setNavigationBarColor(BRAND_COLOR)
                        .build();

                if (session != null) {
                    try {
                        Intent twaIntent = new TrustedWebActivityIntentBuilder(uri)
                                .setDefaultColorSchemeParams(colors)
                                .build(session)
                                .getIntent();
                        startActivity(twaIntent);
                        return;
                    } catch (Throwable ignored) {
                    }
                }

                CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder(session)
                        .setDefaultColorSchemeParams(colors)
                        .setShowTitle(false)
                        .build();
                customTabsIntent.launchUrl(MainActivity.this, uri);
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {
            }
        };

        boolean bound = CustomTabsClient.bindCustomTabsService(this, packageName, connection);
        if (!bound) {
            openFallbackBrowser(uri);
        }
    }

    private void openFallbackBrowser(Uri uri) {
        try {
            CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(BRAND_COLOR)
                    .build();
            CustomTabsIntent intent = new CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(colors)
                    .setShowTitle(false)
                    .build();
            intent.launchUrl(this, uri);
        } catch (Throwable ignored) {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        executor.shutdownNow();
        if (connection != null) {
            try {
                unbindService(connection);
            } catch (Throwable ignored) {
            }
            connection = null;
        }
    }
}
