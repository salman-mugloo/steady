package local.steady.android;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashSet;
import java.util.Set;

public final class MainActivity extends android.app.Activity {
    private static final int NOTIFICATIONS_REQUEST = 71;
    private static final int CAMERA_REQUEST = 72;
    private static final int FILE_CHOOSER_REQUEST = 73;
    private WebView webView;
    private String pendingReminder;
    private PermissionRequest pendingPermissionRequest;
    private ValueCallback<Uri[]> pendingFileCallback;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        handleNotificationIntent(getIntent());
        createNotificationChannels();
        setupWebView();
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS_REQUEST);
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void setupWebView() {
        webView = new WebView(this);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        webView.addJavascriptInterface(new AndroidBridge(), "SteadyAndroid");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage msg) {
                Log.d("SteadyWebView", msg.messageLevel() + ": " + msg.message() + " (" + msg.lineNumber() + ")");
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                            if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                if (pendingPermissionRequest != null) pendingPermissionRequest.deny();
                                pendingPermissionRequest = request;
                                requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_REQUEST);
                            } else {
                                request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                            }
                            return;
                        }
                    }
                    request.deny();
                });
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (pendingFileCallback != null) pendingFileCallback.onReceiveValue(null);
                pendingFileCallback = filePathCallback;
                try {
                    startActivityForResult(fileChooserParams.createIntent(), FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception e) {
                    pendingFileCallback = null;
                    return false;
                }
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String url = uri != null ? uri.toString() : "";
                if (url.startsWith("file:///android_asset/")) return false;
                if ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
                }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                installBridge();
                openPendingReminder();
            }
        });
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#283c43"));
        root.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets sys = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
                return insets;
            });
        } else if (Build.VERSION.SDK_INT >= 20) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                return insets;
            });
        }
        root.requestApplyInsets();
        webView.loadUrl("file:///android_asset/index.html");
    }

    private void installBridge() {
        String script = "window.webkit={messageHandlers:{"
                + "taskReminders:{postMessage:v=>SteadyAndroid.schedule(JSON.stringify(v),'task')},"
                + "salahReminders:{postMessage:v=>SteadyAndroid.schedule(JSON.stringify(v),'salah')},"
                + "enableReminders:{postMessage:()=>SteadyAndroid.requestNotifications()},"
                + "disableReminders:{postMessage:()=>SteadyAndroid.disableReminders()},"
                + "notificationStatus:{postMessage:()=>SteadyAndroid.checkNotificationStatus()},"
                + "testReminders:{postMessage:()=>SteadyAndroid.testReminder()},"
                + "batterySettings:{postMessage:()=>SteadyAndroid.openBatterySettings()},"
                + "enableSalah:{postMessage:()=>SteadyAndroid.enableSalah()},"
                + "saveBinaryFile:{postMessage:v=>SteadyAndroid.saveBinaryFile(v.name,v.base64,v.mime)},"
                + "appIcon:{postMessage:v=>SteadyAndroid.setAppIcon(String(v||''))},"
                + "previewAzan:{postMessage:()=>SteadyAndroid.previewAzan()}"
                + "}};window.steadyRefreshReminders?.();";
        webView.evaluateJavascript(script, null);
    }

    private void handleNotificationIntent(Intent intent) {
        ReminderReceiver.stopAzan();
        if (intent == null) return;
        int notifyId = intent.getIntExtra(ReminderReceiver.EXTRA_NOTIFY_ID, 0);
        if (notifyId != 0) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.cancel(notifyId);
        }
        String reminder = intent.getStringExtra(ReminderReceiver.EXTRA_REMINDER);
        if ((reminder == null || reminder.isEmpty()) && intent.getData() != null) {
            Uri data = intent.getData();
            if ("steady".equals(data.getScheme()) && "reminder".equals(data.getHost())) {
                String path = data.getPath();
                if (path != null && path.startsWith("/")) reminder = path.substring(1);
            }
        }
        if (reminder != null && !reminder.isEmpty()) pendingReminder = reminder;
    }

    private void openPendingReminder() {
        if (pendingReminder == null || pendingReminder.isEmpty() || webView == null) return;
        String id = JSONObject.quote(pendingReminder);
        webView.evaluateJavascript("window.steadyOpenReminder?.(" + id + ")", null);
        pendingReminder = null;
    }

    @Override public void onPause() {
        if (webView != null) webView.evaluateJavascript("window.steadyFlushBeforeBackground?.()", null);
        super.onPause();
    }

    @Override public void onStop() {
        if (webView != null) webView.evaluateJavascript("window.steadyFlushBeforeBackground?.()", null);
        super.onStop();
    }

    @Override public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleNotificationIntent(intent);
        openPendingReminder();
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == NOTIFICATIONS_REQUEST && webView != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            webView.evaluateJavascript("window.steadySalahPermission?.(" + granted + ");window.steadyNotificationStatus?.(" + granted + ");", null);
        } else if (requestCode == CAMERA_REQUEST && pendingPermissionRequest != null) {
            PermissionRequest req = pendingPermissionRequest;
            pendingPermissionRequest = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                req.deny();
            }
        }
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        NotificationChannel tasks = new NotificationChannel(ReminderReceiver.TASK_CHANNEL, "Task alarms", NotificationManager.IMPORTANCE_HIGH);
        tasks.setDescription("Alarm-style reminders when a planned Steady task starts.");
        tasks.enableVibration(true);
        tasks.setVibrationPattern(new long[]{0, 600, 300, 600, 300, 600});
        tasks.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        tasks.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        NotificationChannel salah = new NotificationChannel(ReminderReceiver.SALAH_CHANNEL, "Salah Azan alarms", NotificationManager.IMPORTANCE_HIGH);
        salah.setDescription("Prayer-time reminders with the Azan sound.");
        salah.enableVibration(true);
        salah.setVibrationPattern(new long[]{0, 500, 300, 500});
        salah.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        salah.setSound(null, null);
        NotificationChannel downloads = new NotificationChannel("steady_downloads", "Downloads", NotificationManager.IMPORTANCE_HIGH);
        downloads.setDescription("Notifications for downloaded Steady PDFs.");
        manager.createNotificationChannel(tasks);
        manager.createNotificationChannel(salah);
        manager.createNotificationChannel(downloads);
    }

    private final class AndroidBridge {
        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                boolean needPerm = Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
                if (needPerm) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS_REQUEST);
                }
                if (Build.VERSION.SDK_INT >= 31) {
                    AlarmManager alarms = getSystemService(AlarmManager.class);
                    if (alarms != null && !alarms.canScheduleExactAlarms()) {
                        startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                    }
                }
                if (!needPerm && webView != null) {
                    webView.evaluateJavascript("window.steadyNotificationStatus?.(true)", null);
                }
            });
        }
        @JavascriptInterface public void disableReminders() {
            runOnUiThread(() -> {
                try { scheduleReminders("{\"enabled\":false,\"items\":[]}", "task"); } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void checkNotificationStatus() {
            runOnUiThread(() -> {
                NotificationManager nm = getSystemService(NotificationManager.class);
                boolean notifOn = nm != null && nm.areNotificationsEnabled();
                boolean permOn = Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
                boolean exactOn = true;
                if (Build.VERSION.SDK_INT >= 31) {
                    AlarmManager alarms = getSystemService(AlarmManager.class);
                    exactOn = alarms != null && alarms.canScheduleExactAlarms();
                }
                String msg = (!notifOn || !permOn)
                        ? "Notifications are disabled on this device. Tap Enable notifications or allow Steady notifications in phone settings."
                        : (!exactOn
                            ? "Notifications are enabled, but exact alarms are off. Tap Enable notifications to allow exact alarm timing."
                            : "Notifications and exact alarms are enabled on this device.");
                if (webView != null) {
                    webView.evaluateJavascript("window.steadyNotificationDetail?.(" + org.json.JSONObject.quote(msg) + ")", null);
                }
            });
        }
        @JavascriptInterface public void testReminder() {
            Intent intent = new Intent(MainActivity.this, ReminderReceiver.class)
                    .putExtra(ReminderReceiver.EXTRA_REMINDER, "test")
                    .putExtra(ReminderReceiver.EXTRA_TITLE, "Steady test alarm")
                    .putExtra(ReminderReceiver.EXTRA_TIME, "Now")
                    .putExtra(ReminderReceiver.EXTRA_SALAH, false);
            sendBroadcast(intent);
        }
        @JavascriptInterface public void openBatterySettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                    } catch (Exception ignored) { }
                }
            });
        }
        @JavascriptInterface public void enableSalah() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS_REQUEST);
                    return;
                }
                if (webView != null) webView.evaluateJavascript("window.steadySalahPermission?.(true)", null);
            });
        }
        @JavascriptInterface public void saveBinaryFile(String name, String base64, String mime) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                Uri savedUri = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    cv.put(MediaStore.Downloads.IS_PENDING, 1);
                    savedUri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (savedUri != null) {
                        try (OutputStream out = getContentResolver().openOutputStream(savedUri)) { out.write(bytes); }
                        cv.clear(); cv.put(MediaStore.Downloads.IS_PENDING, 0);
                        getContentResolver().update(savedUri, cv, null, null);
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    dir.mkdirs();
                    File outFile = new File(dir, name);
                    try (FileOutputStream out = new FileOutputStream(outFile)) { out.write(bytes); }
                    savedUri = Uri.fromFile(outFile);
                }
                if (savedUri != null) {
                    Intent viewIntent = new Intent(Intent.ACTION_VIEW)
                            .setDataAndType(savedUri, mime)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    PendingIntent openPdf = PendingIntent.getActivity(MainActivity.this, ("pdf" + name).hashCode(), viewIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    Notification.Builder nb = (Build.VERSION.SDK_INT >= 26
                            ? new Notification.Builder(MainActivity.this, "steady_downloads")
                            : new Notification.Builder(MainActivity.this))
                            .setSmallIcon(android.R.drawable.stat_sys_download_done)
                            .setContentTitle("PDF downloaded")
                            .setContentText(name + " · Tap to open")
                            .setContentIntent(openPdf)
                            .setAutoCancel(true);
                    NotificationManager nm = getSystemService(NotificationManager.class);
                    if (nm != null) nm.notify(("pdf" + name).hashCode(), nb.build());
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads: " + name, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                Log.e("SteadyWebView", "Save PDF failed", e);
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save PDF.", Toast.LENGTH_SHORT).show());
            }
        }
        @JavascriptInterface public void setAppIcon(String iconName) {
            String target = "ocean".equals(iconName) ? ".MainActivityOcean"
                    : "amber".equals(iconName) ? ".MainActivityAmber"
                    : "minimal".equals(iconName) ? ".MainActivityMinimal"
                    : ".MainActivityDefault";
            String[] aliases = {".MainActivityDefault", ".MainActivityOcean", ".MainActivityAmber", ".MainActivityMinimal"};
            PackageManager pm = getPackageManager();
            for (String alias : aliases) {
                int state = alias.equals(target) ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
                pm.setComponentEnabledSetting(new ComponentName(MainActivity.this, getPackageName() + alias), state, PackageManager.DONT_KILL_APP);
            }
        }
        @JavascriptInterface public void previewAzan() {
            ReminderReceiver.toggleAzanPreview(MainActivity.this);
        }
        @JavascriptInterface public void schedule(String body, String type) {
            try { scheduleReminders(body, type); } catch (Exception e) { Log.e("SteadyWebView", "Schedule failed", e); }
        }
    }

    private void scheduleReminders(String rawBody, String type) throws Exception {
        boolean enabled = true;
        JSONArray items;
        if (rawBody != null && rawBody.trim().startsWith("[")) {
            items = new JSONArray(rawBody);
        } else {
            JSONObject body = new JSONObject(rawBody);
            enabled = body.optBoolean("enabled", true);
            items = body.optJSONArray("items");
        }
        AlarmManager alarms = getSystemService(AlarmManager.class);
        for (String id : getSharedPreferences("reminders", MODE_PRIVATE).getStringSet(type, new HashSet<>())) {
            PendingIntent old = reminderIntent(id, type);
            if (old != null) alarms.cancel(old);
        }
        Set<String> saved = new HashSet<>();
        if (enabled && items != null) {
            long now = System.currentTimeMillis();
            for (int index = 0; index < items.length(); index++) {
                JSONObject item = items.getJSONObject(index);
                long at = item.optLong("at");
                String id = item.optString("id");
                if (at <= now || id.isEmpty()) continue;
                String fullId = ("salah".equals(type) ? "salah/" : "") + id;
                Intent intent = new Intent(this, ReminderReceiver.class)
                        .putExtra(ReminderReceiver.EXTRA_REMINDER, fullId)
                        .putExtra(ReminderReceiver.EXTRA_TITLE, item.optString("title"))
                        .putExtra(ReminderReceiver.EXTRA_TIME, item.optString("time"))
                        .putExtra(ReminderReceiver.EXTRA_SALAH, "salah".equals(type))
                        .putExtra(ReminderReceiver.EXTRA_AZAN_SOUND, "salah".equals(type) && !"silent".equals(item.optString("sound")));
                PendingIntent pending = PendingIntent.getBroadcast(this, (type + id).hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                Intent showActivity = new Intent(this, MainActivity.class)
                        .setData(Uri.parse("steady://reminder/" + Uri.encode(fullId)))
                        .putExtra(ReminderReceiver.EXTRA_REMINDER, fullId)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent showIntent = PendingIntent.getActivity(this, ("show" + type + id).hashCode(), showActivity, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
                    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                } else if (Build.VERSION.SDK_INT >= 21) {
                    alarms.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showIntent), pending);
                } else {
                    alarms.setExact(AlarmManager.RTC_WAKEUP, at, pending);
                }
                saved.add(id);
            }
        }
        getSharedPreferences("reminders", MODE_PRIVATE).edit().putStringSet(type, saved).apply();
    }

    private PendingIntent reminderIntent(String id, String type) {
        Intent intent = new Intent(this, ReminderReceiver.class);
        return PendingIntent.getBroadcast(this, (type + id).hashCode(), intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && pendingFileCallback != null) {
            pendingFileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            pendingFileCallback = null;
        }
    }
}
