// deno-lint-ignore-file no-explicit-any
// The voice of JUMAVOY — ONE copy for the owner's bot (ai-bot) and the agents' bot (team-bot), so both always sound the same.
//  • ttsBody — what goes to Gemini TTS: ONLY the text. An instruction in front of it («Прочитай спокойно, дружелюбно…»)
//    was read aloud before the answer (the agents heard it on every voice reply until 08.12.2026).
//  • cleanSpeech — Gemini's speech often ends with a short burst of static / a click after the last word («like a radio»,
//    08.12). The tail after the last spoken sound is cut, the end fades out softly, a quiet pause follows; the level gets
//    a little headroom so the Opus encoder does not clip loud syllables.
//  • pcmToOpus — 16-bit mono PCM → OGG/Opus for Telegram's sendVoice; pcmToWav — the fallback.

export const ttsBody = (text: string, voiceName: string) => ({
  contents: [{ parts: [{ text: String(text || '') }] }],
  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
});

// The voice is Charon — the very first one (18.11). 20.12 it sounded «like a robot» and Achird, then Algieba (24.12) were tried;
// the owner chose Charon back. What made it a robot was the flat delivery, so it must always go WITH the style below.
export const voiceOf = (v?: string) => v?.trim() || 'Charon';
// the way of speaking, for the 3.x TTS models: it goes as speech_metadata (Interactions API), so it is NOT read aloud
// (an instruction written in front of the text was read aloud until 08.12). Google's advice: one short positive phrase
export const TTS_STYLE = 'warm, confident and lively, natural conversational pace';
// 3.8 Flash TTS and Flash-Lite TTS take the style; the 2.5 preview does not, so it is only the last resort
export const TTS_CHAIN = 'gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts,gemini-2.5-flash-preview-tts';
export const ttsInteractionBody = (text: string, voice: string, model: string, style = TTS_STYLE) => ({
  model,
  input: [{ type: 'user_input', content: [{ type: 'text', text: String(text || ''), annotations: [{ type: 'speech_metadata', style }] }] }],
  response_format: { type: 'audio' },
  generation_config: { speech_config: [{ voice }] },
});
// the audio of an Interactions answer: the last { type: 'audio', data } anywhere in it (WAV with a RIFF header, or raw PCM)
export function interactionAudio(d: any): { pcm: Uint8Array; rate: number } | null {
  let found: any = null;
  const walk = (x: any, depth = 0) => {
    if (!x || typeof x !== 'object' || depth > 8) return;
    if (Array.isArray(x)) { for (const y of x) walk(y, depth + 1); return; }
    if (typeof x.data === 'string' && x.data.length > 100 && (x.type === 'audio' || /audio/.test(String(x.mime_type || x.mimeType || '')))) found = x;
    if (x.inlineData?.data && /audio/.test(String(x.inlineData.mimeType || ''))) found = { data: x.inlineData.data, mime_type: x.inlineData.mimeType };
    for (const k of Object.keys(x)) if (k !== 'data') walk(x[k], depth + 1);
  };
  walk(d);
  if (!found) return null;
  const buf = unb64(found.data), mime = String(found.mime_type || found.mimeType || '');
  return fromWav(buf) || { pcm: buf, rate: parseInt((mime.match(/rate=(\d+)/) || [])[1] || '24000', 10) };
}
// WAV → PCM (16-bit mono): the «data» chunk and the rate of the «fmt » chunk; null if it is not a RIFF/WAVE file
export function fromWav(b: Uint8Array): { pcm: Uint8Array; rate: number } | null {
  if (b.length < 44 || String.fromCharCode(...b.subarray(0, 4)) !== 'RIFF' || String.fromCharCode(...b.subarray(8, 12)) !== 'WAVE') return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 12, rate = 24000;
  while (p + 8 <= b.length) {
    const id = String.fromCharCode(...b.subarray(p, p + 4)), size = dv.getUint32(p + 4, true);
    if (id === 'fmt ') rate = dv.getUint32(p + 12, true);
    if (id === 'data') return { pcm: b.subarray(p + 8, Math.min(b.length, p + 8 + size)), rate };
    p += 8 + size + (size & 1);
  }
  return null;
}

