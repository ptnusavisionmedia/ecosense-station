import { createSource } from "./data.js";
import { createReservoir } from "./reservoir.js";
import { createChart } from "./charts.js";
import { ago, clamp, esc, fmt, fmtFull, isNum, nearestIndex, usageFromVolumes } from "./util.js";

const $ = (id) => document.getElementById(id);
const ALARM_NAMES = { lowWater: "Air rendah", highWater: "Air hampir meluap", ph: "pH di luar ambang", turb: "Kekeruhan tinggi", offline: "Perangkat offline" };
const RANGES = { "1h": 3600e3, "24h": 86400e3, "7d": 7 * 86400e3, "30d": 30 * 86400e3 };

const S = { src: null, cfg: null, latest: null, online: false, lastSeen: null, rows: [], range: "24h", from: 0, to: 0, hoverT: null, tryPct: null, admin: false };
let reservoir, charts;

// ---------- tema ----------
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  $("themeIcon").setAttribute("href", dark ? "#i-sun" : "#i-moon");
}
$("themeBtn").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const next = dark ? "light" : "dark";
  try { localStorage.setItem("ecosense.theme", next); } catch {}
  applyTheme(next);
});
applyTheme(document.documentElement.dataset.theme || null);

// ---------- kondisi waduk ----------
function levelModel(r) {
  const cfg = S.cfg;
  let water = r?.water ?? null;
  let tried = false;
  if (S.tryPct !== null) { water = (S.tryPct / 100) * cfg.reservoir_height_cm; tried = true; }
  return {
    waterCm: water, pct: isNum(water) ? water / cfg.reservoir_height_cm : null, reservoirCm: cfg.reservoir_height_cm,
    lowCm: cfg.low_water_cm, highCm: cfg.high_water_cm, distanceCm: tried ? cfg.reservoir_height_cm - water : r?.distance ?? (isNum(r?.water) ? cfg.reservoir_height_cm - r.water : null),
    ntu: r?.turb ?? null, ph: r?.ph ?? null, phMin: cfg.ph_min, phMax: cfg.ph_max, turbMax: cfg.turbidity_max_ntu,
    flow: r?.flow ?? null, online: S.hoverT !== null ? true : S.online,
  };
}

function levelState(m) {
  if (!m.online && S.hoverT === null) return { tone: "off", icon: "i-info", text: "Perangkat offline, menampilkan data terakhir" };
  if (!isNum(m.pct)) return { tone: "off", icon: "i-info", text: "Belum ada data" };
  if (m.pct >= 0.99) return { tone: "bad", icon: "i-alert", text: "Penuh, air meluap" };
  if (m.waterCm >= m.highCm) return { tone: "warn", icon: "i-alert", text: "Hampir penuh" };
  if (m.waterCm <= m.lowCm) return { tone: "bad", icon: "i-alert", text: "Air rendah" };
  const quality = (isNum(m.ph) && (m.ph < m.phMin || m.ph > m.phMax)) || (isNum(m.ntu) && m.ntu > m.turbMax);
  if (quality) return { tone: "warn", icon: "i-alert", text: "Level normal, kualitas air perlu dicek" };
  return { tone: "ok", icon: "i-check", text: "Normal" };
}

function badge(tone, text) {
  const icon = tone === "ok" ? "i-check" : "i-alert";
  return `<span class="sub" data-tone="${tone}"><svg width="14" height="14" aria-hidden="true"><use href="#${icon}"/></svg>${text}</span>`;
}

