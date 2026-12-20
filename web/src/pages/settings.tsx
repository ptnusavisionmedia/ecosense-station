import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth"
import { useDash } from "@/lib/dashboard"
import type { Cfg } from "@/lib/types"

const FIELDS: { key: keyof Cfg; label: string; step: string; min: number; max?: number }[] = [
  { key: "reservoir_height_cm", label: "Tinggi waduk (cm)", step: "1", min: 1 },
  { key: "low_water_cm", label: "Air rendah di bawah (cm)", step: "1", min: 0 },
  { key: "high_water_cm", label: "Air tinggi di atas (cm)", step: "1", min: 1 },
  { key: "offline_minutes", label: "Perangkat offline setelah (menit)", step: "1", min: 1, max: 1440 },
  { key: "ph_min", label: "pH minimum", step: "0.1", min: 0, max: 14 },
  { key: "ph_max", label: "pH maksimum", step: "0.1", min: 0, max: 14 },
  { key: "turbidity_max_ntu", label: "Kekeruhan maksimum (NTU)", step: "1", min: 0 },
]

export function SettingsPage() {
  const { cfg, setCfg } = useDash()
  const { src, user } = useAuth()
  const [form, setForm] = useState<Record<string, string>>({})
  const [err, setErr] = useState("")
  const [ok, setOk] = useState("")

  useEffect(() => setForm(Object.fromEntries(FIELDS.map((f) => [f.key, String(cfg[f.key])]))), [cfg])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr("")
    setOk("")
    const n = Object.fromEntries(FIELDS.map((f) => [f.key, Number(form[f.key])])) as unknown as Cfg
    if (!(n.low_water_cm < n.high_water_cm && n.high_water_cm <= n.reservoir_height_cm)) return setErr("Batas rendah harus lebih kecil dari batas tinggi, dan batas tinggi tidak melebihi tinggi waduk.")
    if (!(n.ph_min < n.ph_max)) return setErr("pH minimum harus lebih kecil dari maksimum.")
    try {
      await src!.auth.saveConfig(n)
      setCfg({ ...cfg, ...n })
      setOk("Tersimpan.")
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x))
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Ambang batas waduk</CardTitle>
        <CardDescription>Dipakai untuk menandai air rendah atau tinggi, pH, kekeruhan, dan perangkat offline. Masuk sebagai {user?.email}.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {FIELDS.map((f) => (
              <div key={f.key} className="grid gap-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input id={f.key} type="number" step={f.step} min={f.min} max={f.max} value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} required />
              </div>
            ))}
          </div>
          <p role="alert" className="min-h-5 text-sm text-[var(--eco-bad)]">{err}</p>
          <p role="status" className="min-h-5 text-sm text-[var(--eco-ok)]">{ok}</p>
          <div><Button type="submit" className="h-10">Simpan ambang batas</Button></div>
        </form>
      </CardContent>
    </Card>
  )
}
