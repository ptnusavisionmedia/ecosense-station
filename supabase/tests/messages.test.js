import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG } from "../functions/_shared/logic.js";
import {
  alarmMessage, alarmsMessage, backOnlineMessage, bucketize, esc, graphMessage, levelBar, num, offlineMessage,
  sparkline, statusMessage, thresholdMessage, trend, usageMessage,
} from "../functions/_shared/messages.js";

const cfg = DEFAULT_CONFIG;
const NOW = Date.parse("2026-12-20T10:30:00Z");
const reading = { device_id: "ecosense-01", ts: new Date(NOW - 2 * 60_000).toISOString(), water_height_cm: 44.9, ph: 4.6, turbidity_ntu: 35,
  flow_lpm: 0, volume_l: 0, temp_c: 27.5, rh: 65 };

test("format angka Indonesia dan escaping HTML", () => {
  assert.equal(num(44.9), "44,9");
  assert.equal(num(null), "n/a");
  assert.equal(num(undefined, 2), "n/a");
  assert.equal(esc("<b>&"), "&lt;b&gt;&amp;");
});

test("sparkline, batang level, dan arah", () => {
  assert.equal(sparkline([0, 5, 10]), "▁▅█");
  assert.equal(sparkline([null, 1]), "·▄");
  assert.equal(sparkline([]), "");
  assert.equal(levelBar(50, 10), "▰▰▰▰▰▱▱▱▱▱");
  assert.equal(levelBar(null, 4), "▱▱▱▱");
  assert.equal(levelBar(250, 4), "▰▰▰▰");
  assert.equal(trend([1, 1, 1, 5, 9, 9]), "↗");
  assert.equal(trend([9, 9, 5, 1, 1, 1]), "↘");
  assert.equal(trend([5, 5, 5, 5, 5]), "→");
  assert.equal(trend([1, 2]), "→");
});

test("bucketize: rata-rata per kotak, kotak kosong = null, di luar rentang diabaikan", () => {
  const from = 0, to = 4000;
  const rows = [{ ts: 100, v: 2 }, { ts: 900, v: 4 }, { ts: 3500, v: 10 }, { ts: 9999, v: 99 }, { ts: 200, v: null }];
  assert.deepEqual(bucketize(rows, "v", from, to, 4), [3, null, null, 10]);
});

test("statusMessage: nilai, ambang, alarm aktif, dan data kosong", () => {
  const s = statusMessage({ reading, online: true, cfg, series: { ph: [7, 6, 5, 4.6] }, now: NOW, spanMs: 90 * 60_000 });
  assert.match(s, /1 jam 30 mnt terakhir/);
  assert.match(s, /11%/);
  assert.match(s, /44,9 dari 400 cm/);
  assert.match(s, /⚠️ pH <b>4,60<\/b> · aman 6,5–8,5/);
  assert.match(s, /✅ Kekeruhan <b>35 NTU<\/b>/);
  assert.match(s, /Alarm aktif:<\/b> pH di luar ambang/);
  assert.match(s, /2 menit lalu/);
  assert.match(statusMessage({ reading: null, online: false, cfg }), /Belum ada data/);
  const nulls = statusMessage({ reading: { ...reading, ph: null, turbidity_ntu: null, water_height_cm: null }, online: false, cfg, now: NOW });
  assert.match(nulls, /pH <b>n\/a<\/b>/);
  assert.match(nulls, /Tidak ada alarm aktif/);
  assert.match(nulls, /Offline/);
});

test("graphMessage: ringkasan per metrik, data kosong, dan metrik tanpa nilai", () => {
  assert.match(graphMessage({ rows: [], cfg, now: NOW }), /Belum ada data/);
  const rows = Array.from({ length: 24 }, (_, i) => ({ ts: new Date(NOW - (24 - i) * 3600_000 + 60_000).toISOString(), water_height_cm: 40 + i, ph: 7, turbidity_ntu: null, temp_c: 27, flow_lpm: 0, any_alarm: i === 3 }));
  const g = graphMessage({ rows, cfg, now: NOW });
  assert.match(g, /Ringkasan 1 hari 0 mnt|Ringkasan 24 jam|Ringkasan 1 hari/);
  assert.match(g, /min 40,0 · rata-rata 51,5 · maks 63,0 cm/);
  assert.match(g, /Kekeruhan<\/b>: belum ada data valid/);
  assert.match(g, /↗/);
  assert.match(g, /Ada alarm aktif/);
});

test("usageMessage dan alarmsMessage", () => {
  const u = usageMessage([{ label: "19 Des", liters: 10 }, { label: "Hari ini", liters: 5 }]);
  assert.match(u, /Total <b>15,0 L<\/b> · rata-rata 7,5 L\/hari/);
  assert.match(u, /██████████░░░░░░░░░░|██████████ 10,0 L|10,0 L/);
  assert.match(usageMessage([]), /Belum ada data/);
  assert.match(usageMessage([{ label: "x", liters: 0 }]), /Total <b>0,0 L<\/b>/);
  const a = alarmsMessage([
    { kind: "ph", started_at: new Date(NOW - 3600_000).toISOString(), ended_at: null },
    { kind: "offline", started_at: new Date(NOW - 7200_000).toISOString(), ended_at: new Date(NOW - 5400_000).toISOString() },
  ], NOW);
  assert.match(a, /Sedang aktif: <b>pH di luar ambang<\/b>/);
  assert.match(a, /berlangsung 1 jam 0 mnt/);
  assert.match(a, /Perangkat offline/);
  assert.match(a, /selesai, 30 menit/);
  assert.match(alarmsMessage([], NOW), /Belum ada alarm/);
});

test("notifikasi alarm memuat nilai dan batas; nama perangkat di-escape", () => {
  const r = { waterHeightCm: 10, ph: 4.6, turbidityNtu: 80 };
  assert.match(alarmMessage({ kind: "lowWater", active: true }, "d1", r, cfg, NOW), /PERINGATAN · Air rendah[\s\S]*10,0 cm.*≤ 15 cm/);
  assert.match(alarmMessage({ kind: "ph", active: true }, "d1", r, cfg, NOW), /pH <b>4,60<\/b> · aman 6,5–8,5/);
  assert.match(alarmMessage({ kind: "turb", active: false }, "d1", r, cfg, NOW), /Pulih · Kekeruhan/);
  assert.match(alarmMessage({ kind: "ph", active: true }, "d1"), /PERINGATAN · pH di luar ambang/);
  assert.match(alarmMessage({ kind: "ph", active: true }, "<x>", r, cfg, NOW), /&lt;x&gt;/);
  assert.match(offlineMessage("d1", NOW - 6 * 60_000, 5, NOW), /6 menit lalu/);
  assert.match(offlineMessage("d1", null, 5, NOW), /Belum pernah/);
  assert.match(backOnlineMessage("d1", 25 * 60_000, NOW), /selama 25 menit/);
  assert.match(thresholdMessage(cfg), /≤ 15 cm[\s\S]*≥ 360 cm[\s\S]*6,5–8,5[\s\S]*50 NTU/);
});
