import { useEffect, useRef, useState, type ReactNode } from "react"
import { Reveal, useScrollFx, useSpy } from "@/hooks/use-scroll-fx"
import { ArrowRight, Bell, Check, CloudFog, Cpu, Database, Download, Droplets, Moon, Sun, FlaskConical, Gauge, LayoutDashboard, Minus, Send, Thermometer, Waves } from "lucide-react"
import { Link } from "react-router"
import { Backdrop } from "@/components/backdrop"
import { Brand } from "@/components/brand"
import { LinkButton } from "@/components/link-button"
import { Mascot, moodOf } from "@/components/mascot"
import { Reservoir } from "@/components/reservoir"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Slider } from "@/components/ui/slider"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useTheme } from "@/hooks/use-theme"
import { useAuth } from "@/lib/auth"
import { DEFAULT_CFG } from "@/lib/data"
import { buildModel, levelState, toneClass } from "@/lib/model"
import { clamp, fmt } from "@/lib/util"
import { cn } from "@/lib/utils"

const SHOTS = [
  { id: "ringkasan", label: "Ringkasan", alt: "Halaman Ringkasan: penampang waduk, persen isi, dan nilai setiap sensor" },
  { id: "riwayat", label: "Riwayat", alt: "Halaman Riwayat: grafik tinggi air, pH, kekeruhan, suhu, dan kelembapan" },
  { id: "statistik", label: "Statistik", alt: "Halaman Statistik: ringkasan harian tinggi air dan pemakaian air" },
  { id: "peringatan", label: "Peringatan", alt: "Halaman Peringatan: daftar alarm beserta waktunya" },
]
const SENSORS = [[Waves, "Tinggi air"], [FlaskConical, "pH"], [CloudFog, "Kekeruhan"], [Gauge, "Debit"], [Thermometer, "Suhu"], [Droplets, "Kelembapan"]] as const
const FLOW = [
  { icon: Cpu, title: "Baca", text: "ESP32 membaca enam sensor di waduk. Bisa perangkat fisik atau simulasi Wokwi." },
  { icon: Database, title: "Simpan", text: "Setiap pembacaan dikirim lewat internet dan disimpan di Supabase." },
  { icon: Bell, title: "Nilai", text: "Server membandingkannya dengan ambang batas, lalu mencatat alarm yang aktif atau pulih." },
  { icon: LayoutDashboard, title: "Kabari", text: "Dashboard berubah seketika, dan Telegram Anda menerima pesan." },
]
const ACCESS: [string, boolean, boolean, boolean][] = [
  ["Statistik harian", true, true, true],
  ["Waduk langsung dan nilai terkini", false, true, true],
  ["Riwayat detail, tabel, dan CSV", false, true, true],
  ["Daftar peringatan", false, true, true],
  ["Notifikasi Telegram", false, true, true],
  ["Mengubah ambang batas", false, false, true],
]
const FAQ = [
  ["Apakah data sensor bisa dilihat tanpa akun?", "Tidak. Tanpa akun hanya tersedia ringkasan per hari. Nilai terkini dan data per menit tidak dikirim ke pengunjung yang belum masuk."],
  ["Bagaimana cara menjadi admin?", "Admin ditetapkan oleh pengelola sistem dan tidak bisa didapat lewat pendaftaran."],
  ["Mengapa email harus dikonfirmasi?", "Supaya akun hanya dibuat oleh pemilik email yang sebenarnya. Akun aktif setelah tautan di email dibuka."],
  ["Bagaimana menerima notifikasi di Telegram?", "Masuk, buka menu Akun, tekan Buat kode tautan, lalu kirim kode itu ke bot. Kode berlaku sepuluh menit dan sekali pakai."],
  ["Seberapa baru datanya?", "Pada pengaturan bawaan perangkat mengirim data tiap sepuluh detik. Jika berhenti melebihi batas waktu yang diatur admin, perangkat ditandai offline."],
]

// Judul dua baris: pernyataan putih, penjelasan abu-abu.
function Heading({ id, title, sub }: { id: string; title: string; sub: string }) {
  return <Reveal className="mx-auto max-w-2xl text-center"><h2 id={id} className="text-[26px] leading-[1.25] md:text-[32px]">{title}<span className="block text-muted-foreground">{sub}</span></h2></Reveal>
}

