package com.madrasa.portal;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;

import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

public class MainActivity extends Activity {

    private static final int BRAND_COLOR = Color.parseColor("#0D6B4F");
    private boolean launched = false;
    private CustomTabsServiceConnection connection;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) {
            launched = savedInstanceState.getBoolean("launched", false);
        }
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
        launched = true;
        launchPortal();
    }

    private void launchPortal() {
        final Uri uri = Uri.parse(BuildConfig.PORTAL_URL);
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
                        // Fall through to standard CustomTabsIntent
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

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (connection != null) {
            try {
                unbindService(connection);
            } catch (Throwable ignored) {
            }
            connection = null;
        }
    }
}
