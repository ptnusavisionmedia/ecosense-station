import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Mascot } from "@/components/mascot"
import { useDash } from "@/lib/dashboard"
import { fmtFull } from "@/lib/util"

const NAMES: Record<string, string> = {
  lowWater: "Air rendah",
  highWater: "Air hampir meluap",
  ph: "pH di luar ambang",
  turb: "Kekeruhan tinggi",
  offline: "Perangkat offline",
}

export function AlertsPage() {
  const { events, ready } = useDash()
  return (
    <Card>
      <CardContent>
        {!ready ? (
          <p className="text-muted-foreground">Memuat…</p>
        ) : events.length === 0 ? (
          <div className="grid justify-items-center gap-3 py-8 text-center">
            <Mascot mood="senang" decorative />
            <p className="text-muted-foreground">Tidak ada peringatan dalam 30 hari terakhir.</p>
          </div>
        ) : (
          <ul className="divide-y">
            {events.map((e) => {
              const active = e.end === null
              return (
                <li key={`${e.kind}-${e.start}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <Badge variant={active ? "destructive" : "secondary"} className="gap-1">
                    {active ? <AlertTriangle className="size-3" aria-hidden="true" /> : <CheckCircle2 className="size-3" aria-hidden="true" />}
                    {active ? "Aktif" : "Selesai"}
                  </Badge>
                  <span className="font-semibold">{NAMES[e.kind] ?? e.kind}</span>
                  <span className="text-sm text-muted-foreground">{fmtFull(e.start)}{active ? "" : ` – ${fmtFull(e.end as number)}`}</span>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
