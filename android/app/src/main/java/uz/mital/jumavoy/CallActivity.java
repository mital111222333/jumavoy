package uz.mital.jumavoy;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Locale;

/**
 * The incoming-call screen: «JUMAVOY qo'ng'iroq qilyapti», green — answer, red — decline. Over the lock screen, the
 * screen turns on. While it rings, the voice is already being made on the server (the same Gemini voice as the bot's
 * answers); answered → it is played loud. No internet or no voice in 6 s → the phone's own voice reads it, and the text
 * is on the screen anyway. Answered = done: no more rings, the bot marks the alarm done (Telegram stops nagging).
 */
public class CallActivity extends Activity {
  final Handler ui = new Handler(Looper.getMainLooper());
  int id, ring; long at; boolean wake, answered; String text, say;
  volatile File wav; volatile boolean voiceFailed;
  MediaPlayer player; TextToSpeech tts;
  TextView status; LinearLayout buttons, names, after;

  @SuppressWarnings("deprecation")
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
    else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    setVolumeControlStream(AudioManager.STREAM_ALARM);
    read(getIntent());
    build();
    fetchVoice();
    if (getIntent().getBooleanExtra("answer", false)) answer();
    else ui.postDelayed(() -> { if (!answered && !isFinishing()) finish(); }, 62_000); // like a missed call; the next ring is set
  }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i); setIntent(i);
    if (i.getIntExtra("id", 0) == id && i.getBooleanExtra("answer", false) && !answered) answer();
  }

  void read(Intent i) {
    id = i.getIntExtra("id", 0); ring = i.getIntExtra("ring", 1); at = i.getLongExtra("at", 0); wake = i.getBooleanExtra("wake", false);
    text = i.getStringExtra("text"); say = i.getStringExtra("say");
    if (say == null || say.isEmpty()) say = text == null ? "" : text;
  }

  // ── the screen, built in code (no layout files) ──
  int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
  TextView label(String s, float size, int color, boolean bold) {
    TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setGravity(Gravity.CENTER);
    if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); return t;
  }
  Button round(String s, int color, View.OnClickListener l) {
    Button x = new Button(this); x.setText(s); x.setTextSize(28); x.setTextColor(Color.WHITE); x.setAllCaps(false);
    GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(color); x.setBackground(g);
    x.setOnClickListener(l); return x;
  }
  Button pill(String s, int color, View.OnClickListener l) {
    Button x = new Button(this); x.setText(s); x.setTextSize(18); x.setTextColor(Color.WHITE); x.setAllCaps(false);
    GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(28)); g.setColor(color); x.setBackground(g);
    x.setPadding(dp(24), dp(14), dp(24), dp(14)); x.setOnClickListener(l); return x;
  }

  void build() {
    LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setGravity(Gravity.CENTER_HORIZONTAL);
    root.setBackgroundColor(Color.rgb(8, 10, 18)); root.setPadding(dp(24), dp(72), dp(24), dp(56));
    ImageView icon = new ImageView(this); icon.setImageResource(R.mipmap.ic_launcher);
    root.addView(icon, new LinearLayout.LayoutParams(dp(112), dp(112)));
    TextView name = label("JUMAVOY", 34, Color.WHITE, true); name.setPadding(0, dp(18), 0, dp(4)); root.addView(name);
    status = label(wake ? "uyg'otish qo'ng'irog'i…" : "qo'ng'iroq qilyapti…", 17, Color.rgb(150, 160, 185), false); root.addView(status);
    TextView what = label(text == null ? "" : text, 20, Color.rgb(225, 230, 245), false); what.setPadding(dp(8), dp(28), dp(8), 0); root.addView(what);
    View gap = new View(this); root.addView(gap, new LinearLayout.LayoutParams(1, 0, 1f));
    buttons = new LinearLayout(this); buttons.setOrientation(LinearLayout.HORIZONTAL); buttons.setGravity(Gravity.CENTER);
    LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(dp(84), dp(84)); bp.setMargins(dp(36), 0, dp(36), 0);
    buttons.addView(round("✕", Color.rgb(235, 64, 52), v -> decline()), bp);
    buttons.addView(round("✆", Color.rgb(52, 199, 89), v -> answer()), bp);
    root.addView(buttons);
    names = new LinearLayout(this); names.setGravity(Gravity.CENTER);
    LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(dp(156), LinearLayout.LayoutParams.WRAP_CONTENT);
    names.addView(label("Rad etish", 14, Color.rgb(150, 160, 185), false), np); names.addView(label("Javob berish", 14, Color.rgb(150, 160, 185), false), np);
    names.setPadding(0, dp(8), 0, 0); root.addView(names);
    after = new LinearLayout(this); after.setOrientation(LinearLayout.VERTICAL); after.setGravity(Gravity.CENTER); after.setVisibility(View.GONE);
    LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT); ap.setMargins(0, dp(8), 0, dp(8));
    after.addView(pill(wake ? "✅ Turdim" : "✅ Tushundim", Color.rgb(52, 199, 89), v -> finish()), ap);
    after.addView(pill("🔁 Yana eshitish", Color.rgb(44, 50, 70), v -> play()), ap);
    after.addView(pill("💬 JUMAVOY ni ochish", Color.rgb(44, 50, 70), v -> { Calls.open(this, new Intent(this, MainActivity.class)); finish(); }), ap);
    root.addView(after);
    setContentView(root);
  }

  // ── the voice: made on the server while it rings ──
  void fetchVoice() {
    new Thread(() -> {
      try {
        JSONObject r = Calls.post(this, new JSONObject().put("tts", say), 25000);
        String a = r.optString("_audio", "");
        if (a.isEmpty()) { voiceFailed = true; return; }
        File f = new File(getCacheDir(), "call_" + id + ".wav");
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(a, Base64.NO_WRAP)); }
        wav = f;
      } catch (Exception e) { voiceFailed = true; }
    }, "jumavoy-call-voice").start();
  }

  void answer() {
    if (answered) return;
    answered = true;
    CallReceiver.stop(this, id);                 // the ringing stops
    Calls.done(this, id, at, true);              // no more rings, the bot marks it done
    buttons.setVisibility(View.GONE); names.setVisibility(View.GONE);
    status.setText("gapiryapti…");
    play();
  }

  void play() {
    stopVoice();
    final long t0 = System.currentTimeMillis();
    Runnable wait = new Runnable() { @Override public void run() {
      if (isFinishing()) return;
      if (wav != null) { playWav(wav); return; }
      if (voiceFailed || System.currentTimeMillis() - t0 > 6000) { speakLocal(); return; }
      ui.postDelayed(this, 150);
    } };
    ui.post(wait);
  }

  void playWav(File f) {
    try {
      player = new MediaPlayer();
      player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
      player.setDataSource(f.getAbsolutePath());
      player.setOnCompletionListener(m -> spoken());
      player.setOnErrorListener((m, w, e) -> { speakLocal(); return true; });
      player.prepare(); player.start();
    } catch (Exception e) { speakLocal(); }
  }

  // the phone's own voice (no internet): Russian or Uzbek, whatever the phone has
  void speakLocal() {
    if (tts != null) { tts.stop(); }
    tts = new TextToSpeech(this, st -> {
      if (st != TextToSpeech.SUCCESS || tts == null) { spoken(); return; }
      Locale uz = new Locale("uz", "UZ");
      tts.setLanguage(tts.isLanguageAvailable(uz) >= TextToSpeech.LANG_AVAILABLE ? uz : new Locale("ru", "RU"));
      tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
      tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
        @Override public void onStart(String u) { }
        @Override public void onDone(String u) { ui.post(() -> spoken()); }
        @Override public void onError(String u) { ui.post(() -> spoken()); }
      });
      tts.speak(say, TextToSpeech.QUEUE_FLUSH, null, "call");
    });
  }

  void spoken() {
    if (isFinishing()) return;
    status.setText(wake ? "Xayrli tong!" : "Tayyor");
    after.setVisibility(View.VISIBLE);
  }

  void decline() {
    CallReceiver.stop(this, id);
    // an alarm keeps its next ring in 5 minutes (snooze); a declined reminder is not rung again (it stays in Telegram)
    if (!wake) Calls.done(this, id, at, false);
    finish();
  }

  void stopVoice() {
    if (player != null) { try { player.stop(); } catch (Exception ignored) { } player.release(); player = null; }
    if (tts != null) { tts.stop(); }
  }

  @Override protected void onDestroy() {
    stopVoice();
    if (tts != null) { tts.shutdown(); tts = null; }
    if (!answered) CallReceiver.stop(this, id);
    ui.removeCallbacksAndMessages(null);
    if (wav != null) { try { //noinspection ResultOfMethodCallIgnored
      wav.delete(); } catch (Exception ignored) { } }
    super.onDestroy();
  }

  /** «❌ Rad etish» on the notification itself */
  public static class Decline extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      int id = i.getIntExtra("id", 0);
      CallReceiver.stop(c, id);
      if (!i.getBooleanExtra("wake", false)) Calls.done(c, id, i.getLongExtra("at", 0), false);
    }
  }
}
