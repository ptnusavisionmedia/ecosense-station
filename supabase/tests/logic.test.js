import test from "node:test";
import assert from "node:assert/strict";
import {
  parseReading, computeAlarms, diffAlarms, usageFromVolumes, isOnline,
  alarmMessage, statusMessage, historyMessage, ValidationError, DEFAULT_CONFIG, parseStartCode, normalizeCommand,
} from "../functions/_shared/logic.js";

const base = { deviceId: "ecosense-01", waterHeightCm: 100, ph: 7, turbidityNtu: 10 };

test("parseReading: menerima payload Wokwi dengan null", () => {
  const r = parseReading({ ...base, distanceCm: null, tempC: null, rh: null, flowLpm: 0, volumeL: 0 });
  assert.equal(r.tempC, null);
  assert.equal(r.flowLpm, 0);
  assert.equal(r.waterHeightCm, 100);
});

test("parseReading: menolak deviceId kosong, angka rusak, dan di luar rentang", () => {
  assert.throws(() => parseReading({}), ValidationError);
  assert.throws(() => parseReading({ deviceId: "  " }), ValidationError);
  assert.throws(() => parseReading({ ...base, ph: "abc" }), ValidationError);
  assert.throws(() => parseReading({ ...base, ph: 15 }), ValidationError);
  assert.throws(() => parseReading({ ...base, rh: -1 }), ValidationError);
  assert.throws(() => parseReading(null), ValidationError);
});

test("computeAlarms: batas tepat di ambang", () => {
  const c = DEFAULT_CONFIG;
  assert.equal(computeAlarms({ ...base, waterHeightCm: 15 }, c).lowWater, true);
  assert.equal(computeAlarms({ ...base, waterHeightCm: 15.1 }, c).lowWater, false);
  assert.equal(computeAlarms({ ...base, waterHeightCm: 360 }, c).highWater, true);
  assert.equal(computeAlarms({ ...base, ph: 6.4 }, c).ph, true);
  assert.equal(computeAlarms({ ...base, ph: 6.5 }, c).ph, false);
  assert.equal(computeAlarms({ ...base, ph: 8.6 }, c).ph, true);
  assert.equal(computeAlarms({ ...base, turbidityNtu: 50 }, c).turb, false);
  assert.equal(computeAlarms({ ...base, turbidityNtu: 50.1 }, c).turb, true);
});

test("computeAlarms: sensor tanpa nilai tidak memicu alarm", () => {
  const a = computeAlarms({ waterHeightCm: null, ph: null, turbidityNtu: null });
  assert.deepEqual(a, { lowWater: false, highWater: false, ph: false, turb: false });
});

test("diffAlarms: hanya transisi, sekali per perubahan", () => {
  const off = { lowWater: false, highWater: false, ph: false, turb: false };
  const low = { ...off, lowWater: true };
  assert.deepEqual(diffAlarms(off, low), [{ kind: "lowWater", active: true }]);
  assert.deepEqual(diffAlarms(low, low), []);
  assert.deepEqual(diffAlarms(low, off), [{ kind: "lowWater", active: false }]);
  assert.deepEqual(diffAlarms(null, off), []);
  assert.equal(diffAlarms(null, low).length, 1);
});

test("usageFromVolumes: kenaikan biasa, reset ESP32, dan data kosong", () => {
  assert.equal(usageFromVolumes([10, 12, 15]), 5);
  assert.equal(usageFromVolumes([10, 12, 1, 3]), 2 + 1 + 2);
  assert.equal(usageFromVolumes([null, 5, null, 7]), 2);
  assert.equal(usageFromVolumes([4]), 0);
  assert.equal(usageFromVolumes([]), 0);
});

test("isOnline: batas menit", () => {
  const now = 1_000_000_000;
  assert.equal(isOnline(now - 4 * 60_000, now, 5), true);
  assert.equal(isOnline(now - 6 * 60_000, now, 5), false);
  assert.equal(isOnline(null, now, 5), false);
});

test("pesan: teks Indonesia tanpa crash untuk data kosong/null", () => {
  assert.match(alarmMessage({ kind: "lowWater", active: true }, "d1"), /Air rendah aktif/);
  assert.match(alarmMessage({ kind: "ph", active: false }, "d1"), /Pulih/);
  assert.match(statusMessage(null, false), /Belum ada data/);
  const s = statusMessage({ device_id: "d1", ts: Date.now(), water_height_cm: 44.9, ph: null, turbidity_ntu: null,
    flow_lpm: 0, volume_l: 0, temp_c: 27.5, rh: 65 }, true);
  assert.match(s, /11% dari 400 cm/);
  assert.match(s, /pH: n\/a/);
  assert.match(historyMessage([]), /Belum ada data/);
  assert.match(historyMessage([{ water_height_cm: 10, ph: null }]), /pH: belum ada data valid/);
});

test("normalizeCommand: tombol bot lama, perintah slash, dan teks biasa", () => {
  assert.equal(normalizeCommand("📊 Status"), "/status");
  assert.equal(normalizeCommand("📈 Histori 24 Jam"), "/histori");
  assert.equal(normalizeCommand("❓ Bantuan"), "/bantuan");
  assert.equal(normalizeCommand("🔕 Berhenti Notifikasi"), "/stop");
  assert.equal(normalizeCommand("/status@Ecosense1_bot"), "/status@Ecosense1_bot");
  assert.equal(normalizeCommand("halo apa kabar"), null);
  assert.equal(normalizeCommand(undefined), null);
});

test("parseStartCode: kode dari tautan t.me, tanpa kode, dan input aneh", () => {
  assert.equal(parseStartCode("/start ab12cd34ef"), "AB12CD34EF");
  assert.equal(parseStartCode("/start@EcoBot  AB12CD34EF "), "AB12CD34EF");
  assert.equal(parseStartCode("/start"), null);
  assert.equal(parseStartCode("/start abc"), null);
  assert.equal(parseStartCode("/start ab12 cd34"), null);
  assert.equal(parseStartCode("/start 'or 1=1--"), null);
  assert.equal(parseStartCode("/status ABCDEFGH"), null);
  assert.equal(parseStartCode(undefined), null);
});
