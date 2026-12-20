// Pembuat pesan Telegram (murni, tanpa I/O). Format HTML Telegram: semua teks
// dinamis lewat esc(). Grafik mini memakai blok Unicode supaya tampil di semua klien.
import { ALARM_LABELS as BASE_LABELS, computeAlarms, DEFAULT_CONFIG } from "./logic.js";

export const LABELS = { ...BASE_LABELS, offline: "Perangkat offline" };

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const isNum = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
// Angka berformat Indonesia (koma desimal); null -> "n/a".
export const num = (v, d = 1) =>
  isNum(v) ? Number(v).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a";

const TZ = "Asia/Jakarta";
export const clock = (ms) => new Date(ms).toLocaleTimeString("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":");
export const dayTime = (ms) =>
  new Date(ms).toLocaleString("id-ID", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":");

export function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} jam ${m % 60} menit lalu` : `${Math.floor(h / 24)} hari lalu`;
}

export function duration(ms) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} jam ${m % 60} mnt` : `${Math.floor(h / 24)} hari ${h % 24} jam`;
}

// Grafik mini. null = "·" (tidak ada data). Rentang datar digambar di tengah.
const BLOCKS = "▁▂▃▄▅▆▇█";
export function sparkline(values, lo, hi) {
  const v = values.filter(isNum).map(Number);
  if (!v.length) return "";
  const a = lo ?? Math.min(...v), b = hi ?? Math.max(...v);
  return values
    .map((x) => {
      if (!isNum(x)) return "·";
      if (b === a) return BLOCKS[3];
      const t = Math.min(1, Math.max(0, (Number(x) - a) / (b - a)));
      return BLOCKS[Math.round(t * (BLOCKS.length - 1))];
    })
    .join("");
}

// Rata-rata per kotak waktu (n kotak dari fromMs sampai toMs).
export function bucketize(rows, key, fromMs, toMs, n = 24) {
  const sum = Array(n).fill(0), cnt = Array(n).fill(0), w = (toMs - fromMs) / n;
  for (const r of rows ?? []) {
    const t = typeof r.ts === "number" ? r.ts : Date.parse(r.ts);
    const x = r[key];
    if (!isNum(x) || !(t >= fromMs && t <= toMs)) continue;
    const i = Math.min(n - 1, Math.floor((t - fromMs) / w));
    sum[i] += Number(x);
    cnt[i]++;
  }
  return sum.map((s, i) => (cnt[i] ? s / cnt[i] : null));
}

export const levelBar = (pct, width = 12) => {
  const on = isNum(pct) ? Math.round((Math.min(100, Math.max(0, pct)) / 100) * width) : 0;
  return "▰".repeat(on) + "▱".repeat(width - on);
};

export function stats(values) {
  const v = values.filter(isNum).map(Number);
  if (!v.length) return null;
  return { min: Math.min(...v), max: Math.max(...v), avg: v.reduce((a, b) => a + b, 0) / v.length };
}

// Arah perubahan: bandingkan rata-rata sepertiga awal dan akhir, relatif terhadap rentang.
export function trend(values) {
  const v = values.filter(isNum).map(Number);
  if (v.length < 4) return "→";
  const k = Math.max(1, Math.floor(v.length / 3));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const d = avg(v.slice(-k)) - avg(v.slice(0, k));
  const span = Math.max(...v) - Math.min(...v);
  if (span === 0 || Math.abs(d) < span * 0.15) return "→";
  return d > 0 ? "↗" : "↘";
}

const levelText = (w, cfg) =>
  !isNum(w) ? "tidak ada data" : w <= cfg.low_water_cm ? "air rendah" : w >= cfg.high_water_cm ? "hampir meluap" : "level normal";

// ---- Pesan --------------------------------------------------------------