function renderHero() {
  if (!S.cfg) return;
  const r = S.hoverT !== null && S.rows.length ? S.rows[nearestIndex(S.rows, S.hoverT)] : S.latest;
  const m = levelModel(r);
  reservoir.render(m);

  $("levelPct").textContent = isNum(m.pct) ? `${fmt(clamp(m.pct, 0, 1) * 100, 0)}%` : "—";
  $("levelCm").textContent = isNum(m.waterCm) ? `${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} cm` : "Menunggu data dari perangkat";
  const st = levelState(m);
  const lsEl = $("levelState");
  lsEl.dataset.tone = st.tone;
  lsEl.innerHTML = `<svg width="18" height="18" aria-hidden="true"><use href="#${st.icon}"/></svg>${esc(st.text)}`;

  const phBad = isNum(m.ph) && (m.ph < m.phMin || m.ph > m.phMax);
  const tbBad = isNum(m.ntu) && m.ntu > m.turbMax;
  const phPos = isNum(m.ph) ? clamp(m.ph / 14, 0, 1) * 100 : 0;
  const rows = [
    ["pH", isNum(m.ph) ? fmt(m.ph, 2) : "—", isNum(m.ph) ? (phBad ? badge("bad", `Di luar ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}`) : badge("ok", `Aman ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}`)) : "",
      `<div class="phscale" aria-hidden="true"><div class="safe" style="left:${(m.phMin / 14) * 100}%;width:${((m.phMax - m.phMin) / 14) * 100}%"></div><div class="mark" style="left:${phPos}%"></div></div>`],
    ["Kekeruhan", isNum(m.ntu) ? `${fmt(m.ntu, 0)} NTU` : "—", isNum(m.ntu) ? (tbBad ? badge("bad", `Di atas ${fmt(m.turbMax, 0)} NTU`) : badge("ok", "Jernih")) : "", ""],
    ["Debit", isNum(m.flow) ? `${fmt(m.flow, 1)} L/menit` : "—", "", ""],
    ["Suhu", isNum(r?.temp) ? `${fmt(r.temp, 1)} °C` : "—", "", ""],
    ["Kelembapan", isNum(r?.rh) ? `${fmt(r.rh, 0)} %` : "—", "", ""],
  ];
  $("readings").innerHTML = rows.map(([k, v, sub, extra]) => `<div><dt>${k}</dt><dd>${v}</dd>${sub}${extra}</div>`).join("");

  const viewing = S.hoverT !== null;
  $("viewing").classList.toggle("hidden", !viewing);
  if (viewing && r) $("viewingText").textContent = `${fmtFull(r.t)} · ${isNum(m.pct) ? fmt(clamp(m.pct, 0, 1) * 100, 0) + "%" : "—"} · ${st.text}`;
  const tryOn = S.tryPct !== null;
  $("tryReset").classList.toggle("hidden", !tryOn);
  $("tryOut").textContent = tryOn ? `${fmt(S.tryPct / 100 * S.cfg.reservoir_height_cm, 0)} cm (contoh)` : "data langsung";
}

function renderLive() {
  const state = !S.latest ? "wait" : S.online ? "online" : "offline";
  const text = state === "wait" ? "Menunggu data" : state === "online" ? `Langsung · ${ago(Date.now() - S.lastSeen)}` : `Offline · terakhir ${S.lastSeen ? ago(Date.now() - S.lastSeen) : "—"}`;
  document.querySelectorAll(".live").forEach((el) => { el.dataset.state = state; el.querySelector(".live-text").textContent = text; });
  $("footText").textContent = S.src.mode === "demo" ? "Mode contoh: data buatan, bukan dari perangkat." : "Data diperbarui otomatis lewat Supabase Realtime.";
}

// ---------- grafik ----------
function buildCharts() {
  const hover = (t) => {
    S.hoverT = t;
    Object.values(charts).forEach((c) => c.setCursor(t));
    renderCharts_readouts();
    renderHero();
  };
  const c = (id, o) => createChart($(`chart-${id}`), { onHover: hover, ...o });
  charts = {
    water: c("water", { label: "Grafik tinggi air", color: "var(--s1)", unit: "cm", digits: 1, area: true }),
    ph: c("ph", { label: "Grafik pH", color: "var(--s2)", digits: 2, y: [0, 14] }),
    turb: c("turb", { label: "Grafik kekeruhan", color: "var(--s4)", unit: "NTU", digits: 0 }),
    temp: c("temp", { label: "Grafik suhu", color: "var(--s3)", unit: "°C", digits: 1 }),
    rh: c("rh", { label: "Grafik kelembapan", color: "var(--s2)", unit: "%", digits: 0 }),
  };
}

