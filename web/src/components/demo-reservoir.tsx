import { Reservoir } from "@/components/reservoir"
import { DEFAULT_CFG } from "@/lib/data"
import { buildModel } from "@/lib/model"
import { useDemoLevel } from "@/hooks/use-demo-level"
import { cn } from "@/lib/utils"

// Waduk ilustrasi untuk landing dan halaman login. Selalu berlabel "Ilustrasi".
export function DemoReservoir({ className }: { className?: string }) {
  const d = useDemoLevel()
  const water = d.pct * DEFAULT_CFG.reservoir_height_cm
  const m = buildModel(
    DEFAULT_CFG,
    { t: 0, water, ph: d.ph, turb: d.ntu, temp: 27, rh: 65, flow: d.flow, volume: 0, distance: DEFAULT_CFG.reservoir_height_cm - water },
    null,
    true,
  )
  return (
    <figure className={cn("m-0", className)}>
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <Reservoir m={m} />
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">Ilustrasi: level, kekeruhan, dan debit bergerak otomatis, bukan data sungguhan.</figcaption>
    </figure>
  )
}
