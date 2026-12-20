// Webhook bot Telegram: /start /stop /status /histori /bantuan.
import { admin, json, loadConfig, safeEqual, sendMessage } from "../_shared/db.ts";
import { historyMessage, isOnline, statusMessage } from "../_shared/logic.js";

const DEVICE_ID = Deno.env.get("DEVICE_ID") ?? "ecosense-01";
const HELP = [
  "Perintah:",
  "/status - kondisi waduk sekarang",
  "/histori - ringkasan 24 jam terakhir",
  "/start - mulai menerima notifikasi",
  "/stop - berhenti menerima notifikasi",
].join("\n");

Deno.serve(async (req) => {
  const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!secret || !safeEqual(given, secret)) return json({ error: "Tidak diizinkan." }, 401);

  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return json({ ok: true });

  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const text = (msg?.text ?? "").trim();
  if (!chatId || !text.startsWith("/")) return json({ ok: true });

  const allowed = (Deno.env.get("TELEGRAM_ALLOWED_CHAT_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(chatId))) {
    await sendMessage(token, chatId, "Bot ini privat. Chat Anda belum terdaftar.");
    return json({ ok: true });
  }

  const db = admin();
  const cmd = text.split(/[\s@]/)[0].toLowerCase();
  let reply = HELP;

  if (cmd === "/start") {
    await db.from("telegram_subscribers").upsert({ chat_id: chatId });
    reply = `Anda sekarang menerima notifikasi EcoSense Station.\n\n${HELP}`;
  } else if (cmd === "/stop") {
    await db.from("telegram_subscribers").delete().eq("chat_id", chatId);
    reply = "Notifikasi dihentikan. Kirim /start untuk mengaktifkan lagi.";
  } else if (cmd === "/status") {
    const cfg = await loadConfig(db);
    const { data: r } = await db.from("readings").select("*").eq("device_id", DEVICE_ID)
      .order("ts", { ascending: false }).limit(1).maybeSingle();
    reply = statusMessage(r, r ? isOnline(Date.parse(r.ts), Date.now(), cfg.offline_minutes) : false, cfg);
  } else if (cmd === "/histori" || cmd === "/history") {
    const from = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data } = await db.from("readings")
      .select("water_height_cm, ph, turbidity_ntu, temp_c, rh")
      .eq("device_id", DEVICE_ID).gte("ts", from).limit(10000);
    reply = historyMessage(data ?? []);
  }

  await sendMessage(token, chatId, reply);
  return json({ ok: true });
});
