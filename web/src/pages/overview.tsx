import { Link } from "react-router"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Reservoir } from "@/components/reservoir"
import { DayStrip } from "@/components/day-strip"
import { Mascot, moodOf } from "@/components/mascot"
import { ToneIcon } from "@/components/status"
import { useDash } from "@/lib/dashboard"
import { buildModel, isPhBad, isTurbBad, levelState, pctOf, toneClass, type Tone } from "@/lib/model"
import { fmt, isNum, nearestIndex } from "@/lib/util"
import type { Reading } from "@/lib/types"
import { cn } from "@/lib/utils"

// Garis kecil 24 jam terakhir; warnanya mengikuti status, bukan hiasan.
function Spark({ rows, field, bad }: { rows: Reading[]; field: keyof Reading; bad?: boolean }) {
  const pts = rows.filter((_, i) => i % Math.max(1, Math.ceil(rows.length / 60)) === 0).map((r) => r[field]).filter(isNum)
  if (pts.length < 2) return <span />
  const lo = Math.min(...pts), span = Math.max(...pts) - lo || 1
  const d = pts.map((v, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * 80).toFixed(1)} ${(20 - ((v - lo) / span) * 18).toFixed(1)}`).join("")
  return <svg viewBox="0 0 80 22" className="h-[22px] w-20" aria-hidden="true"><path d={d} fill="none" stroke={bad ? "var(--eco-bad)" : "var(--muted-foreground)"} strokeWidth="1.5" strokeLinejoin="round" /></svg>
}

function Row({ label, value, rows, field, tone, note, children }: { label: string; value: string; rows: Reading[]; field: keyof Reading; tone?: Tone; note?: string; children?: React.ReactNode }) {
  return (
    <Link to="/app/riwayat" aria-label={`${label}: ${value}${tone && note ? `, ${note}` : ""}. Buka riwayat`} className="group/row -mx-2 block rounded-lg px-2 py-2.5 transition-colors hover:bg-accent">
      <span className="grid grid-cols-[1fr_auto_6.5rem] items-center gap-3">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <Spark rows={rows} field={field} bad={tone === "bad"} />
        <span className="text-right text-[13px] font-[510] tabular-nums">{value}</span>
      </span>
      {tone && note && <span className={cn("mt-0.5 flex items-center gap-1.5 text-xs", toneClass[tone])}><ToneIcon tone={tone} className="size-3" />{note}</span>}
      {children}
    </Link>
  )
}

const ENTER = "animate-in duration-500 fade-in-0 slide-in-from-bottom-3 fill-mode-backwards"

export function OverviewPage() {
  const { cfg, latest, rows, hoverT, online, tryPct, setTryPct } = useDash()
  const hist = hoverT !== null && rows.length ? rows[nearestIndex(rows, hoverT)] : null
  const r = hist ?? latest
  const m = buildModel(cfg, r, tryPct, hist ? true : online)
  const st = levelState(m, !!hist)
  const p = pctOf(m)
  const phBad = isPhBad(m)
  const tbBad = isTurbBad(m)
  const sliderVal = tryPct ?? Math.round(((latest?.water ?? 0) / cfg.reservoir_height_cm) * 100)

  return (
    <div className="grid gap-4">
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
      <Card className={ENTER}>
        <CardContent className="grid gap-3">
          <div className="overflow-hidden rounded-lg">
            <Reservoir m={m} />
          </div>
          <div className="grid gap-2 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="try" className="font-medium">Coba: geser tinggi air</label>
              <div className="flex items-center gap-2">
                <output className="text-right font-semibold tabular-nums text-foreground">
                  {tryPct !== null ? `${fmt((tryPct / 100) * cfg.reservoir_height_cm, 0)} cm (contoh)` : "data langsung"}
                </output>
                {tryPct !== null && <Button size="sm" variant="outline" onClick={() => setTryPct(null)}>Pakai data langsung</Button>}
              </div>
            </div>
            <Slider id="try" min={0} max={100} step={1} value={[sliderVal]} onValueChange={(v) => setTryPct(Array.isArray(v) ? v[0] : v)} aria-label="Contoh tinggi air" />
          </div>
        </CardContent>
      </Card>

      <Card className={ENTER} style={{ animationDelay: "70ms" }}>
        <CardContent className="relative grid gap-1">
          <Mascot mood={moodOf(m, st)} level={p ?? 0} className="absolute right-2 -top-2 w-36" />
          <p className="text-sm font-medium text-muted-foreground">Isi waduk</p>
          <p className="text-6xl font-[590] leading-none tracking-[-0.04em] tabular-nums" aria-live="polite">{p === null ? "—" : `${fmt(p, 0)}%`}</p>
          <p className="text-muted-foreground tabular-nums">
            {isNum(m.waterCm) ? `${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} cm` : "Menunggu data dari perangkat"}
          </p>
          <p className={cn("mb-3 mt-2 flex items-center gap-1.5 font-semibold", toneClass[st.tone])}>
            <ToneIcon tone={st.tone} className="size-[18px]" />
            {st.text}
          </p>
          <div className="border-t pt-1.5">
            <Row rows={rows} field="ph" label="pH" value={isNum(m.ph) ? fmt(m.ph, 2) : "—"} tone={isNum(m.ph) ? (phBad ? "bad" : "ok") : undefined} note={phBad ? `Di luar ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}` : `Aman ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}`}>
              <div className="relative mt-2 h-1.5 rounded-full bg-muted" aria-hidden="true">
                <div className="absolute inset-y-0 rounded-full bg-[var(--eco-ok)]/50" style={{ left: `${(m.phMin / 14) * 100}%`, width: `${((m.phMax - m.phMin) / 14) * 100}%` }} />
                {isNum(m.ph) && <div className="absolute -top-[3px] h-3 w-1 -translate-x-1/2 rounded bg-foreground transition-[left] duration-500" style={{ left: `${Math.min(Math.max(m.ph / 14, 0), 1) * 100}%` }} />}
              </div>
            </Row>
            <Row rows={rows} field="turb" label="Kekeruhan" value={isNum(m.ntu) ? `${fmt(m.ntu, 0)} NTU` : "—"} tone={isNum(m.ntu) ? (tbBad ? "bad" : "ok") : undefined} note={tbBad ? `Di atas ${fmt(m.turbMax, 0)} NTU` : "Jernih"} />
            <Row rows={rows} field="flow" label="Debit" value={isNum(m.flow) ? `${fmt(m.flow, 1)} L/menit` : "—"} />
            <Row rows={rows} field="temp" label="Suhu" value={isNum(r?.temp) ? `${fmt(r.temp, 1)} °C` : "—"} />
            <Row rows={rows} field="rh" label="Kelembapan" value={isNum(r?.rh) ? `${fmt(r.rh, 0)} %` : "—"} />
          </div>
        </CardContent>
      </Card>
    </div>
    <div className={ENTER} style={{ animationDelay: "140ms" }}><DayStrip /></div>
    </div>
  )
}