// reading = baris readings (snake_case). series = { water, ph, turb } berisi 24 rata-rata per jam.
export function statusMessage({ reading, online, cfg = DEFAULT_CONFIG, series = {}, now = Date.now(), spanMs = 24 * 3600_000 }) {
  if (!reading) return "💧 <b>EcoSense Station</b>\nBelum ada data dari perangkat.";
  const ts = Date.parse(reading.ts);
  const w = reading.water_height_cm;
  const pct = isNum(w) ? Math.min(100, (w / cfg.reservoir_height_cm) * 100) : null;
  const active = Object.entries(computeAlarms({ waterHeightCm: isNum(w) ? Number(w) : null, ph: isNum(reading.ph) ? Number(reading.ph) : null, turbidityNtu: isNum(reading.turbidity_ntu) ? Number(reading.turbidity_ntu) : null }, cfg)).filter(([, on]) => on).map(([k]) => k);
  const phBad = active.includes("ph"), tbBad = active.includes("turb");
  const head = active.length ? "🔴" : "🟢";
  const spark = (a) => (a && a.some(isNum) ? `\n<code>${sparkline(a)}</code>  <i>${duration(spanMs)} terakhir</i>` : "");
  const lines = [
    `💧 <b>EcoSense Station</b> · ${esc(reading.device_id)}`,
    `${online ? "🟢 Online" : "🔴 Offline"} · data ${ago(now - ts)} (${clock(ts)} WIB)`,
    "",
    "<b>Isi waduk</b>",
    `<code>${levelBar(pct)}</code> <b>${num(pct, 0)}%</b>`,
    `${num(w)} dari ${num(cfg.reservoir_height_cm, 0)} cm · ${levelText(w, cfg)}${spark(series.water)}`,
    "",
    "<b>Kualitas air</b>",
    `${phBad ? "⚠️" : isNum(reading.ph) ? "✅" : "▫️"} pH <b>${num(reading.ph, 2)}</b> · aman ${num(cfg.ph_min)}–${num(cfg.ph_max)} ${trend(series.ph ?? [])}${spark(series.ph)}`,
    `${tbBad ? "⚠️" : isNum(reading.turbidity_ntu) ? "✅" : "▫️"} Kekeruhan <b>${num(reading.turbidity_ntu, 0)} NTU</b> · maks ${num(cfg.turbidity_max_ntu, 0)} ${trend(series.turb ?? [])}${spark(series.turb)}`,
    "",
    "<b>Lingkungan</b>",
    `🚰 Debit ${num(reading.flow_lpm)} L/menit · volume ${num(reading.volume_l)} L`,
    `🌡 ${num(reading.temp_c)} °C · 💦 ${num(reading.rh, 0)} %`,
  ];
  lines.push("", active.length ? `${head} <b>Alarm aktif:</b> ${active.map((k) => esc(LABELS[k])).join(", ")}` : `${head} Tidak ada alarm aktif`);
  return lines.join("\n");
}

// rows = hasil get_history 24 jam. Setiap metrik: grafik per jam, min/rata-rata/maks, arah.
export function graphMessage({ rows, cfg = DEFAULT_CONFIG, now = Date.now(), from = now - 24 * 3600_000 }) {
  if (!rows || rows.length === 0) return "📈 Belum ada data dalam 24 jam terakhir.";
  const metrics = [
    ["Tinggi air", "water_height_cm", " cm", 1, "💧", { lo: 0, hi: cfg.reservoir_height_cm }],
    ["pH", "ph", "", 2, "🧪", { lo: 0, hi: 14 }],
    ["Kekeruhan", "turbidity_ntu", " NTU", 0, "🌫", {}],
    ["Suhu", "temp_c", " °C", 1, "🌡", {}],
    ["Debit", "flow_lpm", " L/mnt", 1, "🚰", {}],
  ];
  const out = [`📈 <b>Ringkasan ${duration(now - from)} terakhir</b>`, `<i>${dayTime(from)} → ${dayTime(now)} WIB</i>`];
  for (const [label, key, unit, d, icon, scale] of metrics) {
    const b = bucketize(rows, key, from, now, 24);
    const s = stats(b);
    if (!s) { out.push("", `${icon} <b>${label}</b>: belum ada data valid`); continue; }
    out.push("", `${icon} <b>${label}</b> ${trend(b)}`, `<code>${sparkline(b, scale.lo, scale.hi)}</code>`, `min ${num(s.min, d)} · rata-rata ${num(s.avg, d)} · maks ${num(s.max, d)}${unit}`);
  }
  out.push("", `<i>${rows.some((r) => r.any_alarm) ? "⚠️ Ada alarm aktif pada periode ini." : "Tidak ada alarm pada periode ini."}</i>`);
  return out.join("\n");
}

