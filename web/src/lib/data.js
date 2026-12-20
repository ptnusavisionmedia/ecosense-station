// Sumber data. Dua implementasi dengan antarmuka sama:
//  - live: Supabase (RPC + realtime + auth admin)
//  - demo: data buatan, dipakai kalau config.js belum diisi (atau ?demo=...)
import { SUPABASE_URL, SUPABASE_ANON_KEY, DEVICE_ID } from "./config";
import { usageFromVolumes } from "./util";

export const DEFAULT_CFG = { reservoir_height_cm: 400, low_water_cm: 15, high_water_cm: 360, ph_min: 6.5, ph_max: 8.5, turbidity_max_ntu: 50, offline_minutes: 5 };

// Baris database/RPC -> bentuk yang dipakai UI.
const fromRow = (r) => ({
  t: typeof r.ts === "number" ? r.ts : Date.parse(r.ts),
  water: r.water_height_cm, ph: r.ph, turb: r.turbidity_ntu, temp: r.temp_c, rh: r.rh,
  flow: r.flow_lpm, volume: r.volume_l, distance: r.distance_cm ?? null,
});

const dayFromRow = (r) => ({
  day: String(r.day), n: r.n,
  waterAvg: r.water_avg, waterMin: r.water_min, waterMax: r.water_max,
  phAvg: r.ph_avg, phMin: r.ph_min, phMax: r.ph_max,
  turbAvg: r.turb_avg, turbMax: r.turb_max, tempAvg: r.temp_avg, rhAvg: r.rh_avg,
  usageL: r.usage_l, alarmCount: r.alarm_count, reservoirCm: r.reservoir_cm,
});

let sourcePromise;
export function createSource() {
  return (sourcePromise ??= build());
}

async function build() {
  const demo = new URLSearchParams(location.search).get("demo");
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || demo !== null) return createDemo(demo || "normal");
  return createLive();
}