function Cell({ title, text, children, className, delay = 0 }: { title: string; text: string; children: ReactNode; className?: string; delay?: number }) {
  return (
    <Reveal as="article" delay={delay} className={cn("flex min-h-[420px] flex-col justify-between gap-8 rounded-2xl bg-card p-6 shadow-sm ring-1 ring-black/[0.04] transition-colors duration-200 dark:ring-white/[0.06]", className)}>
      <div className="flex flex-1 flex-col justify-center">{children}</div>
      <p className="max-w-[46ch] text-[15px] leading-relaxed text-muted-foreground"><strong className="font-[510] text-foreground">{title}</strong> {text}</p>
    </Reveal>
  )
}

// Cuplikan dashboard asli; tab mengganti halaman yang ditampilkan.
function Product({ lift }: { lift: React.RefObject<HTMLDivElement | null> }) {
  const { theme } = useTheme()
  const [i, setI] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    if (!d) return
    const n = (i + d + SHOTS.length) % SHOTS.length
    setI(n)
    tabs.current[n]?.focus()
  }
  return (
    <div className="relative mt-12 md:mt-16">
            <div role="tablist" aria-label="Halaman dashboard" onKeyDown={key} className="relative z-20 mb-4 flex justify-start gap-1.5 md:justify-center overflow-x-auto pb-1 [scrollbar-width:none]">
        {SHOTS.map((s, n) => (
          <button key={s.id} ref={(el) => { tabs.current[n] = el }} role="tab" id={`tab-${s.id}`} aria-selected={n === i} aria-controls="cuplikan" tabIndex={n === i ? 0 : -1} onClick={() => setI(n)}
            className={cn("h-9 shrink-0 rounded-full border px-3.5 text-[13px] transition-colors", n === i ? "border-transparent bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>{s.label}</button>
        ))}
      </div>
      <div aria-hidden="true" className="absolute inset-x-8 top-[41px] h-10 rounded-t-2xl bg-foreground/[0.04]" />
      <div aria-hidden="true" className="absolute inset-x-4 top-[45px] h-10 rounded-t-2xl bg-foreground/[0.06]" />
      <div ref={lift} className="lift"><div id="cuplikan" role="tabpanel" aria-labelledby={`tab-${SHOTS[i].id}`} className="relative aspect-[1440/900] overflow-hidden rounded-xl bg-card shadow-[0_30px_80px_-30px_rgb(0_0_0/.45)] ring-1 ring-border [mask-image:linear-gradient(#000_72%,transparent)] md:rounded-2xl">
        {SHOTS.flatMap((s, n) => (["dark", "light"] as const).map((t) => <img key={`${s.id}${t}`} src={`/shots/${s.id}${t === "light" ? "-light" : ""}.webp`} alt={n === i && t === theme ? s.alt : ""} aria-hidden={n !== i || t !== theme} width={2160} height={1350} loading={n || t !== theme ? "lazy" : "eager"} className={cn("absolute inset-0 size-full transition-opacity duration-300", n === i && t === theme ? "opacity-100" : "opacity-0")} />))}
      </div></div>
    </div>
  )
}

// Alur data: satu titik berjalan dari sensor sampai ke ponsel.
function Flow() {
  const [on, setOn] = useState(0)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setOn((n) => (n + 1) % FLOW.length), 1800)
    return () => clearInterval(id)
  }, [hold])
  return (
    <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4" onPointerLeave={() => setHold(false)}>
      {FLOW.map(({ icon: Icon, title, text }, i) => (
        <Reveal as="li" key={title} delay={i * 110} className="relative">
          <div onPointerEnter={() => { setHold(true); setOn(i) }}>
          <div className={cn("flex h-16 items-center gap-3 rounded-lg px-5 text-[15px] font-[510] transition-colors duration-500", on === i ? "bg-accent text-foreground" : "bg-secondary/60 text-muted-foreground")}>
            <Icon className={cn("size-4 transition-colors duration-500", on === i && "text-[var(--rv-water)]")} aria-hidden="true" />{title}
          </div>
          {i < FLOW.length - 1 && <ArrowRight className={cn("absolute -right-7 top-6 size-4 transition-colors duration-500 max-lg:hidden", on === i ? "text-foreground" : "text-muted-foreground/40")} aria-hidden="true" />}
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
          </div>
        </Reveal>
      ))}
    </ol>
  )
}

