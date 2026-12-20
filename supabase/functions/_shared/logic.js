// Logika murni (tanpa I/O) untuk ingest, alarm, dan format pesan Telegram.
// Ditulis sebagai JS biasa supaya bisa dites dengan `node --test` dan
// dipakai ulang oleh Edge Function (Deno) lewat import relatif.

export const ALARM_KINDS = ["lowWater", "highWater", "ph", "turb"];

export const ALARM_LABELS = {
  lowWater: "Air rendah",
  highWater: "Air hampir meluap",
  ph: "pH di luar ambang",
  turb: "Kekeruhan di atas ambang",
};

export const DEFAULT_CONFIG = {
  reservoir_height_cm: 400,
  low_water_cm: 15,
  high_water_cm: 360,
  ph_min: 6.5,
  ph_max: 8.5,
  turbidity_max_ntu: 50,
  offline_minutes: 5,
};

// Rentang fisik yang masuk akal. Di luar rentang = data rusak, ditolak
// (bukan disimpan sebagai angka palsu).
const LIMITS = {
  distanceCm: [0, 1000],
  waterHeightCm: [0, 1000],
  ph: [0, 14],
  turbidityNtu: [0, 5000],
  flowLpm: [0, 1000],
  volumeL: [0, 1e9],
  tempC: [-40, 85],
  rh: [0, 100],
};

export class ValidationError extends Error {}

function num(body, key) {
  const raw = body[key];
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new ValidationError(`Field '${key}' harus angka.`);
  const [min, max] = LIMITS[key];
  if (n < min || n > max) throw new ValidationError(`Field '${key}' di luar rentang ${min}..${max}.`);
  return n;
}

export function parseReading(body) {
  if (!body || typeof body !== "object") throw new ValidationError("Body harus JSON object.");
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
  if (!deviceId || deviceId.length > 64) throw new ValidationError("Field 'deviceId' wajib diisi (maks 64 karakter).");
  return {
    deviceId,
    distanceCm: num(body, "distanceCm"),
    waterHeightCm: num(body, "waterHeightCm"),
    ph: num(body, "ph"),
    turbidityNtu: num(body, "turbidityNtu"),
    flowLpm: num(body, "flowLpm"),
    volumeL: num(body, "volumeL"),
    tempC: num(body, "tempC"),
    rh: num(body, "rh"),
  };
}

// Alarm dihitung di server dari ambang tersimpan, bukan dipercaya dari flag
// perangkat. Sensor yang tidak mengirim nilai = alarmnya false (tidak tahu).
export function computeAlarms(reading, cfg = DEFAULT_CONFIG) {
  const w = reading.waterHeightCm;
  return {
    lowWater: w !== null && w <= cfg.low_water_cm,
    highWater: w !== null && w >= cfg.high_water_cm,
    ph: reading.ph !== null && (reading.ph < cfg.ph_min || reading.ph > cfg.ph_max),
    turb: reading.turbidityNtu !== null && reading.turbidityNtu > cfg.turbidity_max_ntu,
  };
}

// Bandingkan alarm sebelumnya dengan sekarang. Kembalikan hanya perubahan,
// supaya notifikasi terkirim sekali per transisi.
export function diffAlarms(prev, curr) {
  const events = [];
  for (const kind of ALARM_KINDS) {
    const was = !!(prev && prev[kind]);
    const now = !!curr[kind];
    if (was !== now) events.push({ kind, active: now });
  }
  return events;
}

export function alarmMessage(event, deviceId) {
  const label = ALARM_LABELS[event.kind];
  return event.active
    ? `PERINGATAN: ${label} aktif pada ${deviceId}.`
    : `Pulih: ${label} sudah normal pada ${deviceId}.`;
}

export function isOnline(lastSeenMs, nowMs, offlineMinutes) {
  if (!lastSeenMs) return false;
  return nowMs - lastSeenMs <= offlineMinutes * 60_000;
}