async function createLive() {
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const iso = (ms) => new Date(ms).toISOString();

  return {
    mode: "live",
    async getConfig() { return { ...DEFAULT_CFG, ...(must(await sb.from("station_config").select("*").eq("id", 1).maybeSingle()) ?? {}) }; },
    async getLatest() {
      const r = must(await sb.from("readings").select("*").eq("device_id", DEVICE_ID).order("ts", { ascending: false }).limit(1).maybeSingle());
      const s = must(await sb.from("device_state").select("*").eq("device_id", DEVICE_ID).maybeSingle());
      return { reading: r ? fromRow(r) : null, state: s ? { lastSeen: s.last_seen ? Date.parse(s.last_seen) : null, online: s.online } : null };
    },
    async getHistory(from, to) {
      return must(await sb.rpc("get_history", { p_from: iso(from), p_to: iso(to), p_device: DEVICE_ID })).map(fromRow);
    },
    async getUsage(from, to) { return must(await sb.rpc("get_usage", { p_from: iso(from), p_to: iso(to), p_device: DEVICE_ID })) ?? 0; },
    async getEvents(from) {
      const rows = must(await sb.from("alarm_events").select("*").eq("device_id", DEVICE_ID)
        .or(`started_at.gte.${iso(from)},ended_at.is.null`).order("started_at", { ascending: false }).limit(40));
      return rows.map((e) => ({ kind: e.kind, start: Date.parse(e.started_at), end: e.ended_at ? Date.parse(e.ended_at) : null }));
    },
    subscribe({ onReading, onState, onEvent }) {
      const ch = sb.channel("ecosense")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "readings", filter: `device_id=eq.${DEVICE_ID}` }, (p) => onReading(fromRow(p.new)))
        .on("postgres_changes", { event: "*", schema: "public", table: "device_state", filter: `device_id=eq.${DEVICE_ID}` }, (p) => onState({ lastSeen: p.new.last_seen ? Date.parse(p.new.last_seen) : null, online: p.new.online }))
        .on("postgres_changes", { event: "*", schema: "public", table: "alarm_events" }, () => onEvent())
        .subscribe();
      return () => sb.removeChannel(ch);
    },
    async getPublicStats(days) {
      return must(await sb.rpc("get_public_stats", { p_days: days, p_device: DEVICE_ID })).map(dayFromRow);
    },
    telegram: {
      async createCode() { return must(await sb.rpc("create_telegram_link_code")); },
      async status() { return must(await sb.rpc("telegram_link_status")) === true; },
      async unlink() { must(await sb.rpc("unlink_telegram")); },
    },
    auth: {
      async user() { const { data } = await sb.auth.getSession(); return data.session?.user ?? null; },
      async isAdmin() { const { data } = await sb.rpc("is_admin"); return data === true; },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((_e, session) => cb(session?.user ?? null));
        return () => data.subscription.unsubscribe();
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error(/not confirmed/i.test(error.message) ? "Email belum dikonfirmasi. Cek kotak masuk Anda." : "Email atau password salah.");
      },
      async signUp(email, password) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/masuk` } });
        if (error) throw new Error(/registered|exists/i.test(error.message) ? "Email sudah terdaftar." : /password/i.test(error.message) ? "Password terlalu lemah. Gunakan minimal 8 karakter." : error.message);
        // Dengan konfirmasi email aktif, email yang sudah terdaftar tidak memunculkan galat tetapi identities kosong.
        if (data.user && data.user.identities?.length === 0) throw new Error("Email sudah terdaftar.");
        return { needsConfirm: !data.session };
      },
      async signOut() { await sb.auth.signOut(); },
      async saveConfig(cfg) {
        const { data, error } = await sb.from("station_config").update({ ...cfg, updated_at: new Date().toISOString() }).eq("id", 1).select();
        if (error) throw new Error(error.message.includes("check constraint") ? "Nilai tidak valid: batas rendah < tinggi ≤ tinggi waduk, pH min < maks." : error.message);
        if (!data?.length) throw new Error("Akun ini bukan admin.");
      },
    },
  };
}

// ---------------- mode contoh ----------------
function createDemo(scenario) {
  let cfg = { ...DEFAULT_CFG };
  const DAY = 86400e3;
  const T0 = Math.floor(Date.now() / DAY) * DAY;
  const base = (t) => {
    const d = (t - T0) / DAY;
    const water = 215 + 120 * Math.sin(2 * Math.PI * (d - 0.15)) + 30 * Math.sin(2 * Math.PI * d * 5.3);
    return {
      t,
      water: Math.max(4, Math.min(399, water)),
      ph: 7.2 + 0.5 * Math.sin(2 * Math.PI * d * 1.7) + 0.12 * Math.sin(2 * Math.PI * d * 6),
      turb: Math.max(2, 18 + 14 * Math.sin(2 * Math.PI * d * 2.1) + 3 * Math.sin(2 * Math.PI * d * 9)),
      temp: 27 + 3 * Math.sin(2 * Math.PI * (d - 0.3)),
      rh: 70 - 12 * Math.sin(2 * Math.PI * (d - 0.3)),
      flow: Math.max(0, 2.2 + 1.8 * Math.sin(2 * Math.PI * d * 3)),
    };
  };
  const forced = {
    low: { water: 9, ph: 7.1, turb: 12, flow: 0 },
    full: { water: 372, ph: 7.3, turb: 10, flow: 1.4 },
    overflow: { water: 400, ph: 7.2, turb: 8, flow: 3.2 },
    turbid: { water: 210, ph: 5.2, turb: 86, flow: 1.1 },
    offline: {},
  }[scenario] ?? {};
  const at = (t) => {
    const r = { ...base(t), ...forced };
    r.distance = 400 - r.water;
    return r;
  };
  let volume0 = 1500;
  const volumeAt = (t) => volume0 + ((t - (T0 - 30 * DAY)) / 60000) * 2.0 % 1e5;
  const live = scenario === "offline" ? Date.now() - 20 * 60000 : Date.now();
  let listeners = null;
  let timer = null;

  return {
    mode: "demo", scenario,
    async getConfig() { return cfg; },
    async getLatest() {
      const t = scenario === "offline" ? live : Date.now();
      return { reading: { ...at(t), volume: volumeAt(t) }, state: { lastSeen: t, online: scenario !== "offline" } };
    },
    async getHistory(from, to) {
      const bucket = Math.max(5000, Math.ceil((to - from) / 500 / 1000) * 1000);
      const rows = [];
      const end = Math.min(to, scenario === "offline" ? live : Date.now());
      for (let t = Math.floor(from / bucket) * bucket; t <= end; t += bucket) {
        // Celah data contoh: perangkat sempat mati 3 jam kemarin.
        const hourAgo = (Date.now() - t) / 3600e3;
        if (hourAgo > 30 && hourAgo < 33) continue;
        rows.push({ ...at(t), volume: volumeAt(t) });
      }
      return rows;
    },
    async getUsage(from, to) { return usageFromVolumes((await this.getHistory(from, to)).map((r) => r.volume)); },
    async getEvents() {
      const n = Date.now();
      const ev = [
        { kind: "lowWater", start: n - 26 * 3600e3, end: n - 24.5 * 3600e3 },
        { kind: "turb", start: n - 70 * 3600e3, end: n - 69 * 3600e3 },
        { kind: "offline", start: n - 33 * 3600e3, end: n - 30 * 3600e3 },
      ];
      if (scenario === "low") ev.unshift({ kind: "lowWater", start: n - 12 * 60e3, end: null });
      if (scenario === "turbid") ev.unshift({ kind: "ph", start: n - 9 * 60e3, end: null }, { kind: "turb", start: n - 9 * 60e3, end: null });
      if (scenario === "full" || scenario === "overflow") ev.unshift({ kind: "highWater", start: n - 20 * 60e3, end: null });
      if (scenario === "offline") ev.unshift({ kind: "offline", start: live + cfg.offline_minutes * 60e3, end: null });
      return ev;
    },
    subscribe({ onReading, onState }) {
      listeners = { onReading, onState };
      if (scenario !== "offline") {
        timer = setInterval(() => {
          const t = Date.now();
          onReading({ ...at(t), volume: volumeAt(t) });
          onState({ lastSeen: t, online: true });
        }, 4000);
      }
      return () => clearInterval(timer);
    },
    async getPublicStats(days) {
      const out = [];
      const n = Math.min(Math.max(days, 1), 90);
      for (let i = n - 1; i >= 0; i--) {
        const d0 = T0 - i * DAY;
        const pts = [];
        for (let k = 0; k < 48; k++) pts.push(base(d0 + k * 30 * 60000));
        const avg = (f) => pts.reduce((a, p) => a + f(p), 0) / pts.length;
        const day = new Date(d0 + 12 * 3600e3).toISOString().slice(0, 10);
        const w = pts.map((p) => p.water), ph = pts.map((p) => p.ph), tb = pts.map((p) => p.turb);
        out.push({
          day, n: 144,
          waterAvg: avg((p) => p.water) + 40 * Math.sin(i * 0.7), waterMin: Math.min(...w), waterMax: Math.max(...w),
          phAvg: avg((p) => p.ph), phMin: Math.min(...ph), phMax: Math.max(...ph),
          turbAvg: avg((p) => p.turb), turbMax: Math.max(...tb), tempAvg: avg((p) => p.temp), rhAvg: avg((p) => p.rh),
          usageL: avg((p) => p.flow) * 60 * 24 * 0.18 * (1 + 0.35 * Math.sin(i * 1.3)), alarmCount: i % 11 === 3 ? 2 : i % 7 === 0 ? 1 : 0,
          reservoirCm: cfg.reservoir_height_cm,
        });
      }
      return out;
    },
    telegram: {
      async createCode() { return Array.from({ length: 10 }, () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join(""); },
      async status() { return localStorage.getItem("ecosense.demoTelegram") === "1"; },
      async unlink() { localStorage.removeItem("ecosense.demoTelegram"); },
    },
    // Akun simulasi di localStorage supaya semua tingkat akses bisa dicoba tanpa Supabase:
    // email berawalan "admin" = admin, lainnya = member.
    auth: {
      async user() { const u = localStorage.getItem("ecosense.demoUser"); return u ? { email: u } : null; },
      async isAdmin() { return (localStorage.getItem("ecosense.demoUser") ?? "").startsWith("admin"); },
      onChange(cb) {
        const on = () => cb(localStorage.getItem("ecosense.demoUser") ? { email: localStorage.getItem("ecosense.demoUser") } : null);
        addEventListener("ecosense-demo-auth", on);
        return () => removeEventListener("ecosense-demo-auth", on);
      },
      async signIn(email, password) {
        if (!email.includes("@") || password.length < 1) throw new Error("Email atau password salah.");
        if (password === "salah") throw new Error("Email atau password salah.");
        localStorage.setItem("ecosense.demoUser", email.trim().toLowerCase());
        dispatchEvent(new Event("ecosense-demo-auth"));
      },
      async signUp(email, password) {
        if (password.length < 8) throw new Error("Password terlalu lemah. Gunakan minimal 8 karakter.");
        if (email.trim().toLowerCase() === "ada@contoh.id") throw new Error("Email sudah terdaftar.");
        return { needsConfirm: true };
      },
      async signOut() { localStorage.removeItem("ecosense.demoUser"); dispatchEvent(new Event("ecosense-demo-auth")); },
      async saveConfig(c) { cfg = { ...cfg, ...c }; },
    },
  };
}
