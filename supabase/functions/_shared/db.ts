import { createClient } from "npm:@supabase/supabase-js@2";
import { DEFAULT_CONFIG } from "./logic.js";

export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

export type Db = ReturnType<typeof admin>;

export async function loadConfig(db: Db) {
  const { data } = await db.from("station_config").select("*").eq("id", 1).maybeSingle();
  return { ...DEFAULT_CONFIG, ...(data ?? {}) };
}

// Kirim ke semua pelanggan. Chat yang memblokir bot (403) dihapus supaya
// tidak dicoba terus.
export async function broadcast(db: Db, text: string, extra: object = {}) {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return;
  const { data: subs } = await db.from("telegram_subscribers").select("chat_id");
  await Promise.all(
    (subs ?? []).map(async ({ chat_id }) => {
      const res = await sendMessage(token, chat_id, text, extra);
      if (res.status === 403) await db.from("telegram_subscribers").delete().eq("chat_id", chat_id);
    }),
  );
}

export function sendMessage(token: string, chatId: number | string, text: string, extra: object = {}) {
  return fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra }),
  });
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Perbandingan waktu-konstan untuk rahasia.
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function tg(token: string, method: string, body: object) {
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
