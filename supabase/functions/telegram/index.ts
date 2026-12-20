// Webhook bot Telegram. Chat hanya menerima notifikasi dan data setelah
// ditautkan ke akun dashboard lewat kode sekali pakai: /start KODE.
import { admin, json, loadConfig, safeEqual, sendMessage } from "../_shared/db.ts";
import { historyMessage, isOnline, normalizeCommand, parseStartCode, statusMessage } from "../_shared/logic.js";

const DEVICE_ID = Deno.env.get("DEVICE_ID") ?? "ecosense-01";
const HELP = [
  "Perintah:",
  "/status - kondisi waduk sekarang",
  "/histori - ringkasan 24 jam terakhir",
  "/stop - lepas tautan dan berhenti menerima notifikasi",
].join("\n");
const NEED_LINK = [
  "Chat ini belum tertaut ke akun EcoSense.",
  "Masuk ke dashboard, buka menu Akun, tekan Buat kode, lalu kirim /start KODE di sini.",
  "Pemantauan langsung hanya untuk akun terdaftar.",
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
  const text = normalizeCommand(msg?.text);
  if (!chatId || !text) return json({ ok: true });

  const allowed = (Deno.env.get("TELEGRAM_ALLOWED_CHAT_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(chatId))) {
    await sendMessage(token, chatId, "Bot ini privat. Chat Anda belum terdaftar.");
    return json({ ok: true });
  }

  const db = admin();
  const cmd = text.split(/[\s@]/)[0].toLowerCase();
  const reply = (t: string) => sendMessage(token, chatId, t).then(() => json({ ok: true }));

  if (cmd === "/start") {
    const code = parseStartCode(text);
    if (!code) return reply(NEED_LINK);
    const { data: ok, error } = await db.rpc("consume_telegram_link_code", { p_code: code, p_chat: chatId });
    if (error) {
      console.error("consume_telegram_link_code:", error.message);
      return reply("Terjadi gangguan. Coba lagi sebentar lagi.");
    }
    return reply(ok ? `Chat ini sudah tertaut ke akun Anda. Notifikasi alarm akan dikirim ke sini.\n\n${HELP}` : "Kode tidak valid atau sudah kedaluwarsa. Buat kode baru di menu Akun pada dashboard.");
  }

  const { data: sub } = await db.from("telegram_subscribers").select("chat_id").eq("chat_id", chatId).maybeSingle();
  if (!sub) return reply(NEED_LINK);

  if (cmd === "/stop") {
    await db.from("telegram_subscribers").delete().eq("chat_id", chatId);
    return reply("Tautan dilepas. Anda tidak akan menerima notifikasi lagi. Tautkan ulang dari dashboard kapan saja.");
  }
  if (cmd === "/status") {
    const cfg = await loadConfig(db);
    const { data: r } = await db.from("readings").select("*").eq("device_id", DEVICE_ID).order("ts", { ascending: false }).limit(1).maybeSingle();
    return reply(statusMessage(r, r ? isOnline(Date.parse(r.ts), Date.now(), cfg.offline_minutes) : false, cfg));
  }
  if (cmd === "/histori" || cmd === "/history") {
    const from = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data } = await db.from("readings").select("water_height_cm, ph, turbidity_ntu, temp_c, rh")
      .eq("device_id", DEVICE_ID).gte("ts", from).limit(10000);
    return reply(historyMessage(data ?? []));
  }
  return reply(HELP);
});
