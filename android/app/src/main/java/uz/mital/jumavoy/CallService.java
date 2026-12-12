package uz.mital.jumavoy;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;

/**
 * 📞 JUMAVOY is always «on the line» (12.12.2026). Real case: «2 минутан кейн тел квор» in Telegram at 23:13 — the app
 * last asked for calls at 23:13:19, the reminder was made at 23:13:31, and the next ask came at 23:19, after the call
 * time. The Telegram notification (TgListener) does not come while the JUMAVOY chat is open on the screen, the phone has
 * no Google push, and Android runs the background job only every ~15 minutes. So a small foreground service asks the
 * server for the coming calls every 30 seconds (a tiny request; the calls themselves still ring from the alarm clock).
 * Android requires a quiet notification for it: «JUMAVOY на связи — звонки придут вовремя».
 */
public class CallService extends Service {
  static final String CH = "jv_live_1";
  static final int NID = 7302;
  static final long EVERY_MS = 30_000;
  HandlerThread th; Handler h;

  static void start(Context c) {
    if (Calls.prefs(c).getString("key", "").isEmpty()) return; // not connected yet
    try {
      Intent i = new Intent(c, CallService.class);
      if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    } catch (Exception ignored) { /* Android refused a start from the background: the job and TgListener still work */ }
  }

  @Override public void onCreate() {
    super.onCreate();
    NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    if (nm != null && nm.getNotificationChannel(CH) == null) {
      NotificationChannel ch = new NotificationChannel(CH, "JUMAVOY на связи", NotificationManager.IMPORTANCE_MIN);
      ch.setDescription("Тихий значок: приложение ждёт звонков от JUMAVOY"); ch.setShowBadge(false); ch.setSound(null, null);
      nm.createNotificationChannel(ch);
    }
    PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    Notification n = new Notification.Builder(this, CH).setSmallIcon(R.drawable.ic_mono)
      .setContentTitle("JUMAVOY на связи").setContentText("Звонки и напоминания придут вовремя")
      .setOngoing(true).setContentIntent(open).build();
    try {
      if (Build.VERSION.SDK_INT >= 34) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
      else startForeground(NID, n);
    } catch (Exception e) { stopSelf(); return; }
    th = new HandlerThread("jumavoy-live"); th.start();
    h = new Handler(th.getLooper());
    h.post(tick);
  }

  final Runnable tick = new Runnable() {
    @Override public void run() {
      Calls.syncNow(CallService.this);
      if (h != null) h.postDelayed(this, EVERY_MS);
    }
  };

  @Override public int onStartCommand(Intent i, int flags, int id) { return START_STICKY; }
  @Override public void onDestroy() { if (h != null) h.removeCallbacksAndMessages(null); if (th != null) th.quitSafely(); super.onDestroy(); }
  @Override public IBinder onBind(Intent i) { return null; }
}
