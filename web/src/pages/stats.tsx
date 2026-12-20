import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DailyChart, type DailySeries } from "@/components/daily-chart"
import { useAuth } from "@/lib/auth"
import { fmt, isNum } from "@/lib/util"
import type { DayStat } from "@/lib/types"

const wavg = (days: DayStat[], f: (d: DayStat) => number | null) => {
  let s = 0, n = 0
  for (const d of days) { const v = f(d); if (isNum(v)) { s += v * d.n; n += d.n } }
  return n ? s / n : null
}

const WATER: DailySeries[] = [{ name: "Rata-rata", type: "line", color: ["#1f7bb6", "#3b9bd6"], get: (d) => d.waterAvg, band: { lo: (d) => d.waterMin, hi: (d) => d.waterMax } }]
const PH: DailySeries[] = [{ name: "Rata-rata", type: "line", color: ["#6a4ce2", "#9887ef"], get: (d) => d.phAvg, band: { lo: (d) => d.phMin, hi: (d) => d.phMax } }]
const TURB: DailySeries[] = [{ name: "Rata-rata", type: "line", color: ["#d9602b", "#f0834f"], get: (d) => d.turbAvg }, { name: "Tertinggi", type: "line", color: ["#a8431b", "#f7a77f"], get: (d) => d.turbMax }]
const USAGE: DailySeries[] = [{ name: "Pemakaian", type: "bar", color: ["#00997a", "#19c2a0"], get: (d) => d.usageL }]
const ALARM: DailySeries[] = [{ name: "Peringatan", type: "bar", color: ["#b3261e", "#ff8a80"], get: (d) => d.alarmCount }]

export function StatsPage() {
  const { src, role } = useAuth()
  const [all, setAll] = useState<DayStat[] | null>(null)
  const [err, setErr] = useState("")
  const [range, setRange] = useState("30")
  const [table, setTable] = useState(false)

  useEffect(() => {
    if (!src) return
    let dead = false
    src.getPublicStats(90).then((r) => !dead && setAll(r)).catch((e) => !dead && setErr(e.message))
    return () => { dead = true }
  }, [src, role])

  const days = useMemo(() => (all ?? []).slice(-Number(range)), [all, range])
  const reservoir = days.find((d) => isNum(d.reservoirCm))?.reservoirCm ?? null
  const fillAvg = reservoir ? wavg(days, (d) => d.waterAvg) : null
  const usage = days.reduce((s, d) => s + (d.usageL ?? 0), 0)
  const alarms = days.reduce((s, d) => s + d.alarmCount, 0)
  const ph = wavg(days, (d) => d.phAvg)

  const kpis = [
    { label: "Total pemakaian air", value: `${fmt(usage, usage < 100 ? 1 : 0)} L` },
    { label: "Rata-rata isi waduk", value: fillAvg !== null && reservoir ? `${fmt((fillAvg / reservoir) * 100, 0)}%` : "—" },
    { label: "Peringatan", value: String(alarms) },
    { label: "Rata-rata pH", value: fmt(ph, 2) },
  ]

  if (err) return <p role="alert" className="text-[var(--eco-bad)]">Gagal memuat statistik: {err}</p>

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Ringkasan per hari (WIB). Nilai terkini dan data per menit hanya untuk akun terdaftar.</p>
        <ToggleGroup variant="outline" value={[range]} onValueChange={(v) => v[0] && setRange(v[0])} aria-label="Rentang statistik">
          {[["7", "7 hari"], ["30", "30 hari"], ["90", "90 hari"]].map(([k, l]) => <ToggleGroupItem key={k} value={k} className="min-h-8 rounded-full! px-3 text-[13px]">{l}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>

      {all === null ? (
        <Skeleton className="h-64 w-full" />
      ) : days.length === 0 ? (
        <Card><CardContent className="text-muted-foreground">Belum ada data pada rentang ini.</CardContent></Card>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
            {kpis.map((k, i) => (
              <Card key={k.label} className="animate-in duration-500 fade-in-0 slide-in-from-bottom-3 fill-mode-backwards" style={{ animationDelay: `${i * 60}ms` }}><CardContent className="grid gap-1"><p className="text-sm text-muted-foreground">{k.label}</p><p className="text-2xl font-bold tabular-nums">{k.value}</p></CardContent></Card>
            ))}
          </div>
          <Card>
            <CardHeader><CardTitle>Tinggi air per hari</CardTitle><p className="text-sm text-muted-foreground">Garis rata-rata, pita menunjukkan terendah sampai tertinggi (cm).</p></CardHeader>
            <CardContent><DailyChart days={days} series={WATER} unit="cm" height={260} label="Grafik tinggi air harian" /></CardContent>
          </Card>
          <div className="grid md:grid-cols-2 gap-4">
            <Card><CardHeader><CardTitle>Pemakaian air</CardTitle></CardHeader><CardContent><DailyChart days={days} series={USAGE} unit="L" height={180} label="Grafik pemakaian air harian" /></CardContent></Card>
            <Card><CardHeader><CardTitle>Jumlah peringatan</CardTitle></CardHeader><CardContent><DailyChart days={days} series={ALARM} digits={0} height={180} label="Grafik jumlah peringatan harian" /></CardContent></Card>
            <Card><CardHeader><CardTitle>pH</CardTitle></CardHeader><CardContent><DailyChart days={days} series={PH} digits={2} height={180} label="Grafik pH harian" /></CardContent></Card>
            <Card><CardHeader><CardTitle>Kekeruhan</CardTitle></CardHeader><CardContent><DailyChart days={days} series={TURB} unit="NTU" digits={0} height={180} label="Grafik kekeruhan harian" /></CardContent></Card>
          </div>
          <div><Button variant="outline" className="h-10" onClick={() => setTable((t) => !t)} aria-expanded={table}>{table ? "Sembunyikan tabel" : "Tampilkan tabel"}</Button></div>
          {table && (
            <div className="max-h-96 overflow-auto rounded-lg border bg-card" tabIndex={0}>
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Tanggal</TableHead><TableHead className="text-right">Air rata-rata (cm)</TableHead><TableHead className="text-right">Terendah</TableHead><TableHead className="text-right">Tertinggi</TableHead>
                  <TableHead className="text-right">pH</TableHead><TableHead className="text-right">Kekeruhan (NTU)</TableHead><TableHead className="text-right">Pemakaian (L)</TableHead><TableHead className="text-right">Peringatan</TableHead>
                </TableRow></TableHeader>
                <TableBody className="tabular-nums">
                  {[...days].reverse().map((d) => (
                    <TableRow key={d.day}>
                      <TableCell>{new Date(`${d.day}T12:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</TableCell>
                      <TableCell className="text-right">{fmt(d.waterAvg, 1)}</TableCell><TableCell className="text-right">{fmt(d.waterMin, 1)}</TableCell><TableCell className="text-right">{fmt(d.waterMax, 1)}</TableCell>
                      <TableCell className="text-right">{fmt(d.phAvg, 2)}</TableCell><TableCell className="text-right">{fmt(d.turbAvg, 0)}</TableCell><TableCell className="text-right">{fmt(d.usageL, 1)}</TableCell><TableCell className="text-right">{d.alarmCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
