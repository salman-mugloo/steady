package local.steady.android;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

public final class ReminderReceiver extends BroadcastReceiver {
    static final String TASK_CHANNEL = "steady_tasks_alarm_v2";
    static final String SALAH_CHANNEL = "steady_salah_azan_v2";
    static final String ACTION_STOP_AZAN = "local.steady.android.STOP_AZAN";
    static final String EXTRA_REMINDER = "reminder";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_TIME = "time";
    static final String EXTRA_SALAH = "salah";
    static final String EXTRA_AZAN_SOUND = "azan_sound";
    static final String EXTRA_NOTIFY_ID = "notify_id";
    private static MediaPlayer activeAzanPlayer;

    @Override public void onReceive(Context context, Intent intent) {
        if (ACTION_STOP_AZAN.equals(intent.getAction())) {
            stopAzan();
            int notifyId = intent.getIntExtra(EXTRA_NOTIFY_ID, 0);
            if (notifyId != 0) {
                NotificationManager manager = context.getSystemService(NotificationManager.class);
                if (manager != null) manager.cancel(notifyId);
            }
            return;
        }
        boolean salah = intent.getBooleanExtra(EXTRA_SALAH, false);
        boolean azanSound = intent.getBooleanExtra(EXTRA_AZAN_SOUND, false);
        String reminderId = intent.getStringExtra(EXTRA_REMINDER);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String time = intent.getStringExtra(EXTRA_TIME);
        int notifyId = ("notify" + reminderId).hashCode();
        Intent open = new Intent(context, MainActivity.class)
                .setData(Uri.parse("steady://reminder/" + Uri.encode(reminderId != null ? reminderId : "")))
                .putExtra(EXTRA_REMINDER, reminderId)
                .putExtra(EXTRA_NOTIFY_ID, notifyId)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent target = PendingIntent.getActivity(context, ("open" + reminderId).hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent stopIntent = new Intent(context, ReminderReceiver.class).setAction(ACTION_STOP_AZAN).putExtra(EXTRA_NOTIFY_ID, notifyId);
        PendingIntent stopPending = PendingIntent.getBroadcast(context, ("stop" + reminderId).hashCode(), stopIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (salah && azanSound) playAzan(context);
        String message = salah ? "It is time for " + title + ". Tap to open Salah & update status." : "Your planned session starts now.";
        Notification.Builder notification = (Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, salah ? SALAH_CHANNEL : TASK_CHANNEL)
                : new Notification.Builder(context))
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(salah ? "Time for " + title : title + " is scheduled to start")
                .setContentText(message)
                .setSubText(time)
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(target)
                .setDeleteIntent(stopPending)
                .setFullScreenIntent(target, true)
                .setAutoCancel(true);
        if (salah) {
            notification.addAction(new Notification.Action.Builder(null, "Open Salah", target).build());
            if (azanSound) {
                notification.addAction(new Notification.Action.Builder(null, "Stop Azan", stopPending).build());
            }
        }
        if (!salah && Build.VERSION.SDK_INT < 26) {
            notification.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), AudioAttributes.USAGE_ALARM);
            notification.setVibrate(new long[]{0, 600, 300, 600, 300, 600});
            notification.setPriority(Notification.PRIORITY_MAX);
        }
        Notification built = notification.build();
        if (!salah) built.flags |= Notification.FLAG_INSISTENT;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.notify(notifyId, built);
    }

    static synchronized void stopAzan() {
        if (activeAzanPlayer == null) return;
        try {
            if (activeAzanPlayer.isPlaying()) activeAzanPlayer.stop();
        } catch (Exception ignored) { }
        try {
            activeAzanPlayer.release();
        } catch (Exception ignored) { }
        activeAzanPlayer = null;
    }

    static synchronized void toggleAzanPreview(Context context) {
        if (activeAzanPlayer != null) {
            stopAzan();
            return;
        }
        playAzan(context);
    }

    static synchronized void playAzan(Context context) {
        stopAzan();
        try {
            MediaPlayer player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            player.setDataSource(context.getApplicationContext(), Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.steady_azan));
            player.prepare();
            player.setOnCompletionListener(mp -> stopAzan());
            activeAzanPlayer = player;
            player.start();
        } catch (Exception ignored) { }
    }
}
