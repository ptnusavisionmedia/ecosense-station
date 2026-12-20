import { useMemo, useState } from "react"
import { Download, Table2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { LinkedChart, type Threshold } from "@/components/linked-chart"
import { useDash } from "@/lib/dashboard"
import { fmt, fmtFull, isNum, nearestIndex } from "@/lib/util"
import type { RangeKey, Reading } from "@/lib/types"

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "1h", label: "1 jam" },
  { key: "24h", label: "24 jam" },
  { key: "7d", label: "7 hari" },
  { key: "30d", label: "30 hari" },
  { key: "custom", label: "Tanggal" },
]
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)

function Readout({ rows, hoverT, field, unit, digits }: { rows: Reading[]; hoverT: number | null; field: keyof Reading; unit: string; digits: number }) {
  const r = hoverT !== null && rows.length ? rows[nearestIndex(rows, hoverT)] : rows[rows.length - 1]
  const v = r?.[field]
  return <span className="text-sm tabular-nums text-muted-foreground">{isNum(v) ? `${fmt(v, digits)} ${unit}`.trim() : ""}</span>
}

function csv(rows: Reading[]) {
  const head = "waktu,tinggi_air_cm,ph,kekeruhan_ntu,suhu_c,kelembapan_persen,debit_lpm,volume_l"
  const lines = rows.map((r) => [new Date(r.t).toISOString(), r.water, r.ph, r.turb, r.temp, r.rh, r.flow, r.volume].map((v) => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(3)) : "")).join(","))
  const url = URL.createObjectURL(new Blob([[head, ...lines].join("\n")], { type: "text/csv" }))
  const a = Object.assign(document.createElement("a"), { href: url, download: `ecosense-${day(Date.now())}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

export function HistoryPage() {
  const { cfg, rows, from, to, rangeKey, setRange, usage, loadingRows, hoverT, setHoverT, now } = useDash()
  const [showTable, setShowTable] = useState(false)
  const [pick, setPick] = useState(rangeKey === "custom")
  const [cf, setCf] = useState(() => day(Date.now() - 7 * 86400e3))
  const [ct, setCt] = useState(() => day(Date.now()))
  const [err, setErr] = useState("")

  const thresholds = useMemo<Threshold[]>(
    () => [
      { v: cfg.low_water_cm, label: "Batas rendah", tone: "bad" },
      { v: cfg.high_water_cm, label: "Batas tinggi", tone: "warn" },
    ],
    [cfg.low_water_cm, cfg.high_water_cm],
  )
  const phY = useMemo<[number, number]>(() => [0, 14], [])
  const tableRows = useMemo(() => {
    const step = Math.max(1, Math.ceil(rows.length / 300))
    return rows.filter((_, i) => i % step === 0).reverse()
  }, [rows])

  const common = { rows, from, to, hoverT, onHover: setHoverT }
  const apply = (e: React.FormEvent) => {
    e.preventDefault()
    const f = new Date(`${cf}T00:00:00`).getTime()
    const t = new Date(`${ct}T23:59:59`).getTime()
    if (!(f <= t)) return setErr("Tanggal awal harus sebelum tanggal akhir.")
    if (t - f > 93 * 86400e3) return setErr("Maksimal 90 hari.")
    setErr("")
    setRange("custom", f, Math.min(t, Date.now()))
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          variant="outline"
          value={[pick ? "custom" : rangeKey]}
          onValueChange={(v) => {
            const k = v[0] as RangeKey | undefined
            if (!k) return
            if (k === "custom") return setPick(true)
            setPick(false)
            setRange(k)
          }}
          aria-label="Rentang waktu"
        >
          {RANGES.map((r) => (
            <ToggleGroupItem key={r.key} value={r.key} className="min-h-9 px-3">{r.label}</ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-baseline gap-3 rounded-lg border bg-card px-4 py-2">
          <span className="text-sm text-muted-foreground">Pemakaian air pada rentang ini</span>
          <span className="text-xl font-bold tabular-nums">{usage !== null && rows.length > 1 ? `${fmt(usage, usage < 100 ? 1 : 0)} L` : "Data belum cukup"}</span>
        </div>
      </div>

      {pick && (
        <form onSubmit={apply} className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5"><Label htmlFor="cf">Dari</Label><Input id="cf" type="date" value={cf} max={day(now)} onChange={(e) => setCf(e.target.value)} required /></div>
          <div className="grid gap-1.5"><Label htmlFor="ct">Sampai</Label><Input id="ct" type="date" value={ct} max={day(now)} onChange={(e) => setCt(e.target.value)} required /></div>
          <Button type="submit">Terapkan</Button>
          <p role="alert" className="text-sm text-[var(--eco-bad)]">{err}</p>
        </form>
      )}

      <Card>
        <CardHeader className="flex! flex-row items-baseline justify-between">
          <CardTitle>Tinggi air</CardTitle>
          <Readout rows={rows} hoverT={hoverT} field="water" unit="cm" digits={1} />
        </CardHeader>
        <CardContent>
          {loadingRows && rows.length === 0 ? <Skeleton className="h-[240px] w-full" /> : (
            <LinkedChart {...common} field="water" label="Grafik tinggi air" color={["#1f7bb6", "#3b9bd6"]} unit="cm" area thresholds={thresholds} height={240} />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
        {([
          ["ph", "pH", "Grafik pH", ["#6a4ce2", "#9887ef"], "", 2, phY],
          ["turb", "Kekeruhan", "Grafik kekeruhan", ["#d9602b", "#f0834f"], "NTU", 0, undefined],
          ["temp", "Suhu", "Grafik suhu", ["#00997a", "#19c2a0"], "°C", 1, undefined],
          ["rh", "Kelembapan", "Grafik kelembapan", ["#2d6cdf", "#7aa7f5"], "%", 0, undefined],
        ] as const).map(([field, title, label, color, unit, digits, y]) => (
          <Card key={field}>
            <CardHeader className="flex! flex-row items-baseline justify-between">
              <CardTitle>{title}</CardTitle>
              <Readout rows={rows} hoverT={hoverT} field={field} unit={unit} digits={digits} />
            </CardHeader>
            <CardContent>
              <LinkedChart {...common} field={field} label={label} color={[color[0], color[1]]} unit={unit} digits={digits} y={y as [number, number] | undefined} height={150} />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable}>
          <Table2 aria-hidden="true" />{showTable ? "Sembunyikan tabel" : "Tampilkan tabel"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => csv(rows)} disabled={!rows.length}>
          <Download aria-hidden="true" />Unduh CSV
        </Button>
      </div>
      {showTable && (
        <div className="max-h-80 overflow-auto rounded-lg border bg-card" tabIndex={0}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead><TableHead className="text-right">Tinggi air (cm)</TableHead><TableHead className="text-right">pH</TableHead>
                <TableHead className="text-right">Kekeruhan (NTU)</TableHead><TableHead className="text-right">Suhu (°C)</TableHead><TableHead className="text-right">Kelembapan (%)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {tableRows.map((r) => (
                <TableRow key={r.t}>
                  <TableCell>{fmtFull(r.t)}</TableCell>
                  <TableCell className="text-right">{fmt(r.water, 1)}</TableCell><TableCell className="text-right">{fmt(r.ph, 2)}</TableCell>
                  <TableCell className="text-right">{fmt(r.turb, 0)}</TableCell><TableCell className="text-right">{fmt(r.temp, 1)}</TableCell><TableCell className="text-right">{fmt(r.rh, 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