const fmt = (v, unit = "", d = 1) =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? "n/a" : `${Number(v).toFixed(d)}${unit}`;

export function statusMessage(reading, online, cfg = DEFAULT_CONFIG) {
  if (!reading) return "Belum ada data dari perangkat.";
  const pct = reading.water_height_cm === null
    ? null
    : Math.min(100, (reading.water_height_cm / cfg.reservoir_height_cm) * 100);
  return [
    `EcoSense Station (${reading.device_id})`,
    `Perangkat: ${online ? "online" : "offline"}`,
    `Data terakhir: ${new Date(reading.ts).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    "",
    `Tinggi air: ${fmt(reading.water_height_cm, " cm")} (${fmt(pct, "%", 0)} dari ${cfg.reservoir_height_cm} cm)`,
    `pH: ${fmt(reading.ph, "", 2)}`,
    `Kekeruhan: ${fmt(reading.turbidity_ntu, " NTU")}`,
    `Debit: ${fmt(reading.flow_lpm, " L/menit")}`,
    `Volume kumulatif: ${fmt(reading.volume_l, " L")}`,
    `Suhu: ${fmt(reading.temp_c, " °C")}, kelembapan: ${fmt(reading.rh, " %", 0)}`,
  ].join("\n");
}

export function historyMessage(rows) {
  if (!rows || rows.length === 0) return "Belum ada data dalam 24 jam terakhir.";
  const stat = (key) => {
    const v = rows.map((r) => r[key]).filter((x) => x !== null && x !== undefined);
    if (!v.length) return null;
    return { min: Math.min(...v), max: Math.max(...v), avg: v.reduce((a, b) => a + b, 0) / v.length };
  };
  const line = (label, key, unit, d = 1) => {
    const s = stat(key);
    return s
      ? `${label}: min ${fmt(s.min, unit, d)}, rata-rata ${fmt(s.avg, unit, d)}, maks ${fmt(s.max, unit, d)}`
      : `${label}: belum ada data valid`;
  };
  return [
    `Ringkasan 24 jam terakhir (${rows.length} titik)`,
    "",
    line("Tinggi air", "water_height_cm", " cm"),
    line("pH", "ph", "", 2),
    line("Kekeruhan", "turbidity_ntu", " NTU"),
    line("Suhu", "temp_c", " °C"),
    line("Kelembapan", "rh", " %", 0),
  ].join("\n");
}

// Pemakaian air dari volume kumulatif. ESP32 yang restart mengembalikan
// volume ke 0; penurunan dianggap reset, bukan pemakaian negatif.
export function usageFromVolumes(volumes) {
  let total = 0;
  let prev = null;
  for (const v of volumes) {
    if (v === null || v === undefined) continue;
    if (prev !== null) total += v >= prev ? v - prev : v;
    prev = v;
  }
  return total;
}

// Teks tombol keyboard bot lama ("📊 Status", "📈 Histori 24 Jam", ...) -> perintah.
// Teks lain yang tidak diawali "/" dan bukan tombol dikembalikan null (diabaikan).
const BUTTON_COMMANDS = { "status": "/status", "histori 24 jam": "/histori", "histori": "/histori", "bantuan": "/bantuan", "berhenti notifikasi": "/stop" };
export function normalizeCommand(text) {
  const t = String(text ?? "").trim();
  if (t.startsWith("/")) return t;
  const label = t.replace(/^[^\p{L}\p{N}]+/u, "").trim().toLowerCase();
  return BUTTON_COMMANDS[label] ?? null;
}

// "/start ABC123", "/start@NamaBot abc123" -> "ABC123"; tanpa kode -> null.
export function parseStartCode(text) {
  const m = /^\/start(?:@\w+)?\s+([A-Za-z0-9]{6,16})\s*$/.exec(String(text ?? "").trim());
  return m ? m[1].toUpperCase() : null;
}
