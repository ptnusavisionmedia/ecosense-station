import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const KEY = "ecosense.tour"
const OPEN = "ecosense:tour"
export const startTour = () => dispatchEvent(new Event(OPEN))

type Step = { target?: string; title: string; body: string }

// Langkah yang targetnya tidak ada di halaman ini (atau tersembunyi) dilewati otomatis.
const STEPS: Step[] = [
  { title: "Selamat datang di EcoSense Station", body: "Dashboard ini memantau waduk secara langsung: tinggi air, pH, kekeruhan, aliran, dan alarm. Panduan singkat ini menunjukkan bagian pentingnya. Memakai 1 menit." },
  { target: "nav", title: "Menu halaman", body: "Statistik terbuka untuk semua orang. Ringkasan, Riwayat, dan Peringatan khusus akun terdaftar (ikon gembok berarti belum masuk). Admin juga punya Pengaturan." },
  { target: "search", title: "Cari atau buka dengan cepat", body: "Tekan Ctrl+K dari mana saja untuk pindah halaman, ganti tema, atau membuka proyek Wokwi." },
  { target: "reservoir", title: "Waduk beranimasi", body: "Gambar ini mengikuti tinggi air sungguhan. Garis putus-putus oranye adalah batas tinggi, garis merah batas rendah. Geser slider Coba di bawahnya untuk melihat waduk saat kosong atau meluap, tanpa mengubah data asli." },
  { target: "status", title: "Angka dan suasana hati Tirta", body: "Persentase isi waduk dan status ditulis jelas. Hijau berarti normal, kuning perlu dicek, merah perlu tindakan. Tirta ikut berekspresi: senang, cemas saat air rendah, mual saat pH menyimpang, atau tidak nyaman saat air keruh. Coba klik Tirta." },
  { target: "metrics", title: "Grafik tiap pengukuran", body: "Pita hijau menandai rentang aman. Garis berubah merah saat nilai keluar batas. Titik terendah dan tertinggi diberi angka, dan arahkan kursor untuk melihat jam dan nilainya." },
  { target: "replay", title: "Putar ulang kejadian", body: "Arahkan kursor ke garis ini untuk melihat kondisi waduk pada jam tertentu. Waduk dan Tirta di atas ikut bergerak ke waktu itu." },
  { target: "nav-simulasi", title: "Belum punya perangkat?", body: "Buka Simulasi Wokwi. Di sana ada petunjuk tiap potensiometer, tombol, dan sensor, plus tombol menuju proyek simulasinya, jadi Anda bisa mengubah data sendiri." },
  { title: "Siap dipakai", body: "Hubungkan Telegram dari menu Akun agar alarm masuk ke ponsel. Panduan ini bisa dibuka lagi kapan saja lewat tombol Panduan di sidebar atau Ctrl+K." },
]

const find = (t?: string) => {
  if (!t) return null
  const el = document.querySelector<HTMLElement>(`[data-tour="${t}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

export function Tour() {
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const steps = useRef<Step[]>(STEPS)

  const finish = useCallback(() => {
    try { localStorage.setItem(KEY, "1") } catch { /* mode privat */ }
    setOpen(false)
  }, [])

  const begin = useCallback(() => {
    steps.current = STEPS.filter((s) => !s.target || find(s.target))
    setI(0)
    setOpen(true)
  }, [])

  // Otomatis sekali untuk pengunjung baru; setelah halaman sempat tergambar.
  useEffect(() => {
    let done = false
    try { done = localStorage.getItem(KEY) === "1" } catch { /* abaikan */ }
    const t = done ? 0 : window.setTimeout(begin, 1200)
    addEventListener(OPEN, begin)
    return () => { clearTimeout(t); removeEventListener(OPEN, begin) }
  }, [begin])

  const step = steps.current[i]
  const last = i === steps.current.length - 1

  // Sorot target: gulirkan ke tengah, lalu ikuti saat layar berubah.
  useEffect(() => {
    if (!open) return
    const el = find(step?.target)
    if (!el) { setRect(null); return }
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    let raf = 0
    const upd = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setRect(el.getBoundingClientRect())) }
    upd()
    const settle = window.setTimeout(upd, 450)
    addEventListener("resize", upd)
    addEventListener("scroll", upd, true)
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); removeEventListener("resize", upd); removeEventListener("scroll", upd, true) }
  }, [open, step])

  // Letak kartu: di samping target bila muat, kalau tidak di bawah/atas; di HP selalu di bawah layar.
  useLayoutEffect(() => {
    if (!open) return
    const c = card.current
    if (!c) return
    const w = c.offsetWidth, h = c.offsetHeight, vw = innerWidth, vh = innerHeight
    if (!rect || vw < 640) { setPos(null); return }
    const gap = 16, m = 12
    const clampY = (y: number) => Math.min(Math.max(m, y), vh - h - m)
    const clampX = (x: number) => Math.min(Math.max(m, x), vw - w - m)
    // Urutan: kanan, kiri, bawah, atas. Kartu tidak boleh menutupi bagian yang disorot.
    if (rect.right + gap + w <= vw - m) setPos({ x: rect.right + gap, y: clampY(rect.top) })
    else if (rect.left - gap - w >= m) setPos({ x: rect.left - gap - w, y: clampY(rect.top) })
    else if (rect.bottom + gap + h <= vh - m) setPos({ x: clampX(rect.left), y: rect.bottom + gap })
    else if (rect.top - gap - h >= m) setPos({ x: clampX(rect.left), y: rect.top - gap - h })
    else setPos({ x: clampX(rect.left + 16), y: clampY(rect.bottom - h - 16) })
  }, [open, rect, i])

  useEffect(() => { if (open) document.getElementById("tour-next")?.focus({ preventScroll: true }) }, [open, i])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish()
      else if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, steps.current.length - 1))
      else if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1))
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  }, [open, finish])

  if (!open || !step) return null
  const total = steps.current.length
  const mobile = typeof innerWidth === "number" && innerWidth < 640
  const pad = 8

  return (
    <div className="fixed inset-0 z-[70]" role="presentation">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl ring-2 ring-primary transition-[top,left,width,height] duration-300 motion-reduce:transition-none"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.58)" }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-black/58" />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className={cn("fixed z-10 grid w-[min(360px,calc(100vw-1.5rem))] gap-3 rounded-xl border bg-popover p-4 text-popover-foreground shadow-2xl", mobile && "bottom-3 left-1/2 -translate-x-1/2")}
        style={mobile ? undefined : pos && rect ? { left: pos.x, top: pos.y } : { left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
      >
        {!step.target && i === 0 && <Mascot mood="halo" decorative className="mx-auto w-28" />}
        <div className="grid gap-1.5">
          <h2 id="tour-title" className="text-[15px] font-semibold leading-snug">{step.title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">{i + 1} dari {total}</span>
          <div className="flex items-center gap-2">
            {!last && <Button size="sm" variant="ghost" onClick={finish}>Lewati</Button>}
            {i > 0 && <Button size="sm" variant="outline" onClick={() => setI(i - 1)}>Kembali</Button>}
            <Button size="sm" id="tour-next" autoFocus onClick={() => (last ? finish() : setI(i + 1))}>{last ? "Mulai" : i === 0 ? "Mulai panduan" : "Lanjut"}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
