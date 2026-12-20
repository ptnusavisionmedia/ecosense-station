import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react"
import { cn } from "@/lib/utils"

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches

// Muncul sekali saat masuk layar. Tanpa gerakan (atau tanpa IntersectionObserver) langsung terlihat.
export function Reveal({ children, delay = 0, as: Tag = "div", className }: { children: ReactNode; delay?: number; as?: ElementType; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [skip] = useState(() => calm() || typeof IntersectionObserver === "undefined")
  useEffect(() => {
    const el = ref.current
    if (!el || skip) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.in = ""; io.disconnect() } }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
    io.observe(el)
    return () => io.disconnect()
  }, [skip])
  return <Tag ref={ref} className={cn(!skip && "reveal", className)} style={delay ? { "--d": `${delay}ms` } : undefined}>{children}</Tag>
}

// Satu pendengar gulir untuk seluruh halaman. Menulis variabel CSS langsung ke elemen,
// jadi React tidak merender ulang tiap piksel gulir.
//   --sp  progres gulir halaman (0-1) pada `root`
//   --p   progres masuk layar (0-1) pada elemen ber-ref `lift`
//   data-scrolled pada `root` setelah halaman bergeser
export function useScrollFx() {
  const root = useRef<HTMLDivElement>(null)
  const lift = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const r = root.current
    if (!r || calm()) return
    let raf = 0
    const tick = () => {
      raf = 0
      const vh = innerHeight, max = document.documentElement.scrollHeight - vh
      r.style.setProperty("--sp", String(max > 0 ? Math.min(1, scrollY / max) : 0))
      r.toggleAttribute("data-scrolled", scrollY > 8)
      if (lift.current) {
        const top = lift.current.getBoundingClientRect().top
        lift.current.style.setProperty("--p", String(Math.min(1, Math.max(0, (vh - top) / (vh * 0.62)))))
      }
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick()
    addEventListener("scroll", on, { passive: true })
    addEventListener("resize", on)
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf) }
  }, [])
  return { root, lift }
}

// Bagian yang sedang dilihat, untuk menandai tautan di header.
export function useSpy(ids: string[]) {
  const [on, setOn] = useState("")
  useEffect(() => {
    const els = ids.map((i) => document.getElementById(i)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setOn(e.target.id) }, { rootMargin: "-45% 0px -50% 0px" })
    els.forEach((e) => io.observe(e))
    const top = () => scrollY < 200 && setOn("")
    addEventListener("scroll", top, { passive: true })
    return () => { io.disconnect(); removeEventListener("scroll", top) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return on
}
