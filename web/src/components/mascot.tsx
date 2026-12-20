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

// Tirta, maskot EcoSense. Sumber gambar: docs/brand/make-mascot.mjs
export function Mascot({ mood = "halo", decorative = false, className }: { mood?: Mood; decorative?: boolean; className?: string }) {
  return <img src={`/mascot/tirta-${mood}.svg`} alt={decorative ? "" : ALT[mood]} width={328} height={340} className={cn("h-auto w-28 animate-[tirta-float_3.5s_ease-in-out_infinite] select-none", mood === "tidur" && "animate-none", className)} draggable={false} />
}
