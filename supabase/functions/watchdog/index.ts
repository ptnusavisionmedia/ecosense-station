// Dipanggil pg_cron tiap menit: tandai perangkat offline dan kabari sekali.
import { admin, broadcast, json, loadConfig, safeEqual } from "../_shared/db.ts";
import { ALARM_BUTTONS, offlineMessage } from "../_shared/messages.js";
import { isOnline } from "../_shared/logic.js";

Deno.serve(async (req) => {
  const expected = Deno.env.get("WATCHDOG_SECRET") ?? "";
  if (!expected || !safeEqual(req.headers.get("x-watchdog-secret") ?? "", expected)) {
    return json({ error: "Tidak diizinkan." }, 401);
  }
  const db = admin();
  const cfg = await loadConfig(db);
  const { data: devices } = await db.from("device_state").select("*");
  const now = Date.now();
  let changed = 0;

  for (const d of devices ?? []) {
    const online = isOnline(d.last_seen ? Date.parse(d.last_seen) : null, now, cfg.offline_minutes);
    if (d.online && !online) {
      await db.from("device_state").update({ online: false }).eq("device_id", d.device_id);
      await db.from("alarm_events").insert({ device_id: d.device_id, kind: "offline" });
      await broadcast(db, offlineMessage(d.device_id, d.last_seen ? Date.parse(d.last_seen) : null, cfg.offline_minutes, now), ALARM_BUTTONS);
      changed++;
    }
  }
  return json({ ok: true, changed });
});