// Waduk yang bisa digeser langsung di landing. Tirta ikut bereaksi.
function TryReservoir() {
  const [pct, setPct] = useState(62)
  const [ntu, setNtu] = useState(8)
  const cm = (pct / 100) * DEFAULT_CFG.reservoir_height_cm
  const m = buildModel(DEFAULT_CFG, { t: 0, water: cm, ph: 7.1, turb: ntu, temp: 27, rh: 65, flow: pct > 3 ? 2.4 : 0, volume: 0, distance: DEFAULT_CFG.reservoir_height_cm - cm }, null, true)
  const st = levelState(m, false)
  const one = (f: (n: number) => void) => (v: number | readonly number[]) => f(Array.isArray(v) ? v[0] : (v as number))
  return (
    <div className="grid items-center gap-6 md:grid-cols-[1.6fr_1fr]">
      <div className="overflow-hidden rounded-lg border"><Reservoir m={m} /></div>
      <div className="grid gap-5">
        <div className="flex items-center gap-2">
          <Mascot mood={moodOf(m, st)} level={pct} className="w-28 shrink-0" />
          <p className="grid" aria-live="polite"><span className="text-4xl font-[590] tabular-nums tracking-[-0.03em]">{fmt(pct, 0)}%</span><span className={cn("text-[13px]", toneClass[st.tone])}>{st.text}</span></p>
        </div>
        <div className="grid gap-2.5 text-[13px] text-muted-foreground"><span className="flex justify-between">Tinggi air<span className="tabular-nums text-foreground">{fmt(cm, 0)} cm</span></span><Slider value={[pct]} onValueChange={one(setPct)} aria-label="Tinggi air contoh" /></div>
        <div className="grid gap-2.5 text-[13px] text-muted-foreground"><span className="flex justify-between">Kekeruhan<span className="tabular-nums text-foreground">{fmt(ntu, 0)} NTU</span></span><Slider value={[ntu]} onValueChange={one(setNtu)} aria-label="Kekeruhan contoh" /></div>
      </div>
    </div>
  )
}

