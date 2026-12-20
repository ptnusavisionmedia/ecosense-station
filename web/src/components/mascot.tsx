import { useEffect, useRef } from "react"
import type { LevelState } from "@/lib/model"
import type { ReservoirModel } from "@/components/reservoir"
import { createTirta, type Mood, type Tirta } from "@/lib/tirta"
import { isPhBad, isTurbBad } from "@/lib/model"
import { cn } from "@/lib/utils"

const ALT: Record<Mood, string> = {
  halo: "Tirta, maskot EcoSense, menyapa",
  senang: "Tirta senang, kondisi waduk normal",
  waspada: "Tirta cemas, air rendah",
  meluap: "Tirta kewalahan, air hampir atau sudah meluap",
  keruh: "Tirta tidak nyaman, air keruh",
  asam: "Tirta mual, pH air di luar batas aman",
  tidur: "Tirta tidur, perangkat offline atau belum ada data",
}

// Ekspresi mengikuti kondisi waduk yang sama dengan teks statusnya.
export function moodOf(m: ReservoirModel, st: LevelState): Mood {
  if (st.tone === "off" || m.waterCm === null) return "tidur"
  if (m.waterCm >= m.highCm) return "meluap"
  if (m.waterCm <= m.lowCm) return "waspada"
  if (isTurbBad(m)) return "keruh"
  if (isPhBad(m)) return "asam"
  return st.tone === "ok" ? "senang" : "keruh"
}

type Props = { mood?: Mood; level?: number; decorative?: boolean; className?: string }

// Tirta, maskot EcoSense. Digambar dan digerakkan oleh lib/tirta.ts.
// Pengguna yang memilih "kurangi gerakan" melihat pose diam.
export function Mascot({ mood = "halo", level = 55, decorative = false, className }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const tirta = useRef<Tirta | null>(null)
  useEffect(() => {
    const el = ref.current!
    const t = createTirta(el, matchMedia("(prefers-reduced-motion: reduce)").matches)
    tirta.current = t
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? t.start() : t.stop()))
    io.observe(el)
    return () => { io.disconnect(); t.destroy() }
  }, [])
  useEffect(() => tirta.current?.set(mood, level), [mood, level])
  return (
    <svg ref={ref} viewBox="-25 -50 410 410" onPointerDown={() => tirta.current?.poke()} className={cn("aspect-square w-32 cursor-pointer touch-manipulation select-none overflow-visible", className)}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": ALT[mood] })} />
  )
}
