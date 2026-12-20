import { Link } from "react-router"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Reservoir } from "@/components/reservoir"
import { DayStrip } from "@/components/day-strip"
import { MetricChart } from "@/components/metric-chart"
import { Mascot, moodOf } from "@/components/mascot"
import { ToneIcon } from "@/components/status"
import { useDash } from "@/lib/dashboard"
import { buildModel, isPhBad, isTurbBad, levelState, pctOf, toneClass, type Tone } from "@/lib/model"
import { fmt, isNum, nearestIndex } from "@/lib/util"
import type { Reading } from "@/lib/types"
import { cn } from "@/lib/utils"

type RowProps = { label: string; value: string; rows: Reading[]; field: keyof Reading; unit?: string; digits?: number; safe?: { lo?: number; hi?: number }; hoverT: number | null; tone?: Tone; note?: string }

// Nilai sekarang di atas, grafik riwayat di bawahnya. Pita hijau = rentang aman,
// segmen merah = di luar batas, titik terendah/tertinggi diberi label.
function Row({ label, value, rows, field, unit, digits, safe, hoverT, tone, note }: RowProps) {
  return (
    <Link to="/app/riwayat" aria-label={`${label}: ${value}${tone && note ? `, ${note}` : ""}. Buka riwayat`} className="group/row -mx-2 block rounded-lg px-2 py-2.5 transition-colors hover:bg-accent">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">{label}</span>
        <span className="text-right text-[13px] font-[510] tabular-nums">{value}</span>
      </span>
      {tone && note && <span className={cn("mt-0.5 flex items-center gap-1.5 text-xs", toneClass[tone])}><ToneIcon tone={tone} className="size-3" />{note}</span>}
      <div className="mt-1.5"><MetricChart rows={rows} field={field} label={label} unit={unit} digits={digits} safe={safe} hoverT={hoverT} /></div>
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
      <Card className={ENTER} data-tour="reservoir">
        <CardContent className="grid gap-3">
          <div className="overflow-hidden rounded-lg">
            <Reservoir m={m} />
          </div>
          <div className="grid gap-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="try" className="font-medium">Coba: geser tinggi air</label>
              <output className="text-right font-semibold tabular-nums text-foreground">
                {tryPct !== null ? `${fmt((tryPct / 100) * cfg.reservoir_height_cm, 0)} cm (contoh)` : "data langsung"}
              </output>
            </div>
            <Slider id="try" min={0} max={100} step={1} value={[sliderVal]} onValueChange={(v) => setTryPct(Array.isArray(v) ? v[0] : v)} aria-label="Contoh tinggi air" />
            <div className="flex min-h-8 items-center justify-between gap-2 text-xs">
              {tryPct !== null
                ? <><span>Contoh saja, data asli tidak berubah.</span><Button size="sm" variant="outline" onClick={() => setTryPct(null)}>Pakai data langsung</Button></>
                : <span>Geser untuk melihat waduk saat kosong atau meluap.</span>}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className={ENTER} style={{ animationDelay: "70ms" }} data-tour="status">
        <CardContent className="relative grid gap-1">
          <Mascot mood={moodOf(m, st)} level={p ?? 0} className="absolute right-2 -top-2 w-36" />
          <p className="text-sm font-medium text-muted-foreground">Isi waduk</p>
          <p className="text-6xl font-[590] leading-none tracking-[-0.04em] tabular-nums" aria-live="polite">{p === null ? "—" : `${fmt(p, 0)}%`}</p>
          <p className="text-muted-foreground tabular-nums">
            {isNum(m.waterCm) ? `${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} cm` : "Menunggu data dari perangkat"}
          </p>
          <p className={cn("mb-3 mt-2 flex items-start gap-1.5 pr-28 font-semibold leading-snug", toneClass[st.tone])}>
            <ToneIcon tone={st.tone} className="mt-0.5 size-[18px] shrink-0" />
            {st.text}
          </p>
          <div className="border-t pt-1.5" data-tour="metrics">
            <Row rows={rows} hoverT={hoverT} field="ph" label="pH" digits={2} safe={{ lo: m.phMin, hi: m.phMax }} value={isNum(m.ph) ? fmt(m.ph, 2) : "—"} tone={isNum(m.ph) ? (phBad ? "bad" : "ok") : undefined} note={phBad ? `Di luar ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}` : `Aman ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}`} />
            <Row rows={rows} hoverT={hoverT} field="turb" label="Kekeruhan" unit="NTU" digits={0} safe={{ hi: m.turbMax }} value={isNum(m.ntu) ? `${fmt(m.ntu, 0)} NTU` : "—"} tone={isNum(m.ntu) ? (tbBad ? "bad" : "ok") : undefined} note={tbBad ? `Di atas ${fmt(m.turbMax, 0)} NTU` : `Jernih (batas ${fmt(m.turbMax, 0)} NTU)`} />
            <Row rows={rows} hoverT={hoverT} field="flow" label="Debit" unit="L/menit" value={isNum(m.flow) ? `${fmt(m.flow, 1)} L/menit` : "—"} />
            <Row rows={rows} hoverT={hoverT} field="temp" label="Suhu" unit="°C" value={isNum(r?.temp) ? `${fmt(r.temp, 1)} °C` : "—"} />
            <Row rows={rows} hoverT={hoverT} field="rh" label="Kelembapan" unit="%" digits={0} value={isNum(r?.rh) ? `${fmt(r.rh, 0)} %` : "—"} />
          </div>
        </CardContent>
      </Card>
    </div>
    <div className={ENTER} style={{ animationDelay: "140ms" }} data-tour="replay"><DayStrip /></div>
    </div>
  )
}
