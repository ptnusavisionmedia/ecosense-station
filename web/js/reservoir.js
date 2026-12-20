// Penampang waduk beranimasi (SVG). Semua gerakan berasal dari data:
// tinggi air, kekeruhan, debit, status offline, dan ambang batas.
import { clamp, fmt, isNum } from "./util.js";

const FLOOR = 300;   // y dasar (0%)
const TOP = 60;      // y 100%
const H = FLOOR - TOP;
const BANK_X0 = 70, BANK_X1 = 150, DAM_X = 470;
const PARTICLES = 20;

// Posisi tetap (deterministik) supaya tidak melompat saat render ulang.
const particles = Array.from({ length: PARTICLES }, (_, i) => ({
  x: 190 + ((i * 97) % 260),
  y: 25 + ((i * 53) % 210),
  r: 1.6 + (i % 3) * 0.7,
  d: -((i * 0.9) % 7),
}));

function wavePath(amp, len, y = 0) {
  // Gelombang berulang yang cukup lebar untuk digeser 160px tanpa celah.
  let d = `M0 ${y}`;
  for (let x = 0; x < 900; x += len) d += ` q${len / 4} ${-amp} ${len / 2} 0 t${len / 2} 0`;
  return d + ` V300 H0 Z`;
}

export function createReservoir(container) {
  const bankX = (y) => BANK_X0 + ((y - TOP) / H) * (BANK_X1 - BANK_X0);
  container.innerHTML = `
  <svg viewBox="0 0 640 360" role="img" aria-label="Penampang waduk" id="rvSvg">
    <defs>
      <clipPath id="rvBasin"><polygon points="${BANK_X0},${TOP} ${DAM_X},${TOP} ${DAM_X},${FLOOR} ${BANK_X1},${FLOOR}"/></clipPath>
    </defs>
    <rect class="rv-sky" x="0" y="0" width="640" height="360"/>

    <g clip-path="url(#rvBasin)">
      <rect x="0" y="0" width="640" height="${FLOOR}" fill="var(--sky)"/>
      <g class="rv-water" id="rvWater" style="transform:translateY(${FLOOR}px)">
        <rect id="rvBody" x="0" y="0" width="640" height="320"/>
        <g id="rvParticles">${particles.map((p, i) => `<circle class="rv-particle" data-i="${i}" cx="${p.x}" cy="${p.y}" r="${p.r}" fill="var(--earth-dark)" style="animation-delay:${p.d}s" opacity="0"/>`).join("")}</g>
        <path class="rv-wave2" id="rvWave2" d="${wavePath(5, 80, 2)}" transform="translate(-40 0)"/>
        <path class="rv-wave" id="rvWave" d="${wavePath(4, 80)}"/>
      </g>
    </g>

    <polygon class="rv-earth" points="0,${TOP + 6} ${BANK_X0},${TOP} ${BANK_X1},${FLOOR} 0,${FLOOR}"/>
    <rect class="rv-earth-dark" x="0" y="${FLOOR}" width="640" height="60"/>
    <polygon class="rv-earth" points="${DAM_X},54 534,54 580,${FLOOR} ${DAM_X},${FLOOR}"/>
    <polygon class="rv-earth-dark" points="534,54 540,54 586,${FLOOR} 580,${FLOOR}" opacity=".5"/>
    <path id="rvCracks" class="rv-crack" d="M175 306 l16 14 l-8 10 l14 12 M240 306 l-10 16 l14 8 l-6 14 M310 306 l12 15 l-10 9 l12 14 M385 306 l-12 14 l10 10 l-8 13 M440 306 l10 16 l-8 12""/>

    <!-- pipa keluar -->
    <path d="M${DAM_X} 282 H640" stroke="var(--ink-2)" stroke-width="12" stroke-linecap="butt" fill="none" opacity=".55"/>
    <path id="rvFlow" class="rv-flow" d="M${DAM_X} 282 H640" stroke="var(--water)" stroke-width="5" fill="none" style="animation-play-state:paused" opacity="0"/>
    <path id="rvSpill" class="rv-spill" d="M520 54 C540 80 560 150 570 ${FLOOR - 4}" stroke="var(--water)" stroke-width="5" fill="none" opacity="0"/>

    <!-- ambang batas -->
    <line id="rvLowLine" class="rv-thresh" stroke="var(--bad)" x1="${BANK_X0}" x2="${DAM_X}"/>
    <text id="rvLowText" class="rv-label" x="${BANK_X1 + 12}" text-anchor="start" style="paint-order:stroke;stroke:var(--surface);stroke-width:3px"></text>
    <line id="rvHighLine" class="rv-thresh" stroke="var(--warn)" x1="${BANK_X0}" x2="${DAM_X}"/>
    <text id="rvHighText" class="rv-label" x="${BANK_X0 + 30}" text-anchor="start" style="paint-order:stroke;stroke:var(--surface);stroke-width:3px"></text>

    <!-- sensor jarak (ultrasonik) di atas permukaan -->
    <g id="rvUltra">
      <line x1="${DAM_X}" y1="30" x2="300" y2="30" stroke="var(--ink-2)" stroke-width="3"/>
      <rect x="288" y="24" width="24" height="14" rx="3" fill="var(--ink)"><title>Sensor jarak ultrasonik</title></rect>
      <line id="rvBeam" class="rv-beam" x1="300" y1="38" x2="300" y2="${FLOOR}" stroke="var(--ink-2)" stroke-width="1.5"/>
      <text id="rvDist" class="rv-label" x="308" y="52"></text>
    </g>
    <!-- probe pH dan kekeruhan -->
    <g id="rvPh"><line id="rvPhLine" x1="215" y1="30" x2="215" y2="150" stroke="var(--ink-2)" stroke-width="2"/><circle id="rvPhTip" cx="215" cy="150" r="5.5" fill="var(--ok)" stroke="var(--surface)" stroke-width="2"><title></title></circle></g>
    <g id="rvTb"><line id="rvTbLine" x1="395" y1="30" x2="395" y2="150" stroke="var(--ink-2)" stroke-width="2"/><circle id="rvTbTip" cx="395" cy="150" r="5.5" fill="var(--ok)" stroke="var(--surface)" stroke-width="2"><title></title></circle></g>
    <text class="rv-label" x="215" y="22" text-anchor="middle">pH</text>
    <text class="rv-label" x="395" y="22" text-anchor="middle">Kekeruhan</text>

    <text id="rvFlowText" class="rv-label-strong" x="560" y="268" text-anchor="middle"></text>
    <text id="rvSpillText" class="rv-label-strong" x="632" y="130" text-anchor="end" fill="var(--water-deep)"></text>
  </svg>`;

  const $ = (id) => container.querySelector("#" + id);
  const el = {
    svg: $("rvSvg"), water: $("rvWater"), body: $("rvBody"), wave: $("rvWave"), wave2: $("rvWave2"),
    parts: [...container.querySelectorAll(".rv-particle")], cracks: $("rvCracks"),
    flow: $("rvFlow"), spill: $("rvSpill"), spillText: $("rvSpillText"), flowText: $("rvFlowText"),
    lowLine: $("rvLowLine"), lowText: $("rvLowText"), highLine: $("rvHighLine"), highText: $("rvHighText"),
    beam: $("rvBeam"), dist: $("rvDist"),
    phLine: $("rvPhLine"), phTip: $("rvPhTip"), tbLine: $("rvTbLine"), tbTip: $("rvTbTip"),
  };

  // m: {pct, waterCm, reservoirCm, lowCm, highCm, distanceCm, ntu, ph, phMin, phMax, turbMax, flow, online}
  function render(m) {
    const pct = isNum(m.pct) ? clamp(m.pct, 0, 1) : 0;
    const y = FLOOR - pct * H;
    el.water.style.transform = `translateY(${y}px)`;

    const ntu = isNum(m.ntu) ? m.ntu : 0;
    const t = clamp(ntu / 100, 0, 1);
    const fill = `color-mix(in srgb, var(--silt) ${Math.round(t * 70)}%, var(--water))`;
    el.body.style.fill = fill; el.wave.style.fill = fill;
    el.wave2.style.fill = `color-mix(in srgb, var(--silt) ${Math.round(t * 70)}%, var(--water-deep))`;
    const visible = Math.round(t * PARTICLES);
    el.parts.forEach((p, i) => p.setAttribute("opacity", i < visible ? ".55" : "0"));

    const low = m.lowCm / m.reservoirCm, high = m.highCm / m.reservoirCm;
    const yLow = FLOOR - low * H, yHigh = FLOOR - high * H;
    for (const [line, text, yy, label, dy] of [[el.lowLine, el.lowText, yLow, `Batas rendah ${fmt(m.lowCm, 0)} cm`, -5], [el.highLine, el.highText, yHigh, `Batas tinggi ${fmt(m.highCm, 0)} cm`, 14]]) {
      line.setAttribute("y1", yy); line.setAttribute("y2", yy);
      text.setAttribute("y", yy + dy); text.textContent = label;
    }

    const isLow = isNum(m.waterCm) && m.waterCm <= m.lowCm;
    container.classList.toggle("is-low", isLow);
    container.classList.toggle("offline", !m.online);

    // jarak sensor ke permukaan
    el.beam.setAttribute("y2", Math.max(y, 40));
    el.dist.textContent = isNum(m.distanceCm) ? `jarak ${fmt(m.distanceCm, 0)} cm` : "";

    const probe = (line, tip, depth, bad, msg) => {
      const py = Math.min(FLOOR - 12, Math.max(y + 36, 70) + depth);
      const yy = Math.max(py, 60);
      line.setAttribute("y2", yy); tip.setAttribute("cy", yy);
      tip.style.fill = bad ? "var(--bad)" : "var(--ok)";
      tip.querySelector("title").textContent = msg;
    };
    const phBad = isNum(m.ph) && (m.ph < m.phMin || m.ph > m.phMax);
    probe(el.phLine, el.phTip, 0, phBad, isNum(m.ph) ? `pH ${fmt(m.ph, 2)}${phBad ? " (di luar rentang aman)" : ""}` : "pH belum ada data");
    const tbBad = isNum(m.ntu) && m.ntu > m.turbMax;
    probe(el.tbLine, el.tbTip, 18, tbBad, isNum(m.ntu) ? `Kekeruhan ${fmt(m.ntu, 0)} NTU${tbBad ? " (di atas batas)" : ""}` : "Kekeruhan belum ada data");

    // debit
    const flow = isNum(m.flow) ? m.flow : 0;
    const flowing = flow > 0.05 && m.online;
    el.flow.setAttribute("opacity", flowing ? "1" : "0");
    el.flow.style.animationPlayState = flowing && !container.classList.contains("offline") ? "running" : "paused";
    el.flow.style.animationDuration = `${clamp(5 / Math.max(flow, 0.3), 0.3, 2.5)}s`;
    el.flowText.textContent = isNum(m.flow) ? `${fmt(flow, 1)} L/menit` : "";

    // meluap
    const over = pct >= 0.99;
    el.spill.setAttribute("opacity", over ? "1" : "0");
    el.spillText.textContent = over ? "Meluap" : "";
    el.cracks.style.opacity = isLow ? "1" : "0";

    el.svg.setAttribute("aria-label",
      `Penampang waduk. Isi ${fmt(pct * 100, 0)} persen, ${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} sentimeter.` +
      `${isLow ? " Air rendah." : ""}${over ? " Air meluap." : ""}${m.online ? "" : " Perangkat offline."}`);
  }
  return { render };
}