// a written answer → something a person would SAY: no «#34», «$2 950» → «2 950 dollar», arrows and list marks become pauses.
// Lines of a list end with a full stop, so the voice makes a natural pause instead of reading one long run-on line.
export function speakable(t: string) {
  return String(t || '')
    .replace(/#\d+:?\s*/g, '')
    .replace(/(?:^|(?<=\s))[+−-]?\$\s?(\d[\d\s.,]*\d|\d)/g, (_m, v) => v.trim() + ' dollar')
    .replace(/\s*(→|⇒|->|➡️?)\s*/g, ', ').replace(/\s*[|/]\s*(?=\D)/g, ', ')
    .replace(/\(\s*\)/g, '')
    .split('\n').map(x => x.trim()).filter(Boolean)
    .map(x => /[.!?:;,…»"]$/.test(x) ? x : x + '.')
    .join('\n');
}

// what to say aloud: no «heard» line, no limit line, emojis, links, bullets, markdown; a long answer is cut on a line break
export function spokenText(t: string, max = 1100, more = '') {
  let s = String(t || '').replace(/^🎤\s*«[^»]*»\s*/, '').replace(/\n\n[🔋🪫] (Лимит|Limit):[\s\S]*$/u, '')
    // service lines under a reminder / a record are for the eyes: read aloud they only make the voice longer and later
    .replace(/^[ \t]*(📋 (Doskaga kartochka|Карточка на доске)|📞 (Shu vaqtda JUMAVOY|В это время JUMAVOY)).*$/gmu, '')
    .replace(/https?:\/\/\S+/g, '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/^[ \t]*[•\-–—*]+[ \t]*/gm, '').replace(/[ \t]·[ \t]/g, ', ').replace(/[*_`#]/g, '')
    .split('\n').map(x => x.trim()).filter(Boolean).join('\n');
  if (s.length > max) { const nl = s.lastIndexOf('\n', max); s = s.slice(0, nl > max * 0.5 ? nl : max).trim() + (more ? '\n' + more : ''); }
  return s;
}

const FRAME_MS = 20;
// frame features of 16-bit mono PCM: loudness (RMS) and how noisy it is (zero-crossing rate: hiss / static ≈ 0.4–0.5,
// voiced speech ≈ 0.02–0.2, «s / sh» ≈ 0.3–0.5)
export function frames(pcm: Uint8Array, rate: number) {
  const dv = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength), samples = Math.floor(pcm.length / 2);
  const len = Math.max(1, Math.round(rate * FRAME_MS / 1000)), out: { rms: number; zcr: number }[] = [];
  for (let f = 0; f * len < samples; f++) {
    let sq = 0, zc = 0, prev = 0; const a = f * len, b = Math.min(samples, a + len);
    for (let i = a; i < b; i++) { const v = dv.getInt16(2 * i, true); sq += v * v; if (i > a && (v >= 0) !== (prev >= 0)) zc++; prev = v; }
    out.push({ rms: Math.sqrt(sq / Math.max(1, b - a)), zcr: zc / Math.max(1, b - a - 1) });
  }
  return { list: out, len };
}

// voiced speech repeats itself (the pitch, 70–400 Hz); static does not: the best normalized autocorrelation in that range
export function periodicity(pcm: Uint8Array, rate: number, from: number, len: number) {
  const dv = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength), samples = Math.floor(pcm.length / 2);
  const x: number[] = []; for (let i = from; i < Math.min(samples, from + len); i++) x.push(dv.getInt16(2 * i, true));
  if (x.length < 64) return 0;
  let e0 = 0; for (const v of x) e0 += v * v; if (e0 < 1) return 0;
  let best = 0; const lo = Math.floor(rate / 400), hi = Math.min(x.length - 16, Math.floor(rate / 70));
  for (let lag = lo; lag <= hi; lag += 1) {
    let s = 0, e1 = 0, e2 = 0; for (let i = 0; i + lag < x.length; i++) { s += x[i] * x[i + lag]; e1 += x[i] * x[i]; e2 += x[i + lag] * x[i + lag]; }
    const r = s / Math.sqrt(e1 * e2 + 1); if (r > best) best = r;
  }
  return best;
}
// the last secs of speech as frames (for the logs / checking): [ms from the end, rms, zcr, periodicity]
export function tailReport(pcm: Uint8Array, rate: number, secs = 1.5) {
  const { list, len } = frames(pcm, rate), k0 = Math.max(0, list.length - Math.round(secs * 1000 / FRAME_MS));
  return list.slice(k0).map((f, j) => [(list.length - k0 - j) * FRAME_MS, Math.round(f.rms), +f.zcr.toFixed(2), +periodicity(pcm, rate, (k0 + j) * len, len * 2).toFixed(2)]);
}
// where the speech really ends (in samples). Measured on real Gemini 3.8 TTS (08.12): after the last word comes ~300 ms of
// quiet and then a LOUD burst of ~180 ms — the loudest part of the whole recording, low-pitched (zcr 0.1–0.3, so it looked
// like a vowel to a zcr test) but with no pitch in it (periodicity 0.2–0.4, a vowel has 0.6–0.99). That is the «radio».
// Rule: the last sound island after a pause of 100+ ms that is short (≤ 800 ms) and either has no pitch or is much louder
// than the speech is cut — up to 3 such islands; a real last word after a pause has a pitch and stays.
export function speechEnd(pcm: Uint8Array, rate: number) {
  const { list, len } = frames(pcm, rate), samples = Math.floor(pcm.length / 2);
  if (list.length < 8) return samples;
  const sorted = list.map(x => x.rms).sort((x, y) => x - y), level = sorted[Math.floor(sorted.length * 0.9)];
  if (level < 200) return samples; // (almost) silent — nothing to judge
  const silent = Math.max(60, level * 0.03), quiet = (k: number) => list[k].rms < silent;
  let last = list.length - 1;
  for (let round = 0; round < 3; round++) {
    while (last >= 0 && quiet(last)) last--;
    if (last < 0) return samples;
    let s = last; // the island: back to a pause (a single quiet frame inside it does not end it)
    while (s > 0 && (!quiet(s - 1) || (s > 1 && !quiet(s - 2)))) s--;
    let gap = 0; for (let k = s - 1; k >= 0 && quiet(k); k--) gap++;
    const n = last - s + 1;
    if (gap * FRAME_MS < 60 || n * FRAME_MS > 800 || s === 0) break;
    const per = list.slice(s, last + 1).map((_, j) => periodicity(pcm, rate, (s + j) * len, len * 2)).sort((x, y) => x - y)[Math.floor(n / 2)];
    const loud = Math.max(...list.slice(s, last + 1).map(x => x.rms));
    const hiss = list.slice(s, last + 1).reduce((a, x) => a + x.zcr, 0) / n;
    // 20.12 (the «chik» was still heard): a short island after a SHORT pause (60–100 ms) is cut only if it has no pitch;
    // after a longer pause — no pitch, much louder than the speech, or hissing (a «ch / k» click: zcr ≥ 0.35, ≤ 160 ms)
    if (gap * FRAME_MS < 100 ? per < 0.45 : (per < 0.55 || loud > level * 1.6 || (hiss >= 0.35 && n * FRAME_MS <= 160))) { last = s - 1; continue; }
    break;
  }
  return Math.min(samples, (last + 1) * len);
}

// the whole clean-up: headroom, the tail cut after the speech, a soft start and end, a quiet pause after the last word
export function cleanSpeech(pcm: Uint8Array, rate: number, o: { fadeInMs?: number; fadeOutMs?: number; tailMs?: number; trim?: boolean } = {}) {
  const fadeInMs = o.fadeInMs ?? 10, fadeOutMs = o.fadeOutMs ?? 120, tailMs = o.tailMs ?? 350;
  const all = Math.floor(pcm.length / 2);
  const keep = o.trim === false ? all : Math.max(Math.min(all, Math.round(rate * 0.3)), speechEnd(pcm, rate));
  const tail = Math.round(rate * tailMs / 1000);
  const out = new Uint8Array((keep + tail) * 2);
  out.set(pcm.subarray(0, keep * 2));
  const dv = new DataView(out.buffer);
  let mx = 0;
  for (let i = 0; i < keep; i++) { const v = Math.abs(dv.getInt16(2 * i, true)); if (v > mx) mx = v; }
  const gain = mx > 29000 ? 29000 / mx : 1; // ≈ −1 dB of headroom: Opus overshoots on full-scale peaks and crackles
  const fi = Math.min(keep, Math.round(rate * fadeInMs / 1000)), fo = Math.min(keep, Math.round(rate * fadeOutMs / 1000));
  for (let i = 0; i < keep; i++) {
    let g = gain;
    if (i < fi) g *= 0.5 - 0.5 * Math.cos(Math.PI * i / fi);
    const k = keep - 1 - i;
    if (k < fo) g *= 0.5 - 0.5 * Math.cos(Math.PI * k / fo); // raised cosine: no edge, no click
    if (g !== 1) dv.setInt16(2 * i, Math.round(dv.getInt16(2 * i, true) * g), true);
  }
  return out; // the rest (the pause) is already zeros
}

export function pcmToWav(pcm: Uint8Array, rate: number) {
  const h = new DataView(new ArrayBuffer(44)), w = (o: number, s: string) => { for (let i = 0; i < 4; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer)); out.set(pcm, 44); return out;
}

// ── a REAL Telegram voice message: OGG with Opus inside. libopus in WebAssembly (npm @evan/wasm), loaded only when needed.
// A CPU guard stops the encoder after budgetMs and the caller sends WAV instead (Supabase stops a function after ~2 s of CPU).
let OPUS_LIB: Promise<any> | null = null;
const opusLib = () => OPUS_LIB ??= import('npm:@evan/wasm@0.0.95/target/opus/deno.js').catch(e => { OPUS_LIB = null; throw e; });
const OGG_TABLE = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
export function oggCrc(b: Uint8Array) { let c = 0; for (let i = 0; i < b.length; i++) c = ((c << 8) ^ OGG_TABLE[((c >>> 24) ^ b[i]) & 0xff]) >>> 0; return c; }
const cat = (list: Uint8Array[]) => { const out = new Uint8Array(list.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of list) { out.set(x, p); p += x.length; } return out; };
function oggPage(packets: Uint8Array[], granule: number, seq: number, flags: number, serial: number) {
  const lacing: number[] = [];
  for (const p of packets) { let l = p.length; while (l >= 255) { lacing.push(255); l -= 255; } lacing.push(l); }
  const h = new Uint8Array(27 + lacing.length), dv = new DataView(h.buffer);
  h.set([0x4f, 0x67, 0x67, 0x53]); h[4] = 0; h[5] = flags;
  dv.setUint32(6, granule % 0x100000000, true); dv.setUint32(10, Math.floor(granule / 0x100000000), true);
  dv.setUint32(14, serial, true); dv.setUint32(18, seq, true); h[26] = lacing.length; h.set(lacing, 27);
  const page = cat([h, ...packets]); new DataView(page.buffer).setUint32(22, oggCrc(page), true);
  return page;
}
export async function pcmToOpus(pcm: Uint8Array, rate: number, budgetMs = 900, vendorName = 'JUMAVOY') {
  if (![8000, 12000, 16000, 24000, 48000].includes(rate)) throw new Error('Opus: rate ' + rate);
  const O = await opusLib(), t0 = performance.now();
  // the settings the voice sounded natural with (until 08.12): «voip», 24 kbps, complexity 2. The 08.12 try «audio» /
  // 32 kbps / complexity 4 made the voice sound robotic (owner, 09.12) — back to these
  const enc = new O.Encoder({ channels: 1, sample_rate: rate, application: 'voip' });
  enc.bitrate = 24000; enc.complexity = 2; enc.signal = 'voice';
  const frame = rate / 50 * 2, k48 = 48000 / rate, samples = Math.floor(pcm.length / 2);
  const la = Number(enc.lookahead);
  const pre = Math.round((Number.isFinite(la) && la > 0 ? la : rate / 160) * k48), serial = 0x4a554d56; // «JUMV»
  const packets: Uint8Array[] = [];
  for (let o = 0; o < samples * 2; o += frame) {
    let f = pcm.subarray(o, o + frame);
    if (f.length < frame) { const pad = new Uint8Array(frame); pad.set(f); f = pad; }
    packets.push(new Uint8Array(enc.encode(f)));
    if (packets.length % 25 === 0 && performance.now() - t0 > budgetMs) throw new Error(`Opus: over ${budgetMs} ms — sending WAV`);
  }
  const head = new Uint8Array(19), hv = new DataView(head.buffer);
  head.set(new TextEncoder().encode('OpusHead')); head[8] = 1; head[9] = 1; hv.setUint16(10, pre, true); hv.setUint32(12, rate, true); hv.setInt16(16, 0, true); head[18] = 0;
  const vendor = new TextEncoder().encode(vendorName), tags = new Uint8Array(8 + 4 + vendor.length + 4), tv = new DataView(tags.buffer);
  tags.set(new TextEncoder().encode('OpusTags')); tv.setUint32(8, vendor.length, true); tags.set(vendor, 12); tv.setUint32(12 + vendor.length, 0, true);
  const pages = [oggPage([head], 0, 0, 2, serial), oggPage([tags], 0, 1, 0, serial)], end = pre + samples * k48;
  for (let i = 0, seq = 2; i < packets.length; seq++) {
    const group: Uint8Array[] = []; let lace = 0;
    while (i < packets.length && group.length < 50 && lace + Math.floor(packets[i].length / 255) + 1 <= 255) { lace += Math.floor(packets[i].length / 255) + 1; group.push(packets[i++]); }
    pages.push(oggPage(group, i >= packets.length ? end : pre + i * 960, seq, i >= packets.length ? 4 : 0, serial));
  }
  return { ogg: cat(pages), seconds: samples / rate, packets: packets.length, ms: Math.round(performance.now() - t0) };
}

export const unb64 = (s: string): Uint8Array => {
  const F = (Uint8Array as any).fromBase64; if (typeof F === 'function') { try { return F(s); } catch { /* below */ } }
  const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
};
// Gemini TTS answer → { pcm (cleaned), rate }
export function ttsRaw(d: any) {
  const part = d?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data);
  if (!part) return null;
  const rate = parseInt((String(part.inlineData.mimeType).match(/rate=(\d+)/) || [])[1] || '24000', 10);
  return { pcm: unb64(part.inlineData.data), rate };
}
export function ttsAudio(d: any) {
  const r = ttsRaw(d);
  return r ? { pcm: cleanSpeech(r.pcm, r.rate), rate: r.rate } : null;
}
