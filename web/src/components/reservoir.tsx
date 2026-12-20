import { useId, useMemo } from "react"
import { clamp, fmt, isNum } from "@/lib/util"
import "./reservoir.css"

export type ReservoirModel = {
  pct: number | null
  waterCm: number | null
  reservoirCm: number
  lowCm: number
  highCm: number
  distanceCm: number | null
  ntu: number | null
  ph: number | null
  phMin: number
  phMax: number
  turbMax: number
  flow: number | null
  online: boolean
}

const FLOOR = 300
const TOP = 60
const H = FLOOR - TOP
const BANK_X0 = 70
const BANK_X1 = 150
const DAM_X = 470
const PARTICLES = 20

const particles = Array.from({ length: PARTICLES }, (_, i) => ({
  x: 190 + ((i * 97) % 260),
  y: 25 + ((i * 53) % 210),
  r: 1.6 + (i % 3) * 0.7,
  d: -((i * 0.9) % 7),
}))

function wavePath(amp: number, len: number, y = 0) {
  let d = `M0 ${y}`
  for (let x = 0; x < 900; x += len) d += ` q${len / 4} ${-amp} ${len / 2} 0 t${len / 2} 0`
  return d + " V300 H0 Z"
}
const WAVE1 = wavePath(4, 80)
const WAVE2 = wavePath(5, 80, 2)