// days = [{ label, liters }] dari yang terlama ke hari ini.
export function usageMessage(days) {
  if (!days || !days.length) return "💧 Belum ada data pemakaian.";
  const max = Math.max(...days.map((d) => d.liters), 0);
  const total = days.reduce((a, d) => a + d.liters, 0);
  const rows = days.map((d) => {
    const n = max > 0 ? Math.round((d.liters / max) * 10) : 0;
    return `${esc(d.label.padEnd(8))} ${"█".repeat(n)}${"░".repeat(10 - n)} ${num(d.liters)} L`;
  });
  return [
    `💧 <b>Pemakaian air ${days.length} hari</b>`,
    "",
    `<pre>${rows.join("\n")}</pre>`,
    `Total <b>${num(total)} L</b> · rata-rata ${num(total / days.length)} L/hari`,
    "<i>Dihitung dari kenaikan volume kumulatif (reset perangkat tidak dihitung).</i>",
  ].join("\n");
}

// events = baris alarm_events terbaru lebih dulu.
export function alarmsMessage(events, now = Date.now()) {
  if (!events || !events.length) return "🚨 <b>Riwayat alarm</b>\nBelum ada alarm tercatat.";
  const active = events.filter((e) => !e.ended_at);
  const lines = ["🚨 <b>Riwayat alarm</b>", ""];
  lines.push(active.length ? `Sedang aktif: <b>${active.map((e) => esc(LABELS[e.kind] ?? e.kind)).join(", ")}</b>` : "✅ Tidak ada alarm aktif");
  lines.push("");
  for (const e of events.slice(0, 8)) {
    const s = Date.parse(e.started_at), t = e.ended_at ? Date.parse(e.ended_at) : null;
    lines.push(`${t ? "✅" : "🔴"} ${esc(LABELS[e.kind] ?? e.kind)}\n     ${dayTime(s)} · ${t ? `selesai, ${duration(t - s)}` : `berlangsung ${duration(now - s)}`}`);
  }
  return lines.join("\n");
}

export function thresholdMessage(cfg = DEFAULT_CONFIG) {
  return [
    "⚙️ <b>Ambang batas</b>",
    "",
    `💧 Tinggi waduk: ${num(cfg.reservoir_height_cm, 0)} cm`,
    `⬇️ Air rendah: ≤ ${num(cfg.low_water_cm, 0)} cm`,
    `⬆️ Hampir meluap: ≥ ${num(cfg.high_water_cm, 0)} cm`,
    `🧪 pH aman: ${num(cfg.ph_min)}–${num(cfg.ph_max)}`,
    `🌫 Kekeruhan maks: ${num(cfg.turbidity_max_ntu, 0)} NTU`,
    `📡 Dianggap offline setelah ${num(cfg.offline_minutes, 0)} menit`,
    "",
    "<i>Admin dapat mengubahnya di dashboard, menu Pengaturan.</i>",
  ].join("\n");
}

