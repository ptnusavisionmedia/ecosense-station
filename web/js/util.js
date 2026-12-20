export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function fmt(v, digits = 1) {
  return isNum(v) ? v.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "—";
}

const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false });
const dayFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const fullFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

export const fmtTime = (t) => timeFmt.format(t).replace(".", ":");
export const fmtDay = (t) => dayFmt.format(t);
export const fmtFull = (t) => fullFmt.format(t).replace(".", ":");

export function ago(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "baru saja";
  if (s < 60) return `${s} detik lalu`;
  if (s < 3600) return `${Math.round(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.round(s / 3600)} jam lalu`;
  return `${Math.round(s / 86400)} hari lalu`;
}

// Indeks titik terdekat pada array terurut {t}.
export function nearestIndex(arr, t) {
  if (!arr.length) return -1;
  let lo = 0, hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].t < t) lo = mid + 1; else hi = mid;
  }
  if (lo > 0 && Math.abs(arr[lo - 1].t - t) <= Math.abs(arr[lo].t - t)) return lo - 1;
  return lo;
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Pemakaian air dari volume kumulatif; penurunan = ESP32 restart (reset).
export function usageFromVolumes(volumes) {
  let total = 0, prev = null;
  for (const v of volumes) {
    if (!isNum(v)) continue;
    if (prev !== null) total += v >= prev ? v - prev : v;
    prev = v;
  }
  return total;
}