export function Reservoir({ m }: { m: ReservoirModel }) {
  const clipId = useId().replace(/:/g, "")
  const pct = isNum(m.pct) ? clamp(m.pct, 0, 1) : 0
  const y = FLOOR - pct * H
  const t = clamp((isNum(m.ntu) ? m.ntu : 0) / 100, 0, 1)
  const mix = Math.round(t * 70)
  const visible = Math.round(t * PARTICLES)
  const yLow = FLOOR - (m.lowCm / m.reservoirCm) * H
  const yHigh = FLOOR - (m.highCm / m.reservoirCm) * H
  const isLow = isNum(m.waterCm) && m.waterCm <= m.lowCm
  const over = pct >= 0.99
  const flow = isNum(m.flow) ? m.flow : 0
  const flowing = flow > 0.05 && m.online

  const phBad = isNum(m.ph) && (m.ph < m.phMin || m.ph > m.phMax)
  const tbBad = isNum(m.ntu) && m.ntu > m.turbMax
  const probeY = (depth: number) => Math.max(Math.min(FLOOR - 12, Math.max(y + 36, 70) + depth), 60)
  const phY = probeY(0)
  const tbY = probeY(18)

  const label = useMemo(
    () =>
      `Penampang waduk. Isi ${fmt(pct * 100, 0)} persen, ${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} sentimeter.` +
      `${isLow ? " Air rendah." : ""}${over ? " Air meluap." : ""}${m.online ? "" : " Perangkat offline."}`,
    [pct, m.waterCm, m.reservoirCm, isLow, over, m.online],
  )

  const fill = `color-mix(in srgb, var(--rv-silt) ${mix}%, var(--rv-water))`
  const fill2 = `color-mix(in srgb, var(--rv-silt) ${mix}%, var(--rv-water-deep))`

  return (
    <div className={m.online ? "" : "rv-offline"}>
      <svg viewBox="0 0 640 360" role="img" aria-label={label} className="block h-auto w-full">
        <defs>
          <linearGradient id={`${clipId}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></linearGradient>
          <clipPath id={clipId}>
            <polygon points={`${BANK_X0},${TOP} ${DAM_X},${TOP} ${DAM_X},${FLOOR} ${BANK_X1},${FLOOR}`} />
          </clipPath>
        </defs>
        <rect x="0" y="0" width="640" height="360" fill="var(--rv-sky)" />

        <g clipPath={`url(#${clipId})`}>
          <g className="rv-water" style={{ transform: `translateY(${y}px)` }}>
            <rect x="0" y="0" width="640" height="320" style={{ fill }} />
            <rect x="0" y="8" width="640" height="250" fill={`url(#${clipId}d)`} />
            <g>
              {particles.map((p, i) => (
                <circle key={i} className="rv-particle" cx={p.x} cy={p.y} r={p.r} fill="var(--rv-earth-dark)" opacity={i < visible ? 0.55 : 0} style={{ animationDelay: `${p.d}s` }} />
              ))}
            </g>
            <path className="rv-wave2" d={WAVE2} transform="translate(-40 0)" style={{ fill: fill2 }} />
            <path className="rv-wave" d={WAVE1} style={{ fill }} />
          </g>
        </g>

        <polygon points={`0,${TOP + 6} ${BANK_X0},${TOP} ${BANK_X1},${FLOOR} 0,${FLOOR}`} fill="var(--rv-earth)" />
        <rect x="0" y={FLOOR} width="640" height="60" fill="var(--rv-earth-dark)" />
        <polygon points={`${DAM_X},54 534,54 580,${FLOOR} ${DAM_X},${FLOOR}`} fill="var(--rv-earth)" />
        <polygon points={`534,54 540,54 586,${FLOOR} 580,${FLOOR}`} fill="var(--rv-earth-dark)" opacity=".5" />
        <path
          d="M175 306 l16 14 l-8 10 l14 12 M240 306 l-10 16 l14 8 l-6 14 M310 306 l12 15 l-10 9 l12 14 M385 306 l-12 14 l10 10 l-8 13 M440 306 l10 16 l-8 12"
          stroke="var(--rv-crack)" strokeWidth="2.5" fill="none" strokeLinecap="round" style={{ opacity: isLow ? 1 : 0, transition: "opacity .8s" }}
        />

        <path d={`M${DAM_X} 282 H640`} stroke="var(--rv-ink2)" strokeWidth="12" fill="none" opacity=".55" />
        <path
          className="rv-flow" d={`M${DAM_X} 282 H640`} stroke="var(--rv-water)" strokeWidth="5" fill="none"
          opacity={flowing ? 1 : 0} style={{ animationDuration: `${clamp(5 / Math.max(flow, 0.3), 0.3, 2.5)}s`, animationPlayState: flowing ? "running" : "paused" }}
        />
        <path className="rv-spill" d={`M520 54 C540 80 560 150 570 ${FLOOR - 4}`} stroke="var(--rv-water)" strokeWidth="5" fill="none" opacity={over ? 1 : 0} />

        <line x1={BANK_X0} x2={DAM_X} y1={yLow} y2={yLow} stroke="var(--rv-bad)" strokeWidth="1.5" strokeDasharray="5 4" />
        <text className="rv-label" x={BANK_X1 + 12} y={yLow - 5}>Batas rendah {fmt(m.lowCm, 0)} cm</text>
        <line x1={BANK_X0} x2={DAM_X} y1={yHigh} y2={yHigh} stroke="var(--rv-warn)" strokeWidth="1.5" strokeDasharray="5 4" />
        <text className="rv-label" x={BANK_X0 + 30} y={yHigh + 14}>Batas tinggi {fmt(m.highCm, 0)} cm</text>

        <g>
          <line x1={DAM_X} y1="30" x2="300" y2="30" stroke="var(--rv-ink2)" strokeWidth="3" />
          <rect x="288" y="24" width="24" height="14" rx="3" fill="var(--rv-ink)"><title>Sensor jarak ultrasonik</title></rect>
          <line className="rv-beam" x1="300" y1="38" x2="300" y2={Math.max(y, 40)} stroke="var(--rv-ink2)" strokeWidth="1.5" />
          {isNum(m.distanceCm) && <text className="rv-label" x="308" y="52">jarak {fmt(m.distanceCm, 0)} cm</text>}
        </g>
        <g>
          <line x1="215" y1="30" x2="215" y2={phY} stroke="var(--rv-ink2)" strokeWidth="2" />
          <circle cx="215" cy={phY} r="5.5" fill={phBad ? "var(--rv-bad)" : "var(--rv-ok)"} stroke="var(--card)" strokeWidth="2">
            <title>{isNum(m.ph) ? `pH ${fmt(m.ph, 2)}${phBad ? " (di luar rentang aman)" : ""}` : "pH belum ada data"}</title>
          </circle>
          <line x1="395" y1="30" x2="395" y2={tbY} stroke="var(--rv-ink2)" strokeWidth="2" />
          <circle cx="395" cy={tbY} r="5.5" fill={tbBad ? "var(--rv-bad)" : "var(--rv-ok)"} stroke="var(--card)" strokeWidth="2">
            <title>{isNum(m.ntu) ? `Kekeruhan ${fmt(m.ntu, 0)} NTU${tbBad ? " (di atas batas)" : ""}` : "Kekeruhan belum ada data"}</title>
          </circle>
        </g>
        <text className="rv-label" x="215" y="22" textAnchor="middle">pH</text>
        <text className="rv-label" x="395" y="22" textAnchor="middle">Kekeruhan</text>

        {isNum(m.flow) && <text className="rv-label-strong" x="560" y="268" textAnchor="middle">{fmt(flow, 1)} L/menit</text>}
        {over && <text className="rv-label-strong" x="632" y="130" textAnchor="end" fill="var(--rv-water-deep)">Meluap</text>}
      </svg>
    </div>
  )
}
