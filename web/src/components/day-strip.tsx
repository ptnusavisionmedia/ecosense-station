import { useMemo, useRef } from "react"
import { clamp, fmt, fmtTime, isNum, nearestIndex } from "@/lib/util"
import { useDash } from "@/lib/dashboard"

const W = 1000, H = 120

// Tinggi air pada rentang terpilih. Geser kursor atau panah kiri/kanan untuk
// memutar ulang: waduk, Tirta, dan angka di atasnya mengikuti waktu itu.
export function DayStrip() {
  const { rows, cfg, hoverT, setHoverT } = useDash()
  const ref = useRef<HTMLDivElement>(null)
  const pts = useMemo(() => rows.filter((r) => isNum(r.water)), [rows])
  const t0 = pts[0]?.t ?? 0, span = (pts[pts.length - 1]?.t ?? 1) - t0 || 1
  const x = (t: number) => ((t - t0) / span) * W
  const y = (v: number) => H - clamp(v / cfg.reservoir_height_cm, 0, 1) * H
  const d = useMemo(() => {
    const gap = (span / Math.max(1, pts.length)) * 5
    return pts.map((p, i) => `${i && p.t - pts[i - 1].t < gap ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.water as number).toFixed(1)}`).join("")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, cfg.reservoir_height_cm])
  if (pts.length < 2) return null
  const at = hoverT === null ? null : pts[nearestIndex(pts, hoverT)]
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    setHoverT(t0 + clamp((e.clientX - r.left) / r.width, 0, 1) * span)
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setHoverT(null)
    const dir = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0
    if (!dir) return
    e.preventDefault()
    const i = at ? nearestIndex(pts, at.t) : pts.length - 1
    setHoverT(pts[clamp(i + dir * Math.max(1, Math.round(pts.length / 48)), 0, pts.length - 1)].t)
  }
  return (
    <section aria-label="Putar ulang tinggi air" className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3 text-[13px]">
        <h2 className="tracking-normal">Putar ulang tinggi air</h2>
        <p className="text-muted-foreground tabular-nums">{at ? `${fmtTime(at.t)}, ${fmt(at.water, 0)} cm` : "Arahkan kursor untuk melihat kondisi sebelumnya"}</p>
      </div>
      <div ref={ref} role="slider" tabIndex={0} aria-label="Waktu yang ditampilkan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at ? ((at.t - t0) / span) * 100 : 100)} aria-valuetext={at ? `${fmtTime(at.t)}, ${fmt(at.water, 0)} sentimeter` : "Sekarang"}
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHoverT(null)} onKeyDown={key} onBlur={() => setHoverT(null)}
        className="relative h-[120px] cursor-ew-resize touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="size-full overflow-visible" aria-hidden="true">
          {[cfg.low_water_cm, cfg.high_water_cm].map((v, i) => <line key={i} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke={i ? "var(--rv-warn)" : "var(--rv-bad)"} strokeDasharray="4 5" strokeOpacity=".7" vectorEffect="non-scaling-stroke" />)}
          <path d={d} fill="none" stroke="var(--rv-water)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {at && <>
          <span aria-hidden="true" className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: `${(x(at.t) / W) * 100}%` }} />
          <span aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-[var(--rv-water)]" style={{ left: `${(x(at.t) / W) * 100}%`, top: y(at.water as number) }} />
        </>}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums" aria-hidden="true">{[0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f}>{fmtTime(t0 + span * f)}</span>)}</div>
    </section>
  )
}
