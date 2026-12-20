// Webhook bot Telegram. Chat hanya menerima notifikasi dan data setelah
// ditautkan ke akun dashboard lewat kode sekali pakai: /start KODE.
import { admin, json, loadConfig, safeEqual, sendMessage, tg } from "../_shared/db.ts";
import { isOnline, normalizeCommand, parseStartCode } from "../_shared/logic.js";
import {
  alarmsMessage, bucketize, graphMessage, HELP, REPLY_KEYBOARD, STATUS_BUTTONS, statusMessage, thresholdMessage, usageMessage,
} from "../_shared/messages.js";

const DEVICE_ID = Deno.env.get("DEVICE_ID") ?? "ecosense-01";
const DAY = 86_400_000;
const WIB = 7 * 3_600_000;
const NEED_LINK = [
  "Chat ini belum tertaut ke akun EcoSense.",
  "Masuk ke dashboard, buka menu Akun, tekan Buat kode, lalu kirim /start KODE di sini.",
  "Pemantauan langsung hanya untuk akun terdaftar.",
].join("\n");

type Db = ReturnType<typeof admin>;
type Rendered = { text: string; markup?: object };

// Tombol di bawah pesan -> perintah.
const CALLBACKS: Record<string, string> = { status: "/status", grafik: "/grafik", alarm: "/alarm", pemakaian: "/pemakaian" };

async function history(db: Db, from: number, to: number) {
  const { data } = await db.rpc("get_history", { p_from: new Date(from).toISOString(), p_to: new Date(to).toISOString(), p_device: DEVICE_ID });
  return (data ?? []) as Record<string, unknown>[];
}

// Jendela grafik: 24 jam, tetapi dipersempit ke umur data bila data baru ada sebentar
// (minimal 30 menit) supaya grafik tidak kosong di sebagian besar kotaknya.
function windowFrom(rows: Record<string, unknown>[], now: number) {
  const first = rows.length ? Date.parse(String(rows[0].ts)) : now;
  return Math.min(Math.max(now - DAY, first), now - 30 * 60_000);
}