function renderCharts() {
  const cfg = S.cfg;
  const pts = (k) => S.rows.map((r) => ({ t: r.t, v: r[k] }));
  charts.water.setData(pts("water"), S.from, S.to);
  charts.ph.setData(pts("ph"), S.from, S.to);
  charts.turb.setData(pts("turb"), S.from, S.to);
  charts.temp.setData(pts("temp"), S.from, S.to);
  charts.rh.setData(pts("rh"), S.from, S.to);
  // Ambang batas ikut konfigurasi terbaru.
  charts.water.setData(pts("water"), S.from, S.to);
  renderCharts_readouts();
  void cfg;
}

function renderCharts_readouts() {
  const r = S.hoverT !== null && S.rows.length ? S.rows[nearestIndex(S.rows, S.hoverT)] : S.rows[S.rows.length - 1];
  const set = (id, v, unit, d) => { $(id).textContent = r && isNum(v) ? `${fmt(v, d)} ${unit}` : ""; };
  set("ro-water", r?.water, "cm", 1); set("ro-ph", r?.ph, "", 2); set("ro-turb", r?.turb, "NTU", 0);
  set("ro-temp", r?.temp, "°C", 1); set("ro-rh", r?.rh, "%", 0);
}

function applyThresholdsToCharts() {
  // Buat ulang grafik air dengan garis ambang terbaru.
  const el = $("chart-water");
  charts.water.destroy();
  const hover = (t) => { S.hoverT = t; Object.values(charts).forEach((c) => c.setCursor(t)); renderCharts_readouts(); renderHero(); };
  charts.water = createChart(el, {
    onHover: hover, label: "Grafik tinggi air", color: "var(--s1)", unit: "cm", digits: 1, area: true,
    thresholds: [{ v: S.cfg.low_water_cm, label: "Batas rendah", tone: "bad" }, { v: S.cfg.high_water_cm, label: "Batas tinggi", tone: "warn" }],
  });
}

// ---------- data ----------
async function loadRange() {
  try {
    $("errBanner").classList.add("hidden");
    const [rows, usage, events] = await Promise.all([S.src.getHistory(S.from, S.to), S.src.getUsage(S.from, S.to), S.src.getEvents(S.from)]);
    S.rows = rows.sort((a, b) => a.t - b.t);
    renderCharts();
    $("usage").textContent = rows.length > 1 ? `${fmt(usage, usage < 100 ? 1 : 0)} L` : "Data belum cukup";
    renderEvents(events);
    renderTable();
  } catch (e) {
    $("errBanner").textContent = `Gagal memuat riwayat: ${e.message}`;
    $("errBanner").classList.remove("hidden");
  }
}

function renderEvents(events) {
  const activeN = events.filter((e) => e.end === null).length;
  $("alarmCount").textContent = activeN;
  $("alarmCount").classList.toggle("hidden", activeN === 0);
  const ul = $("events");
  if (!events.length) { ul.innerHTML = `<li class="muted">Tidak ada peringatan pada rentang ini.</li>`; return; }
  ul.innerHTML = events.map((e) => {
    const active = e.end === null;
    return `<li><span class="tag ${active ? "tag-active" : "tag-done"}"><svg width="12" height="12" aria-hidden="true"><use href="#${active ? "i-alert" : "i-check"}"/></svg>${active ? "Aktif" : "Selesai"}</span><span><strong>${ALARM_NAMES[e.kind] ?? esc(e.kind)}</strong> · ${fmtFull(e.start)}${active ? "" : ` – ${fmtFull(e.end)}`}</span></li>`;
  }).join("");
}

function renderTable() {
  if ($("tableWrap").classList.contains("hidden")) return;
  const step = Math.max(1, Math.ceil(S.rows.length / 300));
  $("dataTable").tBodies[0].innerHTML = S.rows.filter((_, i) => i % step === 0).reverse().map((r) =>
    `<tr><td>${fmtFull(r.t)}</td><td>${fmt(r.water, 1)}</td><td>${fmt(r.ph, 2)}</td><td>${fmt(r.turb, 0)}</td><td>${fmt(r.temp, 1)}</td><td>${fmt(r.rh, 0)}</td></tr>`).join("");
}

