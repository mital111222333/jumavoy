package uz.mital.jumavoy;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

/**
 * 📞 JUMAVOY rings like a phone call for alarms and reminders (08.12.2026).
 * The bot keeps the reminders (made in Telegram or in the app); the app takes the coming ones (server op «calls»),
 * puts each on the phone's alarm clock (AlarmManager.setAlarmClock — survives sleep and the battery saver) and at that
 * minute CallReceiver shows an incoming-call screen (CallActivity). Synced when the app opens, after every answer,
 * every 15 minutes in the background (SyncJob) and after a restart of the phone (CallReceiver, from the saved list).
 *
 * JS → window.JumavoyCalls.setLink(chat, key) / sync() / test() / status()
 */
public class Calls {
  static final String API = "https://oxchgcfyzszemqlvdjjr.supabase.co/functions/v1/ai-bot/app";
  static final String ACTION_RING = "uz.mital.jumavoy.RING";
  static final int JOB = 7301;
  final Context ctx;

  Calls(Context c) { ctx = c.getApplicationContext(); }

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("calls", Context.MODE_PRIVATE); }

  // ── JS ──
  @JavascriptInterface public void setLink(String chat, String key) {
    if (chat == null || key == null || !chat.matches("\\d+") || !key.matches("[0-9a-f]{32}")) return;
    SharedPreferences p = prefs(ctx);
    if (!chat.equals(p.getString("chat", "")) || !key.equals(p.getString("key", ""))) p.edit().putString("chat", chat).putString("key", key).apply();
    startJob(ctx);
    CallService.start(ctx);
    sync();
  }
  @JavascriptInterface public void sync() { new Thread(() -> syncNow(ctx), "jumavoy-calls").start(); }
  /** a test call in 10 seconds (the «Проверка» screen): also asks for what the call needs (battery saver off) */
  @JavascriptInterface public void test() {
    askBattery(ctx);
    schedule(ctx, -1, System.currentTimeMillis() + 10_000, "Sinov qo'ng'irog'i",
      "Assalomu alaykum! Bu JUMAVOY sinov qo'ng'irog'i. Endi uyg'otish va eslatmalar shunday qo'ng'iroq bo'lib keladi.", false, 1);
  }
  /** for «Проверка»: how many calls are on the alarm clock and what the phone allows */
  @JavascriptInterface public String status() {
    try {
      JSONObject o = new JSONObject();
      o.put("count", prefs(ctx).getStringSet("ids", new HashSet<>()).size());
      o.put("synced", prefs(ctx).getLong("synced", 0));
      o.put("exact", canExact(ctx));
      o.put("fullScreen", CallReceiver.canFullScreen(ctx));
      o.put("notify", CallReceiver.canNotify(ctx));
      PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
      o.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
      o.put("instant", TgListener.on(ctx)); // a call set in Telegram rings at once (TgListener)
      o.put("overlay", CallReceiver.canOverlay(ctx));
      o.put("live", true); // CallService: every 30 s // the call opens on the whole screen even with the phone in use
      return o.toString();
    } catch (Exception e) { return "{}"; }
  }
  /** the calls screen (12.12): the coming calls as the server gave them [{id, at, text, say, wake}] */
  @JavascriptInterface public String upcoming() { return prefs(ctx).getString("list", "[]"); }
  @JavascriptInterface public void fixSettings() { // the page's button: the next missing permission
    if (!CallReceiver.canFullScreen(ctx) && Build.VERSION.SDK_INT >= 34) open(ctx, new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + ctx.getPackageName())));
    else if (!canExact(ctx) && Build.VERSION.SDK_INT >= 31) open(ctx, new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + ctx.getPackageName())));
    else if (!CallReceiver.canNotify(ctx)) open(ctx, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName()));
    else if (askBatteryIfNeeded(ctx)) return;
    else if (!CallReceiver.canOverlay(ctx)) open(ctx, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.getPackageName())));
    else if (!TgListener.on(ctx)) open(ctx, new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
  }

  static void open(Context c, Intent i) { try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { } }
  static boolean askBatteryIfNeeded(Context c) {
    PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
    if (pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName())) return false;
    askBattery(c); return true;
  }
  @android.annotation.SuppressLint("BatteryLife")
  static void askBattery(Context c) {
    PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
    if (pm != null && !pm.isIgnoringBatteryOptimizations(c.getPackageName()))
      open(c, new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName())));
  }

  // ── the server ──
  static JSONObject post(Context c, JSONObject body, int timeoutMs) throws Exception {
    SharedPreferences p = prefs(c);
    String chat = p.getString("chat", ""), key = p.getString("key", "");
    if (chat.isEmpty() || key.isEmpty()) throw new Exception("no link");
    HttpURLConnection h = (HttpURLConnection) new URL(API).openConnection();
    h.setConnectTimeout(timeoutMs); h.setReadTimeout(timeoutMs); h.setRequestMethod("POST"); h.setDoOutput(true);
    h.setRequestProperty("content-type", "application/json"); h.setRequestProperty("x-app-chat", chat); h.setRequestProperty("x-app-key", key);
    try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
    byte[] b = read(h.getResponseCode() < 400 ? h.getInputStream() : h.getErrorStream());
    String ct = String.valueOf(h.getContentType());
    h.disconnect();
    if (ct.startsWith("audio/")) { JSONObject o = new JSONObject(); o.put("_audio", android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP)); return o; }
    return new JSONObject(new String(b, StandardCharsets.UTF_8));
  }
  static byte[] read(InputStream in) throws Exception {
    if (in == null) return new byte[0];
    ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    in.close(); return out.toByteArray();
  }

  static synchronized void syncNow(Context c) {
    try {
      JSONObject r = post(c, new JSONObject().put("op", "calls").put("instant", TgListener.on(c)), 20000);
      JSONArray list = r.optJSONArray("calls");
      if (list == null) return;
      prefs(c).edit().putString("list", list.toString()).putLong("synced", System.currentTimeMillis()).apply();
      apply(c, list);
    } catch (Exception ignored) { /* no internet: the alarms already set stay */ }
  }

  /** puts the list on the alarm clock; a reminder that is gone (cancelled, done) is taken off */
  static void apply(Context c, JSONArray list) {
    SharedPreferences p = prefs(c);
    Set<String> old = new HashSet<>(p.getStringSet("ids", new HashSet<>())), now = new HashSet<>();
    long t = System.currentTimeMillis();
    for (int k = 0; k < list.length(); k++) {
      JSONObject x = list.optJSONObject(k); if (x == null) continue;
      long at = x.optLong("at"); int id = x.optInt("id");
      if (at < t - 60_000 || id <= 0) continue;
      if (p.getBoolean("done_" + id + "_" + at, false)) continue; // already answered on this phone
      schedule(c, id, Math.max(at, t + 1000), x.optString("text"), x.optString("say"), x.optBoolean("wake"), 1);
      now.add(String.valueOf(id));
    }
    for (String s : old) if (!now.contains(s)) cancel(c, Integer.parseInt(s));
    p.edit().putStringSet("ids", now).apply();
  }

  static int code(int id, int ring) { return (Math.abs(id) % 100_000_000) * 4 + Math.min(ring, 3); }

  static PendingIntent ringIntent(Context c, int id, long at, String text, String say, boolean wake, int ring, int flags) {
    Intent i = new Intent(c, CallReceiver.class).setAction(ACTION_RING).setData(Uri.parse("jumavoy://call/" + id + "/" + ring))
      .putExtra("id", id).putExtra("at", at).putExtra("text", text).putExtra("say", say).putExtra("wake", wake).putExtra("ring", ring);
    return PendingIntent.getBroadcast(c, code(id, ring), i, flags | PendingIntent.FLAG_IMMUTABLE);
  }

  static boolean canExact(Context c) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    return am != null && (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms());
  }

  static void schedule(Context c, int id, long at, String text, String say, boolean wake, int ring) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return;
    PendingIntent pi = ringIntent(c, id, at, text, say, wake, ring, PendingIntent.FLAG_UPDATE_CURRENT);
    try {
      if (canExact(c)) {
        Intent show = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent sp = PendingIntent.getActivity(c, 0, show, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, sp), pi);
      } else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); // without the exact-alarm right: within a few minutes
    } catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); }
  }

  static void cancel(Context c, int id) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return;
    for (int ring = 1; ring <= 3; ring++) {
      PendingIntent pi = ringIntent(c, id, 0, "", "", false, ring, PendingIntent.FLAG_NO_CREATE);
      if (pi != null) { am.cancel(pi); pi.cancel(); }
    }
  }

  /** the call was answered (or declined for good): no more rings for it, the bot marks it done */
  static void done(Context c, int id, long at, boolean tellServer) {
    cancel(c, id);
    if (id <= 0) return;
    prefs(c).edit().putBoolean("done_" + id + "_" + at, true).apply();
    if (tellServer) new Thread(() -> { try { post(c, new JSONObject().put("op", "call_done").put("id", id), 15000); } catch (Exception ignored) { } }, "jumavoy-call-done").start();
  }

  /** after a restart of the phone: the saved list goes back on the alarm clock */
  static void restore(Context c) {
    try { apply(c, new JSONArray(prefs(c).getString("list", "[]"))); } catch (Exception ignored) { }
    startJob(c);
    CallService.start(c);
  }

  static void startJob(Context c) {
    JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
    if (js == null || js.getPendingJob(JOB) != null) return;
    try {
      js.schedule(new JobInfo.Builder(JOB, new ComponentName(c, SyncJob.class))
        .setPeriodic(15 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    } catch (Exception ignored) { }
  }
}
