import { lazy, Suspense, useState } from "react"
import type { LevelState } from "@/lib/model"
import type { ReservoirModel } from "@/components/reservoir"
import { cn } from "@/lib/utils"

export type Mood = "halo" | "senang" | "waspada" | "meluap" | "keruh" | "tidur"

const ALT: Record<Mood, string> = {
  halo: "Tirta, maskot EcoSense, menyapa",
  senang: "Tirta senang, kondisi waduk normal",
  waspada: "Tirta cemas, air rendah",
  meluap: "Tirta kewalahan, air hampir atau sudah meluap",
  keruh: "Tirta tidak nyaman, kualitas air perlu dicek",
  tidur: "Tirta tidur, perangkat offline atau belum ada data",
}

// Ekspresi mengikuti kondisi waduk yang sama dengan teks statusnya.
export function moodOf(m: ReservoirModel, st: LevelState): Mood {
  if (st.tone === "off" || m.waterCm === null) return "tidur"
  if (m.waterCm >= m.highCm) return "meluap"
  if (m.waterCm <= m.lowCm) return "waspada"
  return st.tone === "ok" ? "senang" : "keruh"
}

type Props = { mood?: Mood; level?: number; decorative?: boolean; className?: string }

const RiveMascot = lazy(() => import("@/components/mascot-rive"))

// Tirta, maskot EcoSense. Animasi dari Rive (rive/tirta); gambar SVG dipakai
// selama memuat, saat gagal dimuat, dan untuk pengguna yang mengurangi gerakan.
export function Mascot({ mood = "halo", level = 55, decorative = false, className }: Props) {
  const [failed, setFailed] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches)
  const still = <img src={`/mascot/tirta-${mood}.svg`} alt="" draggable={false} className="size-full object-contain p-[4%]" />
  return (
    <div className={cn("aspect-square w-28 select-none", className)} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": ALT[mood] })}>
      {failed ? still : <Suspense fallback={still}><RiveMascot mood={mood} level={level} fallback={still} onFail={() => setFailed(true)} /></Suspense>}
    </div>
  )
}