function TelegramPreview() {
  const msgs = [["16.02", "PERINGATAN: Air rendah aktif pada ecosense-01.", false], ["16.40", "Pulih: Air rendah sudah normal pada ecosense-01.", true]] as const
  return (
    <div className="mx-auto w-full max-w-[320px]">
      <p className="mb-3 flex items-center gap-2 text-[13px] text-muted-foreground"><Send className="size-3.5" aria-hidden="true" />Bot EcoSense</p>
      <ul className="grid gap-2">
        {msgs.map(([t, m, ok]) => (
          <li key={t} className="rounded-xl rounded-tl-sm bg-secondary px-4 py-3 text-[13px] leading-relaxed">
            <span className={cn("mr-2 inline-block size-1.5 -translate-y-px rounded-full", ok ? "bg-[var(--eco-ok)]" : "bg-[var(--eco-bad)]")} aria-hidden="true" />{m}
            <span className="mt-1 block text-right text-[11px] text-muted-foreground">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const A = [62, 60, 55, 46, 38, 33, 35, 44, 58, 70, 78, 80, 76, 68, 63, 66, 74, 82, 85, 80]
const B = [20, 24, 30, 38, 47, 52, 50, 42, 34, 28, 24, 22, 26, 33, 40, 44, 38, 30, 25, 23]
const line = (v: number[]) => v.map((n, i) => `${i ? "L" : "M"}${(i / (v.length - 1)) * 300} ${90 - n}`).join("")

// Dua grafik yang berbagi satu kursor.
function LinkedPreview() {
  const [i, setI] = useState(11)
  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    setI(Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (A.length - 1)))
  }
  const left = `${(i / (A.length - 1)) * 100}%`
  return (
    <div className="grid cursor-crosshair touch-pan-y gap-4" onPointerMove={move}>
      {([["Tinggi air", A, "var(--rv-water)", (n: number) => `${n * 4} cm`], ["Kekeruhan", B, "#8a8f98", (n: number) => `${n} NTU`]] as const).map(([n, v, c, f]) => (
        <div key={n}>
          <p className="mb-1 flex justify-between text-[13px] text-muted-foreground">{n}<span className="tabular-nums text-foreground">{f(v[i])}</span></p>
          <div className="relative h-[90px]">
            <svg viewBox="0 0 300 90" preserveAspectRatio="none" className="size-full" aria-hidden="true"><path d={line(v)} fill="none" stroke={c} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>
            <span className="absolute inset-y-0 w-px bg-foreground/35" style={{ left }} /><span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background" style={{ left, top: 90 - v[i], background: c }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function CsvPreview() {
  const rows = [["16.00", "324", "6,96", "7"], ["15.50", "321", "6,98", "7"], ["15.40", "317", "7,01", "8"], ["15.30", "312", "7,03", "9"], ["15.20", "306", "7,05", "9"]]
  return (
    <div className="[mask-image:linear-gradient(#000_45%,transparent)]" aria-hidden="true">
      <p className="mb-2 flex items-center gap-2 border-b pb-3 text-[13px] text-foreground"><Download className="size-3.5 text-muted-foreground" />ecosense.csv</p>
      {[["Waktu", "Air (cm)", "pH", "NTU"], ...rows].map((r, i) => <p key={i} className={cn("grid grid-cols-4 border-b py-2.5 text-[13px] tabular-nums", i === 0 && "text-muted-foreground")}>{r.map((c, j) => <span key={j} className={j ? "text-right" : ""}>{c}</span>)}</p>)}
    </div>
  )
}

const WRAP = "mx-auto w-full max-w-[1264px] px-5 md:px-8"

export default function LandingPage() {
  const { user } = useAuth()
  const { root, lift } = useScrollFx()
  const { theme, toggle } = useTheme()
  const spy = useSpy(["coba", "cara-kerja", "akses", "tanya-jawab"])
  return (
    <div ref={root} className="relative isolate min-h-svh overflow-x-clip bg-background text-foreground">
      <Backdrop fixed />
      <header className="sticky top-0 z-40 bg-transparent transition-[background-color,box-shadow,backdrop-filter] duration-300 [[data-scrolled]_&]:bg-background/80 [[data-scrolled]_&]:shadow-[0_1px_0_0_rgb(127_127_127/.12)] [[data-scrolled]_&]:backdrop-blur-[20px]">
        <div className={cn(WRAP, "flex h-16 items-center justify-between gap-4 md:h-[72px]")}>
          <Brand />
          <nav aria-label="Utama" className="flex items-center text-[13px]">
            {[["#coba", "Coba"], ["#cara-kerja", "Cara kerja"], ["#akses", "Akses"], ["#tanya-jawab", "Tanya jawab"]].map(([h, l]) => <a key={h} href={h} aria-current={spy === h.slice(1) ? "location" : undefined} className="hidden h-10 items-center rounded-full px-3 text-muted-foreground transition-colors hover:text-foreground aria-[current]:text-foreground md:inline-flex">{l}</a>)}
            <button type="button" onClick={toggle} aria-label={theme === "dark" ? "Pakai tema terang" : "Pakai tema gelap"} className="mx-1 grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground">{theme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}</button>
            {user ? <LinkButton to="/app" className="h-8 px-3.5 text-[13px]">Buka dashboard</LinkButton> : <>
              <Link to="/masuk" className="inline-flex h-10 items-center rounded-full px-3 text-muted-foreground transition-colors hover:text-foreground">Masuk</Link>
              <LinkButton to="/daftar" className="ml-1 h-8 px-3.5 text-[13px]">Daftar</LinkButton>
            </>}
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        <section className={cn(WRAP, "pt-20 md:pt-32")}>
          <div className="flex flex-col items-center text-center">
            <Mascot className="hero-in mb-6 w-36 md:w-44" />
            <h1 className="hero-in max-w-[19ch] text-[40px] leading-[1.04] md:text-[60px]">Tahu kondisi waduk tanpa datang ke lokasi</h1>
            <p style={{ animationDelay: "90ms" }} className="hero-in mt-5 max-w-[46ch] text-[17px] leading-relaxed text-muted-foreground">EcoSense memantau tinggi dan kualitas air, lalu mengabari Anda saat ada yang tidak wajar.</p>
            <div style={{ animationDelay: "180ms" }} className="hero-in mt-8 flex flex-wrap items-center justify-center gap-3">
              <LinkButton to={user ? "/app" : "/daftar"} className="h-10 px-[18px] text-[15px]">{user ? "Buka dashboard" : "Buat akun"}</LinkButton>
              <LinkButton to="/app/statistik" variant="secondary" className="h-10 px-[18px] text-[15px]">Lihat tanpa akun</LinkButton>
            </div>
          </div>
          <Product lift={lift} />
        </section>

        <section aria-label="Yang dipantau" className={cn(WRAP, "pb-24 pt-10 md:pb-32")}>
          <ul className="mx-auto grid max-w-3xl grid-cols-2 justify-items-center gap-y-6 sm:grid-cols-3 lg:flex lg:max-w-none lg:justify-between">
            {SENSORS.map(([Icon, n], i) => <Reveal as="li" key={n} delay={i * 70} className="flex items-center gap-2.5 text-[17px] font-[510]"><Icon className="size-[18px] text-muted-foreground" aria-hidden="true" />{n}</Reveal>)}
          </ul>
        </section>

        <section id="coba" aria-labelledby="h-coba" className="scroll-mt-16 py-20 md:py-28">
          <div className={WRAP}>
            <Heading id="h-coba" title="Data yang langsung terbaca." sub="Bukan sekadar angka." />
            <div className="mt-12 grid gap-4 lg:grid-cols-3">
              <Cell className="lg:col-span-2" delay={0} title="Waduk yang hidup." text="Geser tinggi air dan kekeruhannya. Waduk dan Tirta bereaksi seperti di dashboard."><TryReservoir /></Cell>
              <Cell delay={120} title="Alarm ke Telegram." text="Satu pesan saat alarm aktif, satu saat pulih."><TelegramPreview /></Cell>
              <Cell delay={0} title="Riwayat tersimpan." text="Lihat per jam sampai per bulan, lalu unduh sebagai CSV."><CsvPreview /></Cell>
              <Cell className="lg:col-span-2" delay={120} title="Grafik yang saling terhubung." text="Arahkan kursor ke satu grafik, semuanya menunjuk waktu yang sama."><LinkedPreview /></Cell>
            </div>
          </div>
        </section>

        <section id="cara-kerja" aria-labelledby="h-cara" className="scroll-mt-16 py-20 md:py-28">
          <div className={WRAP}><Heading id="h-cara" title="Dari dasar waduk ke ponsel Anda." sub="Empat langkah, berjalan sendiri." /><div className={cn("mt-10", "rounded-2xl bg-card p-5 shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:p-8")}><Flow /></div></div>
        </section>

        <section id="akses" aria-labelledby="h-akses" className="scroll-mt-16 py-20 md:py-28">
          <div className={cn(WRAP, "grid gap-10")}>
            <Heading id="h-akses" title="Data mentah tidak terbuka untuk umum." sub="Setiap peran melihat seperlunya." />
            <div className={cn("mx-auto w-full max-w-3xl", "rounded-2xl bg-card p-5 shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:p-8")}><Table className="text-[15px]">
              <TableHeader><TableRow><TableHead><span className="sr-only">Fitur</span></TableHead>{["Tamu", "Member", "Admin"].map((r) => <TableHead key={r} className="w-20 text-center text-muted-foreground">{r}</TableHead>)}</TableRow></TableHeader>
              <TableBody>{ACCESS.map(([l, ...v]) => <TableRow key={l}><TableCell className="whitespace-normal py-3.5">{l}</TableCell>{v.map((ok, i) => <TableCell key={i} className="text-center">{ok ? <Check className="mx-auto size-4" role="img" aria-label="Bisa" /> : <Minus className="mx-auto size-4 text-muted-foreground/50" role="img" aria-label="Tidak bisa" />}</TableCell>)}</TableRow>)}</TableBody>
            </Table></div>
          </div>
        </section>

        <section id="tanya-jawab" aria-labelledby="h-faq" className="scroll-mt-16 py-20 md:py-28">
          <div className={cn(WRAP, "grid gap-10")}>
            <Heading id="h-faq" title="Tanya jawab." sub="Hal yang sering ditanyakan." />
            <Accordion className={cn("mx-auto w-full max-w-3xl", "rounded-2xl bg-card p-5 shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:p-8")}>{FAQ.map(([q, a]) => <AccordionItem key={q} value={q}><AccordionTrigger className="py-4 text-[15px] font-[510]">{q}</AccordionTrigger><AccordionContent className="max-w-[65ch] pb-5 text-[15px] leading-relaxed text-muted-foreground">{a}</AccordionContent></AccordionItem>)}</Accordion>
          </div>
        </section>

        <section className="py-16 md:py-24">
          <div className={cn(WRAP)}>
            <Reveal className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-black/[0.04] dark:ring-white/[0.06] md:p-8 mx-auto flex max-w-3xl flex-col items-center gap-6 py-12 text-center md:py-16">
              <Mascot mood="senang" level={76} className="w-40 md:w-52" />
              <h2 className="max-w-[18ch] text-[32px] leading-[1.08] md:text-[44px]">Waduk Anda, selalu dalam pandangan</h2>
              <div className="flex flex-wrap justify-center gap-3"><LinkButton to={user ? "/app" : "/daftar"} className="h-10 px-[18px] text-[15px]">{user ? "Buka dashboard" : "Buat akun"}</LinkButton><LinkButton to="/masuk" variant="secondary" className="h-10 px-[18px] text-[15px]">Masuk</LinkButton></div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="py-10">
        <div className={cn(WRAP, "flex flex-wrap items-center justify-between gap-6 text-[13px] text-muted-foreground")}>
          <Brand />
          <nav aria-label="Kaki halaman" className="flex flex-wrap gap-x-6">{[["/app/statistik", "Statistik"], ["/masuk", "Masuk"], ["/daftar", "Daftar"]].map(([to, l]) => <Link key={to} to={to} className="inline-flex min-h-10 items-center transition-colors hover:text-foreground">{l}</Link>)}</nav>
        </div>
      </footer>
    </div>
  )
}