function setRange(key, from, to) {
  S.range = key;
  S.to = to ?? Date.now();
  S.from = from ?? S.to - RANGES[key];
  document.querySelectorAll("#rangeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.range === key)));
  $("customRange").classList.toggle("hidden", key !== "custom");
  S.hoverT = null;
  loadRange();
}

function onLiveReading(r) {
  S.latest = r;
  S.online = true;
  S.lastSeen = Date.now();
  if (S.range !== "custom") {
    // Rentang "sampai sekarang": tambahkan titik baru dan geser jendela.
    S.to = Date.now();
    S.from = S.to - RANGES[S.range];
    S.rows.push(r);
    S.rows = S.rows.filter((x) => x.t >= S.from);
    if (S.hoverT === null) renderCharts();
  }
  renderHero(); renderLive();
}

// ---------- kontrol ----------
$("rangeSeg").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-range]");
  if (!b) return;
  if (b.dataset.range === "custom") {
    S.range = "custom";
    document.querySelectorAll("#rangeSeg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("customRange").classList.remove("hidden");
    return;
  }
  setRange(b.dataset.range);
});
$("customRange").addEventListener("submit", (e) => {
  e.preventDefault();
  const from = new Date($("fromDate").value + "T00:00:00").getTime();
  const to = new Date($("toDate").value + "T23:59:59").getTime();
  if (!(from <= to)) { $("rangeError").textContent = "Tanggal awal harus sebelum tanggal akhir."; return; }
  if (to - from > 93 * 86400e3) { $("rangeError").textContent = "Maksimal 90 hari."; return; }
  $("rangeError").textContent = "";
  setRange("custom", from, Math.min(to, Date.now()));
});
$("backLive").addEventListener("click", () => { S.hoverT = null; Object.values(charts).forEach((c) => c.setCursor(null)); renderCharts_readouts(); renderHero(); });
$("trySlider").addEventListener("input", (e) => { S.tryPct = Number(e.target.value); renderHero(); });
$("tryReset").addEventListener("click", () => { S.tryPct = null; renderHero(); });
$("tableBtn").addEventListener("click", (e) => {
  const open = $("tableWrap").classList.toggle("hidden") === false;
  e.currentTarget.setAttribute("aria-expanded", String(open));
  e.currentTarget.textContent = open ? "Sembunyikan tabel" : "Tampilkan tabel";
  renderTable();
});
$("csvBtn").addEventListener("click", () => {
  const head = "waktu,tinggi_air_cm,ph,kekeruhan_ntu,suhu_c,kelembapan_persen,debit_lpm,volume_l";
  const lines = S.rows.map((r) => [new Date(r.t).toISOString(), r.water, r.ph, r.turb, r.temp, r.rh, r.flow, r.volume].map((v) => (isNum(v) ? Number(v.toFixed(3)) : "")).join(","));
  const url = URL.createObjectURL(new Blob([[head, ...lines].join("\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `ecosense-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click(); URL.revokeObjectURL(url);
});

// ---------- admin ----------
async function refreshAdmin() {
  const user = await S.src.auth.user();
  S.admin = user ? await S.src.auth.isAdmin() : false;
  $("loginForm").classList.toggle("hidden", !!user);
  $("cfgForm").classList.toggle("hidden", !user);
  if (user) {
    $("cfgWho").textContent = S.admin ? `Masuk sebagai ${user.email}` : `Masuk sebagai ${user.email}, tetapi akun ini bukan admin: perubahan akan ditolak.`;
    const c = S.cfg;
    $("cfgRes").value = c.reservoir_height_cm; $("cfgLow").value = c.low_water_cm; $("cfgHigh").value = c.high_water_cm;
    $("cfgOff").value = c.offline_minutes; $("cfgPhMin").value = c.ph_min; $("cfgPhMax").value = c.ph_max; $("cfgTurb").value = c.turbidity_max_ntu;
  }
}
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("loginError").textContent = "";
  try { await S.src.auth.signIn($("loginEmail").value, $("loginPass").value); $("loginPass").value = ""; await refreshAdmin(); }
  catch (err) { $("loginError").textContent = err.message; }
});
$("logoutBtn").addEventListener("click", async () => { await S.src.auth.signOut(); await refreshAdmin(); });
$("cfgForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("cfgError").textContent = ""; $("cfgOk").textContent = "";
  const next = {
    reservoir_height_cm: Number($("cfgRes").value), low_water_cm: Number($("cfgLow").value), high_water_cm: Number($("cfgHigh").value),
    offline_minutes: Number($("cfgOff").value), ph_min: Number($("cfgPhMin").value), ph_max: Number($("cfgPhMax").value), turbidity_max_ntu: Number($("cfgTurb").value),
  };
  if (!(next.low_water_cm < next.high_water_cm && next.high_water_cm <= next.reservoir_height_cm)) { $("cfgError").textContent = "Batas rendah harus lebih kecil dari batas tinggi, dan batas tinggi tidak melebihi tinggi waduk."; return; }
  if (!(next.ph_min < next.ph_max)) { $("cfgError").textContent = "pH minimum harus lebih kecil dari maksimum."; return; }
  try {
    await S.src.auth.saveConfig(next);
    S.cfg = { ...S.cfg, ...next };
    applyThresholdsToCharts(); renderCharts(); renderHero();
    $("cfgOk").textContent = "Tersimpan.";
  } catch (err) { $("cfgError").textContent = err.message; }
});

// ---------- navigasi (sidebar) ----------
const VIEWS = {
  ringkasan: ["Ringkasan", "Kondisi waduk saat ini"],
  riwayat: ["Riwayat", "Grafik dan pemakaian air"],
  peringatan: ["Peringatan", "Alarm yang pernah dan sedang aktif"],
  pengaturan: ["Pengaturan", "Ambang batas dan akun admin"],
};
function route() {
  const name = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : "ringkasan";
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("hidden", v.id !== `view-${name}`));
  document.querySelectorAll("#nav a").forEach((a) => { if (a.dataset.view === name) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  $("viewTitle").textContent = VIEWS[name][0];
  $("viewSub").textContent = VIEWS[name][1];
  document.title = `${VIEWS[name][0]} · EcoSense Station`;
  if (S.hoverT !== null) { S.hoverT = null; Object.values(charts ?? {}).forEach((c) => c.setCursor(null)); if (S.cfg) renderHero(); }
  if (name === "pengaturan" && S.src) refreshAdmin();
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);

// ---------- mulai ----------
async function init() {
  reservoir = createReservoir($("reservoirWrap"));
  buildCharts();
  route();
  const today = new Date().toISOString().slice(0, 10);
  $("toDate").value = today; $("toDate").max = today;
  $("fromDate").value = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10); $("fromDate").max = today;

  try {
    S.src = await createSource();
    $("demoBanner").classList.toggle("hidden", S.src.mode !== "demo");
    S.cfg = await S.src.getConfig();
    applyThresholdsToCharts();
    const { reading, state } = await S.src.getLatest();
    S.latest = reading; S.lastSeen = state?.lastSeen ?? null;
    S.online = !!state?.online && !!S.lastSeen && Date.now() - S.lastSeen <= S.cfg.offline_minutes * 60e3;
    $("trySlider").value = Math.round(((reading?.water ?? 0) / S.cfg.reservoir_height_cm) * 100);
    renderHero(); renderLive();
    setRange("24h");
    S.src.subscribe({
      onReading: onLiveReading,
      onState: (s) => { S.lastSeen = s.lastSeen; S.online = !!s.lastSeen && Date.now() - s.lastSeen <= S.cfg.offline_minutes * 60e3; renderHero(); renderLive(); },
      onEvent: () => S.src.getEvents(S.from).then(renderEvents).catch(() => {}),
    });
    // Status offline dihitung ulang tiap 15 detik walau tidak ada pesan baru.
    setInterval(() => {
      S.online = !!S.lastSeen && Date.now() - S.lastSeen <= S.cfg.offline_minutes * 60e3;
      renderHero(); renderLive();
    }, 15000);
  } catch (e) {
    $("errBanner").textContent = `Tidak bisa terhubung ke data: ${e.message}`;
    $("errBanner").classList.remove("hidden");
    document.querySelectorAll(".live-text").forEach((t) => (t.textContent = "Tidak terhubung"));
  }
}
init();
