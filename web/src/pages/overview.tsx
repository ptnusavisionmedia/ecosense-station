import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Reservoir } from "@/components/reservoir"
import { Mascot, moodOf } from "@/components/mascot"
import { ToneIcon } from "@/components/status"
import { useDash } from "@/lib/dashboard"
import { buildModel, isPhBad, isTurbBad, levelState, pctOf, toneClass, type Tone } from "@/lib/model"
import { fmt, isNum, nearestIndex } from "@/lib/util"
import { cn } from "@/lib/utils"

function Row({ label, value, tone, note, children }: { label: string; value: string; tone?: Tone; note?: string; children?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 border-b py-2.5 last:border-b-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
      {tone && note && (
        <p className={cn("col-span-2 flex items-center gap-1.5 text-xs font-semibold", toneClass[tone])}>
          <ToneIcon tone={tone} className="size-3.5" />
          {note}
        </p>
      )}
      {children}
    </div>
  )
}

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
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
      <Card>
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

      <Card>
        <CardContent className="relative grid gap-1">
          <Mascot mood={moodOf(m, st)} level={p ?? 0} className="absolute right-2 -top-2 w-36" />
          <p className="text-sm font-medium text-muted-foreground">Isi waduk</p>
          <p className="text-6xl font-bold leading-none tracking-tight tabular-nums" aria-live="polite">{p === null ? "—" : `${fmt(p, 0)}%`}</p>
          <p className="text-muted-foreground tabular-nums">
            {isNum(m.waterCm) ? `${fmt(m.waterCm, 1)} dari ${fmt(m.reservoirCm, 0)} cm` : "Menunggu data dari perangkat"}
          </p>
          <p className={cn("mb-3 mt-2 flex items-center gap-1.5 font-semibold", toneClass[st.tone])}>
            <ToneIcon tone={st.tone} className="size-[18px]" />
            {st.text}
          </p>
          <dl className="border-t">
            <Row label="pH" value={isNum(m.ph) ? fmt(m.ph, 2) : "—"} tone={isNum(m.ph) ? (phBad ? "bad" : "ok") : undefined} note={phBad ? `Di luar ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}` : `Aman ${fmt(m.phMin, 1)}–${fmt(m.phMax, 1)}`}>
              <div className="relative col-span-2 mt-1 h-2.5 rounded-full bg-muted" aria-hidden="true">
                <div className="absolute inset-y-0 rounded-full bg-[var(--eco-ok)]/35" style={{ left: `${(m.phMin / 14) * 100}%`, width: `${((m.phMax - m.phMin) / 14) * 100}%` }} />
                {isNum(m.ph) && <div className="absolute -top-[3px] h-4 w-1 -translate-x-1/2 rounded bg-foreground transition-[left] duration-500" style={{ left: `${Math.min(Math.max(m.ph / 14, 0), 1) * 100}%` }} />}
              </div>
            </Row>
            <Row label="Kekeruhan" value={isNum(m.ntu) ? `${fmt(m.ntu, 0)} NTU` : "—"} tone={isNum(m.ntu) ? (tbBad ? "bad" : "ok") : undefined} note={tbBad ? `Di atas ${fmt(m.turbMax, 0)} NTU` : "Jernih"} />
            <Row label="Debit" value={isNum(m.flow) ? `${fmt(m.flow, 1)} L/menit` : "—"} />
            <Row label="Suhu" value={isNum(r?.temp) ? `${fmt(r.temp, 1)} °C` : "—"} />
            <Row label="Kelembapan" value={isNum(r?.rh) ? `${fmt(r.rh, 0)} %` : "—"} />
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
