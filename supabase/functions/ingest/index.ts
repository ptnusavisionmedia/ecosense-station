// Menerima pembacaan dari ESP32/Wokwi (POST JSON, header x-api-key).
import { admin, broadcast, json, loadConfig, safeEqual } from "../_shared/db.ts";
import { computeAlarms, diffAlarms, parseReading, ValidationError } from "../_shared/logic.js";
import { ALARM_BUTTONS, alarmMessage, backOnlineMessage } from "../_shared/messages.js";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Gunakan POST." }, 405);

  const expected = Deno.env.get("DEVICE_API_KEY") ?? "";
  const given = req.headers.get("x-api-key") ?? "";
  if (!expected || !safeEqual(given, expected)) return json({ error: "API key perangkat tidak valid." }, 401);

  let reading;
  try {
    reading = parseReading(await req.json());
  } catch (err) {
    const msg = err instanceof ValidationError ? err.message : "Body bukan JSON valid.";
    return json({ error: msg }, 400);
  }

  const db = admin();
  const cfg = await loadConfig(db);
  const alarms = computeAlarms(reading, cfg);

  const { error } = await db.from("readings").insert({
    device_id: reading.deviceId,
    distance_cm: reading.distanceCm,
    water_height_cm: reading.waterHeightCm,
    ph: reading.ph,
    turbidity_ntu: reading.turbidityNtu,
    flow_lpm: reading.flowLpm,
    volume_l: reading.volumeL,
    temp_c: reading.tempC,
    rh: reading.rh,
    low_water_alarm: alarms.lowWater,
    high_water_alarm: alarms.highWater,
    ph_alarm: alarms.ph,
    turb_alarm: alarms.turb,
  });
  if (error) {
    console.error("insert readings:", error.message);
    return json({ error: "Gagal menyimpan data." }, 500);
  }

  // Status sebelumnya dibaca lalu diganti. Untuk satu perangkat dengan satu
  // kiriman tiap 10 detik, balapan antar-request praktis tidak terjadi.
  const { data: prev } = await db.from("device_state").select("*").eq("device_id", reading.deviceId).maybeSingle();
  await db.from("device_state").upsert({
    device_id: reading.deviceId,
    last_seen: new Date().toISOString(),
    online: true,
    alarms,
  });

  const events = diffAlarms(prev?.alarms ?? null, alarms);
  // Pembacaan pertama sebuah perangkat hanya jadi baseline, tidak mengirim notifikasi.
  const notify = prev ? events : [];

  for (const ev of events) {
    if (ev.active) {
      await db.from("alarm_events").insert({ device_id: reading.deviceId, kind: ev.kind });
    } else {
      await db.from("alarm_events").update({ ended_at: new Date().toISOString() })
        .eq("device_id", reading.deviceId).eq("kind", ev.kind).is("ended_at", null);
    }
  }
  if (prev && prev.online === false) {
    await db.from("alarm_events").update({ ended_at: new Date().toISOString() })
      .eq("device_id", reading.deviceId).eq("kind", "offline").is("ended_at", null);
    await broadcast(db, backOnlineMessage(reading.deviceId, prev.last_seen ? Date.now() - Date.parse(prev.last_seen) : null), ALARM_BUTTONS);
  }
  for (const ev of notify) await broadcast(db, alarmMessage(ev, reading.deviceId, reading, cfg), ALARM_BUTTONS);

  return json({ ok: true }, 201);
});
