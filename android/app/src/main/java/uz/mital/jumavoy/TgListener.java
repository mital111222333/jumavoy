package uz.mital.jumavoy;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * 📞 A call set in Telegram rings at once (12.12.2026). The phone has no Google services, so the server cannot push to
 * the app, and the background sync runs only every ~15 minutes: «позвони через 3 минуты» in Telegram came only as a
 * message. Now, when a notification from the JUMAVOY chat in Telegram appears, the app takes its calls from the server
 * right away (and again a few seconds later: the bot first shows «Думаю…» and writes the reminder a moment after).
 * Only the app and the chat name of the notification are read — never its text — and nothing is kept.
 * Needs «Доступ к уведомлениям» for JUMAVOY (the calls screen has the button).
 */
public class TgListener extends NotificationListenerService {
  static final String[] TELEGRAM = { "org.telegram.messenger", "org.telegram.messenger.web", "org.telegram.plus",
    "org.thunderdog.challegram", "nekox.messenger", "tw.nekomimi.nekogram", "org.telegram.messenger.beta" };
  static final long[] AGAIN_MS = { 0, 5_000, 12_000, 25_000 };
  final Handler h = new Handler(Looper.getMainLooper());
  long last = 0;

  @Override public void onNotificationPosted(StatusBarNotification sbn) {
    try {
      if (sbn == null || !isTelegram(sbn.getPackageName())) return;
      Bundle x = sbn.getNotification() == null ? null : sbn.getNotification().extras;
      if (x == null) return;
      String who = String.valueOf(x.getCharSequence(Notification.EXTRA_TITLE)) + " " + String.valueOf(x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE));
      if (!who.toUpperCase(java.util.Locale.ROOT).contains("JUMAVOY") && !who.contains("MitalAI")) return;
      long now = System.currentTimeMillis();
      if (now - last < 3_000) return; // one message = several notification updates
      last = now;
      h.removeCallbacksAndMessages(null);
      final Context c = getApplicationContext();
      for (long d : AGAIN_MS) h.postDelayed(() -> new Thread(() -> Calls.syncNow(c), "jumavoy-calls-tg").start(), d);
    } catch (Exception ignored) { }
  }

  static boolean isTelegram(String p) {
    if (p == null) return false;
    for (String t : TELEGRAM) if (t.equals(p)) return true;
    return false;
  }

  /** is «Доступ к уведомлениям» on for JUMAVOY */
  static boolean on(Context c) {
    String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
    return s != null && s.contains(new ComponentName(c, TgListener.class).flattenToString());
  }
}