export const HELP = [
  "💧 <b>EcoSense Station</b>",
  "Notifikasi alarm dikirim otomatis. Perintah:",
  "",
  "/status · kondisi waduk sekarang",
  "/grafik · grafik 24 jam terakhir",
  "/pemakaian · pemakaian air 7 hari",
  "/alarm · riwayat alarm",
  "/ambang · batas yang dipakai",
  "/stop · lepas tautan akun",
].join("\n");

// Notifikasi alarm. reading = hasil parseReading (camelCase), opsional.
export function alarmMessage(event, deviceId, reading = null, cfg = DEFAULT_CONFIG, now = Date.now()) {
  const label = LABELS[event.kind] ?? event.kind;
  const detail = [];
  if (reading) {
    const w = reading.waterHeightCm, pct = isNum(w) ? Math.min(100, (w / cfg.reservoir_height_cm) * 100) : null;
    if (event.kind === "lowWater") detail.push(`Tinggi air <b>${num(w)} cm</b> (${num(pct, 0)}%) · batas ≤ ${num(cfg.low_water_cm, 0)} cm`);
    else if (event.kind === "highWater") detail.push(`Tinggi air <b>${num(w)} cm</b> (${num(pct, 0)}%) · batas ≥ ${num(cfg.high_water_cm, 0)} cm`);
    else if (event.kind === "ph") detail.push(`pH <b>${num(reading.ph, 2)}</b> · aman ${num(cfg.ph_min)}–${num(cfg.ph_max)}`);
    else if (event.kind === "turb") detail.push(`Kekeruhan <b>${num(reading.turbidityNtu, 0)} NTU</b> · maks ${num(cfg.turbidity_max_ntu, 0)}`);
    if (event.kind !== "lowWater" && event.kind !== "highWater") detail.push(`Tinggi air ${num(w)} cm (${num(pct, 0)}%)`);
  }
  return [
    event.active ? `🔴 <b>PERINGATAN · ${esc(label)}</b>` : `✅ <b>Pulih · ${esc(label)}</b>`,
    ...detail,
    `<i>${esc(deviceId)} · ${clock(now)} WIB</i>`,
  ].join("\n");
}

export const offlineMessage = (deviceId, lastSeenMs, offlineMinutes, now = Date.now()) =>
  [
    "🔴 <b>PERINGATAN · Perangkat offline</b>",
    lastSeenMs ? `Data terakhir ${ago(now - lastSeenMs)} (${clock(lastSeenMs)} WIB), batas ${num(offlineMinutes, 0)} menit.` : "Belum pernah mengirim data.",
    "Periksa daya, WiFi, dan koneksi perangkat.",
    `<i>${esc(deviceId)}</i>`,
  ].join("\n");

export const backOnlineMessage = (deviceId, downMs = null, now = Date.now()) =>
  [`✅ <b>Pulih · Perangkat online kembali</b>`, downMs ? `Tidak mengirim data selama ${duration(downMs)}.` : "", `<i>${esc(deviceId)} · ${clock(now)} WIB</i>`].filter(Boolean).join("\n");

// Keyboard tetap di bawah kolom ketik (menggantikan keyboard bot lama) dan tombol di bawah pesan.
export const REPLY_KEYBOARD = {
  keyboard: [[{ text: "📊 Status" }, { text: "📈 Grafik 24 Jam" }], [{ text: "🚨 Alarm" }, { text: "💧 Pemakaian" }], [{ text: "⚙️ Ambang" }, { text: "❓ Bantuan" }]],
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: "Pilih menu atau ketik /status",
};
export const STATUS_BUTTONS = {
  inline_keyboard: [
    [{ text: "🔄 Perbarui", callback_data: "status" }, { text: "📈 Grafik", callback_data: "grafik" }],
    [{ text: "🚨 Alarm", callback_data: "alarm" }, { text: "💧 Pemakaian", callback_data: "pemakaian" }],
  ],
};
export const ALARM_BUTTONS = { inline_keyboard: [[{ text: "📊 Lihat status", callback_data: "status" }]] };