async function render(cmd: string, db: Db): Promise<Rendered> {
  const now = Date.now();
  const cfg = await loadConfig(db);
  switch (cmd) {
    case "/status": {
      const [{ data: r }, rows] = await Promise.all([
        db.from("readings").select("*").eq("device_id", DEVICE_ID).order("ts", { ascending: false }).limit(1).maybeSingle(),
        history(db, now - DAY, now),
      ]);
      const from = windowFrom(rows, now);
      const series = {
        water: bucketize(rows, "water_height_cm", from, now), ph: bucketize(rows, "ph", from, now), turb: bucketize(rows, "turbidity_ntu", from, now),
      };
      const online = r ? isOnline(Date.parse(r.ts), now, cfg.offline_minutes) : false;
      return { text: statusMessage({ reading: r, online, cfg, series, now, spanMs: now - from }), markup: STATUS_BUTTONS };
    }
    case "/grafik": {
      const rows = await history(db, now - DAY, now);
      return { text: graphMessage({ rows, cfg, now, from: windowFrom(rows, now) }), markup: REPLY_KEYBOARD };
    }
    case "/pemakaian": {
      const today = Math.floor((now + WIB) / DAY) * DAY - WIB;
      const days = await Promise.all(Array.from({ length: 7 }, async (_, k) => {
        const start = today - (6 - k) * DAY;
        const { data } = await db.rpc("get_usage", { p_from: new Date(start).toISOString(), p_to: new Date(Math.min(start + DAY, now)).toISOString(), p_device: DEVICE_ID });
        const label = k === 6 ? "Hari ini" : new Date(start).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
        return { label, liters: Number(data ?? 0) };
      }));
      return { text: usageMessage(days), markup: REPLY_KEYBOARD };
    }
    case "/alarm": {
      const { data } = await db.from("alarm_events").select("kind, started_at, ended_at").eq("device_id", DEVICE_ID).order("started_at", { ascending: false }).limit(8);
      return { text: alarmsMessage(data ?? [], now), markup: REPLY_KEYBOARD };
    }
    case "/ambang":
      return { text: thresholdMessage(cfg), markup: REPLY_KEYBOARD };
    default:
      return { text: HELP, markup: REPLY_KEYBOARD };
  }
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!secret || !safeEqual(given, secret)) return json({ error: "Tidak diizinkan." }, 401);

  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return json({ ok: true });

  const update = await req.json().catch(() => null);
  const cq = update?.callback_query;
  const msg = cq?.message ?? update?.message;
  const chatId = msg?.chat?.id;
  const text = cq ? (CALLBACKS[String(cq.data ?? "")] ?? null) : normalizeCommand(update?.message?.text);
  if (!chatId || !text) {
    if (cq?.id) await tg(token, "answerCallbackQuery", { callback_query_id: cq.id });
    return json({ ok: true });
  }

  const allowed = (Deno.env.get("TELEGRAM_ALLOWED_CHAT_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(chatId))) {
    if (cq?.id) await tg(token, "answerCallbackQuery", { callback_query_id: cq.id });
    await sendMessage(token, chatId, "Bot ini privat. Chat Anda belum terdaftar.");
    return json({ ok: true });
  }

  const db = admin();
  const cmd = text.split(/[\s@]/)[0].toLowerCase();
  const reply = (t: string, extra: object = {}) => sendMessage(token, chatId, t, extra).then(() => json({ ok: true }));

  if (cmd === "/start") {
    const code = parseStartCode(text);
    if (!code) return reply(NEED_LINK);
    const { data: ok, error } = await db.rpc("consume_telegram_link_code", { p_code: code, p_chat: chatId });
    if (error) {
      console.error("consume_telegram_link_code:", error.message);
      return reply("Terjadi gangguan. Coba lagi sebentar lagi.");
    }
    return ok
      ? reply(`✅ <b>Chat ini sudah tertaut ke akun Anda.</b>\nNotifikasi alarm akan dikirim ke sini.\n\n${HELP}`, { reply_markup: REPLY_KEYBOARD })
      : reply("Kode tidak valid atau sudah kedaluwarsa. Buat kode baru di dashboard, menu Akun.");
  }

  const { data: sub } = await db.from("telegram_subscribers").select("chat_id").eq("chat_id", chatId).maybeSingle();
  if (!sub) {
    if (cq?.id) await tg(token, "answerCallbackQuery", { callback_query_id: cq.id });
    return reply(NEED_LINK, { reply_markup: { remove_keyboard: true } });
  }

  if (cmd === "/stop") {
    await db.from("telegram_subscribers").delete().eq("chat_id", chatId);
    return reply("Tautan dilepas. Anda tidak akan menerima notifikasi lagi. Tautkan ulang dari dashboard kapan saja.", { reply_markup: { remove_keyboard: true } });
  }

  const out = await render(cmd === "/help" ? "/bantuan" : cmd, db);
  // Tombol "Perbarui" mengedit pesan yang sama; lainnya mengirim pesan baru.
  if (cq && cmd === "/status") {
    const res = await tg(token, "editMessageText", { chat_id: chatId, message_id: msg.message_id, text: out.text, parse_mode: "HTML", reply_markup: out.markup });
    const body = await res.json().catch(() => null);
    const same = !res.ok && String(body?.description ?? "").includes("not modified");
    await tg(token, "answerCallbackQuery", { callback_query_id: cq.id, text: same ? "Data sudah terbaru" : "Diperbarui" });
    return json({ ok: true });
  }
  if (cq?.id) await tg(token, "answerCallbackQuery", { callback_query_id: cq.id });
  return reply(out.text, out.markup ? { reply_markup: out.markup } : {});
});
