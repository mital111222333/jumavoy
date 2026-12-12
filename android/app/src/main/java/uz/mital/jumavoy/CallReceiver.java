package uz.mital.jumavoy;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

/**
 * The minute of a call: an incoming-call notification that rings until it is answered (FLAG_INSISTENT) and opens the
 * call screen by itself over the lock screen (full-screen intent). The next ring is set at once — 5 minutes later
 * (an alarm 3 rings, a reminder 2) — and taken off when he answers. Also: a restart of the phone puts the calls back.
 */
public class CallReceiver extends BroadcastReceiver {
  static final String CH = "jv_calls_1", NID_TAG = "jv_call";

  @Override public void onReceive(Context c, Intent i) {
    if (!Calls.ACTION_RING.equals(i.getAction())) return;
    int id = i.getIntExtra("id", 0), ring = i.getIntExtra("ring", 1);
    long at = i.getLongExtra("at", 0);
    boolean wake = i.getBooleanExtra("wake", false);
    String text = i.getStringExtra("text"), say = i.getStringExtra("say");
    if (id > 0 && Calls.prefs(c).getBoolean("done_" + id + "_" + at, false)) return;
    int max = wake ? 3 : 2;
    if (ring < max) Calls.schedule(c, id, System.currentTimeMillis() + 5 * 60_000L, text, say, wake, ring + 1);
    ring(c, id, at, text, say, wake, ring);
  }

  /** after a restart of the phone / an update of the app: the saved calls go back on the alarm clock (only these actions) */
  public static class Boot extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      String a = i.getAction();
      if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a) || "android.intent.action.QUICKBOOT_POWERON".equals(a)) Calls.restore(c);
    }
  }

  static boolean canNotify(Context c) {
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm == null || !nm.areNotificationsEnabled()) return false;
    return Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
  }
  static boolean canFullScreen(Context c) {
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    return nm != null && (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent());
  }

  static void channel(Context c) {
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm == null || nm.getNotificationChannel(CH) != null) return;
    NotificationChannel ch = new NotificationChannel(CH, "Звонки JUMAVOY (будильник, напоминания)", NotificationManager.IMPORTANCE_HIGH);
    ch.setDescription("JUMAVOY звонит, когда пора вставать или есть напоминание");
    Uri tone = RingtoneManager.getActualDefaultRingtoneUri(c, RingtoneManager.TYPE_RINGTONE);
    if (tone == null) tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
    ch.setSound(tone, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
    ch.enableVibration(true); ch.setVibrationPattern(new long[] { 0, 900, 700, 900, 700, 900 });
    ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    ch.setBypassDnd(true);
    nm.createNotificationChannel(ch);
  }

  static Intent screen(Context c, int id, long at, String text, String say, boolean wake, int ring, boolean answer) {
    return new Intent(c, CallActivity.class).setData(Uri.parse("jumavoy://screen/" + id + "/" + ring + (answer ? "/a" : "")))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      .putExtra("id", id).putExtra("at", at).putExtra("text", text).putExtra("say", say).putExtra("wake", wake).putExtra("ring", ring).putExtra("answer", answer);
  }

  static void ring(Context c, int id, long at, String text, String say, boolean wake, int ring) {
    channel(c);
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    PendingIntent full = PendingIntent.getActivity(c, Calls.code(id, ring), screen(c, id, at, text, say, wake, ring, false), flags);
    PendingIntent ans = PendingIntent.getActivity(c, Calls.code(id, ring) + 400_000_001, screen(c, id, at, text, say, wake, ring, true), flags);
    Intent decl = new Intent(c, CallActivity.Decline.class).setData(Uri.parse("jumavoy://decline/" + id + "/" + ring)).putExtra("id", id).putExtra("at", at).putExtra("wake", wake);
    PendingIntent dec = PendingIntent.getBroadcast(c, Calls.code(id, ring) + 800_000_001, decl, flags);
    Notification.Builder b = new Notification.Builder(c, CH)
      .setSmallIcon(R.drawable.ic_mono)
      .setContentTitle(wake ? "📞 JUMAVOY — uyg'otish" : "📞 JUMAVOY qo'ng'iroq qilyapti")
      .setContentText(text == null ? "" : text)
      .setCategory(Notification.CATEGORY_CALL)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true).setAutoCancel(false)
      .setTimeoutAfter(60_000)
      .setContentIntent(full)
      .setFullScreenIntent(full, true)
      .addAction(new Notification.Action.Builder(null, "❌ Rad etish", dec).build())
      .addAction(new Notification.Action.Builder(null, "📞 Javob berish", ans).build());
    Notification n = b.build();
    n.flags |= Notification.FLAG_INSISTENT; // rings and vibrates again and again until answered or 60 s pass
    try { if (nm != null && canNotify(c)) nm.notify(NID_TAG, id, n); } catch (SecurityException ignored) { }
    // the whole screen, always (12.12): Android shows a full-screen call only on a locked / dark screen — with the
    // phone in hand it is just a banner in the shade. With «поверх других приложений» the call screen opens itself.
    if (!canNotify(c) || !canFullScreen(c) || canOverlay(c)) { try { c.startActivity(screen(c, id, at, text, say, wake, ring, false)); } catch (Exception ignored) { } }
  }
  static boolean canOverlay(Context c) { return android.provider.Settings.canDrawOverlays(c); }

  static void stop(Context c, int id) {
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm != null) nm.cancel(NID_TAG, id);
  }
}
