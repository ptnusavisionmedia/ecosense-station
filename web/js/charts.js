// Grafik garis SVG ringan: celah data digambar putus, garis ambang, kursor
// bersama antar grafik, dan tooltip. Tanpa dependensi.
import { clamp, fmt, fmtDay, fmtFull, fmtTime, isNum, nearestIndex, esc } from "./util.js";

const M = { l: 40, r: 10, t: 10, b: 24 };

function niceTicks(lo, hi, count = 4) {
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(lo / step) * step;
  const ticks = [];
  for (let v = start; v <= hi + step * 0.001; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

export function createChart(el, opts) {
  const { color = "var(--s1)", digits = 1, unit = "", y: fixedY, thresholds = [], area = false, label = "", onHover } = opts;
  let points = [];
  let domain = [0, 1];
  let cursorT = null;
  let w = 0, h = 0;
  let geo = null;

  const ro = new ResizeObserver(() => { w = el.clientWidth; h = el.clientHeight; draw(); });
  ro.observe(el);

  function medianDt() {
    if (points.length < 2) return Infinity;
    const d = [];
    for (let i = 1; i < points.length; i++) d.push(points[i].t - points[i - 1].t);
    d.sort((a, b) => a - b);
    return d[d.length >> 1];
  }

  function draw() {
    if (!w || !h) return;
    const valid = points.filter((p) => isNum(p.v));
    const iw = w - M.l - M.r, ih = h - M.t - M.b;
    let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;

    if (!valid.length) {
      svg += `<text class="empty" x="${w / 2}" y="${h / 2}" text-anchor="middle">Belum ada data pada rentang ini</text></svg>`;
      el.innerHTML = svg;
      geo = null;
      return;
    }

    let lo = fixedY ? fixedY[0] : Math.min(...valid.map((p) => p.v), ...thresholds.map((x) => x.v));
    let hi = fixedY ? fixedY[1] : Math.max(...valid.map((p) => p.v), ...thresholds.map((x) => x.v));
    if (!fixedY) { const pad = (hi - lo || 1) * 0.1; lo -= pad; hi += pad; if (lo < 0 && Math.min(...valid.map((p) => p.v)) >= 0) lo = 0; }
    const ticks = fixedY ? niceTicks(lo, hi, 4) : niceTicks(lo, hi, 4);
    lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);

    const [t0, t1] = domain;
    const X = (t) => M.l + ((t - t0) / (t1 - t0 || 1)) * iw;
    const Y = (v) => M.t + (1 - (v - lo) / (hi - lo || 1)) * ih;
    geo = { X, Y, t0, t1, iw };

    for (const tk of ticks) {
      svg += `<line class="gl" x1="${M.l}" x2="${w - M.r}" y1="${Y(tk)}" y2="${Y(tk)}"/>`;
      svg += `<text class="ax" x="${M.l - 6}" y="${Y(tk) + 4}" text-anchor="end">${fmt(tk, tk % 1 === 0 ? 0 : 1)}</text>`;
    }
    svg += `<line class="base" x1="${M.l}" x2="${w - M.r}" y1="${M.t + ih}" y2="${M.t + ih}"/>`;

    const span = t1 - t0;
    const nx = Math.max(2, Math.min(6, Math.floor(iw / 90)));
    for (let i = 0; i <= nx; i++) {
      const t = t0 + (span * i) / nx;
      const txt = span <= 2 * 86400e3 ? fmtTime(t) : fmtDay(t);
      const anchor = i === 0 ? "start" : i === nx ? "end" : "middle";
      svg += `<text class="ax" x="${X(t)}" y="${h - 6}" text-anchor="${anchor}">${txt}</text>`;
    }

    for (const th of thresholds) {
      if (th.v < lo || th.v > hi) continue;
      const tone = th.tone === "bad" ? "var(--bad)" : "var(--warn)";
      svg += `<line x1="${M.l}" x2="${w - M.r}" y1="${Y(th.v)}" y2="${Y(th.v)}" stroke="${tone}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      svg += `<text class="ax" x="${w - M.r - 2}" y="${Y(th.v) - 4}" text-anchor="end" fill="${tone}" style="paint-order:stroke;stroke:var(--surface);stroke-width:3px">${esc(th.label)}</text>`;
    }

    // Pecah menjadi segmen di tiap celah data.
    const gap = Math.max(medianDt() * 4, 30_000);
    const segs = [];
    let cur = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (!isNum(p.v)) { if (cur.length) segs.push(cur); cur = []; continue; }
      if (cur.length && p.t - cur[cur.length - 1].t > gap) { segs.push(cur); cur = []; }
      cur.push(p);
    }
    if (cur.length) segs.push(cur);

    for (const s of segs) {
      if (s.length === 1) {
        svg += `<circle cx="${X(s[0].t)}" cy="${Y(s[0].v)}" r="3" fill="${color}"/>`;
        continue;
      }
      const d = s.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join("");
      if (area) {
        svg += `<path d="${d}L${X(s[s.length - 1].t).toFixed(1)} ${M.t + ih}L${X(s[0].t).toFixed(1)} ${M.t + ih}Z" fill="${color}" opacity=".12"/>`;
      }
      svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    }

    svg += `<g class="cur" style="display:none"><line class="cursor" y1="${M.t}" y2="${M.t + ih}"/><circle r="4.5" fill="${color}" stroke="var(--surface)" stroke-width="2"/></g></svg>`;
    el.innerHTML = svg + `<div class="tip" style="display:none"></div>`;
    placeCursor();
  }

  function placeCursor() {
    const g = el.querySelector(".cur");
    const tip = el.querySelector(".tip");
    if (!g || !geo) return;
    if (cursorT === null) { g.style.display = "none"; tip.style.display = "none"; return; }
    const valid = points.filter((p) => isNum(p.v));
    const i = nearestIndex(valid, cursorT);
    if (i < 0) return;
    const p = valid[i];
    if (Math.abs(p.t - cursorT) > Math.max(medianDt() * 4, 30_000) * 2) { g.style.display = "none"; tip.style.display = "none"; return; }
    const x = geo.X(p.t), y = geo.Y(p.v);
    g.style.display = "";
    g.querySelector("line").setAttribute("x1", x);
    g.querySelector("line").setAttribute("x2", x);
    const c = g.querySelector("circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y);
    tip.style.display = "";
    tip.style.left = `${clamp(x, 50, w - 50)}px`;
    tip.style.top = `${Math.max(y - 10, 22)}px`;
    tip.textContent = `${fmt(p.v, digits)}${unit ? " " + unit : ""} · ${fmtFull(p.t)}`;
  }

  function tFromEvent(e) {
    const r = el.getBoundingClientRect();
    const x = clamp(e.clientX - r.left, M.l, r.width - M.r);
    return domain[0] + ((x - M.l) / (r.width - M.l - M.r)) * (domain[1] - domain[0]);
  }
  el.addEventListener("pointermove", (e) => { if (onHover && geo) onHover(tFromEvent(e)); });
  el.addEventListener("pointerleave", () => onHover && onHover(null));
  el.addEventListener("pointercancel", () => onHover && onHover(null));
  el.addEventListener("keydown", (e) => {
    if (!onHover || !points.length) return;
    const valid = points.filter((p) => isNum(p.v));
    if (e.key === "Escape") { onHover(null); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    let i = cursorT === null ? valid.length - 1 : nearestIndex(valid, cursorT);
    if (e.key === "ArrowLeft") i -= 1;
    if (e.key === "ArrowRight") i += 1;
    if (e.key === "Home") i = 0;
    if (e.key === "End") i = valid.length - 1;
    onHover(valid[clamp(i, 0, valid.length - 1)].t);
  });

  return {
    setData(pts, t0, t1) { points = pts; domain = [t0, t1]; draw(); },
    setCursor(t) { cursorT = t; placeCursor(); },
    destroy() { ro.disconnect(); },
  };
}
