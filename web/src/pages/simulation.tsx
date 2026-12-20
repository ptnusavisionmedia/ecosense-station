import { useState } from "react"
import { Check, Copy, ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/lib/auth"
import { useDash } from "@/lib/dashboard"
import { cn } from "@/lib/utils"
import { WOKWI_URL } from "@/lib/wokwi"

type PartId = "us1" | "pot_ph" | "pot_turb" | "btn" | "dht" | "esp" | "lcd" | "buzzer" | "led"
type Part = {
  id: PartId
  n: number
  name: string
  role: string
  how: string
  effect: string
  range?: string
  tryIt?: string
}

// Urutan nomor mengikuti urutan interaksi: sensor yang bisa diubah dulu, lalu penampil.
const PARTS: Part[] = [
  { id: "us1", n: 1, name: "Sensor jarak HC-SR04", role: "Mengukur tinggi air", how: "Klik sensor, geser Distance (cm). Makin kecil jaraknya, makin tinggi airnya.", effect: "Kartu Isi waduk, animasi waduk, dan alarm air rendah/tinggi. Tinggi air = 400 − jarak.", range: "Air rendah ≤ 15 cm (jarak ≥ 385). Hampir meluap ≥ 360 cm (jarak ≤ 40).", tryIt: "Jarak 390 cm → air rendah. Jarak 20 cm → hampir meluap." },
  { id: "pot_ph", n: 2, name: "Potensiometer pH", role: "Mewakili sensor pH air", how: "Klik potensiometer, putar knob atau geser nilainya. Kiri asam, tengah netral, kanan basa.", effect: "Kartu pH, alarm pH, warna air, dan ekspresi Tirta (mual bila di luar batas).", range: "Aman 6,5–8,5. Tengah (50%) = pH 7,0. Rentang knob 0–14.", tryIt: "Geser ke 25% (pH ≈ 3,5) → air asam, alarm pH menyala." },
  { id: "pot_turb", n: 3, name: "Potensiometer kekeruhan", role: "Mewakili sensor kekeruhan", how: "Klik potensiometer lalu geser. Kiri jernih, kanan sangat keruh.", effect: "Kartu Kekeruhan, alarm, dan warna air waduk berubah cokelat. Tirta tampak tidak nyaman.", range: "Aman ≤ 50 NTU. Knob 0% = 0 NTU, 100% = 100 NTU.", tryIt: "Geser ke 80% → air keruh (80 NTU)." },
  { id: "btn", n: 4, name: "Tombol biru (aliran air)", role: "Meniru pulsa sensor debit", how: "Klik tombol berulang. Tiap klik dihitung satu pulsa aliran.", effect: "Kartu Debit dan pemakaian air. Satu liter butuh 450 pulsa, jadi untuk demo lebih mudah memakai perintah F di Serial Monitor.", tryIt: "Ketik F3.2 di Serial Monitor → debit 3,2 L/menit." },
  { id: "dht", n: 5, name: "Sensor suhu dan kelembapan DHT22", role: "Mengukur udara sekitar waduk", how: "Klik sensor, geser Temperature dan Humidity.", effect: "Kartu Suhu dan Kelembapan.", range: "Wokwi mengizinkan −40 sampai 80 °C. Nilai ekstrem sah tetapi tidak realistis.", tryIt: "Suhu 30 °C, kelembapan 55%." },
  { id: "esp", n: 6, name: "ESP32 DevKit", role: "Otak perangkat", how: "Tidak perlu digeser. Buka Serial Monitor di bawah simulasi untuk melihat log.", effect: "Membaca semua sensor lalu mengirim data ke Supabase tiap 10 detik lewat HTTPS. Log HTTP status: 201 (OK) berarti data masuk.", range: "Kode lain: 401 = API key salah, 400 = nilai di luar rentang." },
  { id: "lcd", n: 7, name: "Layar LCD 16×2", role: "Tampilan lokal di perangkat", how: "Hanya menampilkan. Halamannya bergantian: tinggi air, pH/kekeruhan, debit dan volume.", effect: "Tidak memengaruhi dashboard. Berguna untuk memastikan sensor terbaca sebelum data terkirim." },
  { id: "buzzer", n: 8, name: "Buzzer", role: "Bunyi peringatan", how: "Aktif otomatis. Bunyi di simulator berupa getaran visual dan suara bila volume browser menyala.", effect: "Berbunyi selama ada alarm: air rendah, hampir meluap, pH, atau kekeruhan di luar batas." },
  { id: "led", n: 9, name: "LED merah", role: "Lampu peringatan", how: "Aktif otomatis bersama buzzer.", effect: "Menyala selama ada alarm. Padam saat semua nilai kembali normal." },
]

const SCENARIOS: { title: string; tone: "ok" | "warn" | "bad"; steps: string; serial?: string; result: string }[] = [
  { title: "Kondisi normal", tone: "ok", steps: "Jarak 150 cm, knob pH di tengah, knob kekeruhan sekitar 15%.", serial: "R", result: "Status Normal, Tirta senang, tidak ada alarm." },
  { title: "Air hampir habis", tone: "bad", steps: "Geser jarak HC-SR04 ke 390 cm.", serial: "D390", result: "Alarm Air rendah, Tirta cemas, buzzer dan LED menyala, notifikasi Telegram." },
  { title: "Air hampir meluap", tone: "warn", steps: "Geser jarak HC-SR04 ke 20 cm.", serial: "D20", result: "Waduk penuh dan bergelombang, alarm Air hampir meluap." },
  { title: "Air terlalu asam", tone: "warn", steps: "Putar knob pH ke kiri sampai nilainya di bawah 6,5.", serial: "P5.2", result: "Air berwarna hijau kekuningan, Tirta mual, alarm pH." },
  { title: "Air keruh", tone: "warn", steps: "Putar knob kekeruhan ke kanan sampai lebih dari 50%.", serial: "U80", result: "Air berubah cokelat, Tirta tidak nyaman, alarm Kekeruhan." },
  { title: "Perangkat mati", tone: "bad", steps: "Tekan tombol Stop di Wokwi lalu tunggu sekitar 5 menit.", result: "Status berubah Offline dan notifikasi Telegram dikirim. Play lagi → pulih." },
]

const SERIAL: [string, string][] = [
  ["D20", "Jarak sensor 20 cm (air 380 cm)"], ["D390", "Jarak 390 cm (air 10 cm, alarm rendah)"], ["P6.8", "pH 6,8"], ["P5.2", "pH 5,2 (asam)"],
  ["U15", "Kekeruhan 15 NTU"], ["U80", "Kekeruhan 80 NTU (keruh)"], ["F3.2", "Debit 3,2 L/menit"], ["T30", "Suhu 30 °C"], ["H55", "Kelembapan 55%"], ["R", "Kembali ke sensor simulasi"],
]

const STEPS = [
  "Buka proyek Wokwi lewat tombol di atas. Anda butuh sketch.ino dan diagram.json dari folder wokwi di repositori proyek.",
  "Di sketch.ino isi SUPABASE_INGEST_URL dan DEVICE_API_KEY. Jangan membagikan proyek Wokwi dengan key asli.",
  "Tekan Play (tombol hijau). Tunggu WiFi terhubung di Serial Monitor.",
  "Pastikan muncul HTTP status: 201 (OK) tiap 10 detik. Titik hijau Langsung di dashboard menandakan data masuk.",
  "Ubah sensor mengikuti skenario di bawah, lalu lihat perubahan di Ringkasan dan notifikasi Telegram.",
]

function CopyCode({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400) }}
      className="inline-flex items-center gap-1.5 rounded-md border bg-muted/60 px-2 py-0.5 font-mono text-xs transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
      aria-label={`Salin perintah ${text}`}
    >
      {text}
      {done ? <Check className="size-3 text-[var(--eco-ok)]" /> : <Copy className="size-3 text-muted-foreground" />}
    </button>
  )
}

// Gambar rangkaian yang disederhanakan: posisi komponen mengikuti diagram Wokwi.
function Circuit({ active, setActive }: { active: PartId; setActive: (id: PartId) => void }) {
  const [hover, setHover] = useState<PartId | null>(null)
  const on = hover ?? active
  const dim = (id: PartId) => (id === on ? 1 : 0.78)
  const part = (id: PartId, label: string, children: React.ReactNode, x: number, y: number) => {
    const p = PARTS.find((q) => q.id === id)!
    return (
      <g
        transform={`translate(${x} ${y})`}
        opacity={dim(id)}
        tabIndex={0}
        role="button"
        aria-label={`${p.n}. ${p.name}. ${p.role}`}
        aria-pressed={active === id}
        onMouseEnter={() => setHover(id)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => { setHover(id); setActive(id) }}
        onBlur={() => setHover(null)}
        onClick={() => setActive(id)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(id) } }}
        className="cursor-pointer outline-none transition-opacity duration-200"
      >
        {children}
        <title>{label}</title>
      </g>
    )
  }
  const badge = (id: PartId, x: number, y: number) => {
    const p = PARTS.find((q) => q.id === id)!
    return (
      <g transform={`translate(${x} ${y})`} pointerEvents="none" opacity={dim(id)}>
        <circle r={17} fill={id === on ? "var(--primary)" : "var(--muted-foreground)"} stroke="var(--card)" strokeWidth={3} />
        <text textAnchor="middle" dy={6} fontSize={18} fontWeight={600} fill="var(--primary-foreground)">{p.n}</text>
      </g>
    )
  }
  const wire = (d: string, id: PartId) => <path d={d} fill="none" stroke={id === on ? "var(--primary)" : "var(--border)"} strokeWidth={id === on ? 2.5 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
  return (
    <svg viewBox="0 0 1100 700" className="h-auto w-full" role="group" aria-label="Rangkaian simulasi Wokwi (disederhanakan). Pilih komponen untuk melihat petunjuknya.">
      <rect x={300} y={470} width={330} height={190} rx={8} fill="var(--muted)" stroke="var(--border)" />
      {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 26 }).map((__, c) => <circle key={`${r}-${c}`} cx={318 + c * 12} cy={496 + r * 12 + (r > 1 ? 40 : 0)} r={2} fill="var(--border)" />))}
      {wire("M510 100 V210", "us1")}{wire("M690 110 C690 180 560 160 540 245", "pot_ph")}{wire("M880 110 C880 190 590 170 570 262", "pot_turb")}
      {wire("M990 110 C990 210 600 200 580 285", "btn")}{wire("M270 150 C270 230 400 250 468 262", "dht")}{wire("M200 390 C300 390 380 320 468 300", "lcd")}
      {wire("M700 250 H600", "buzzer")}{wire("M790 305 C720 320 640 330 590 330", "led")}

      {part("us1", "Sensor jarak HC-SR04", <><rect width={150} height={72} rx={8} fill="#2a6fb5" /><circle cx={38} cy={38} r={24} fill="#cfd6dc" stroke="#1d4f82" strokeWidth={3} /><circle cx={112} cy={38} r={24} fill="#cfd6dc" stroke="#1d4f82" strokeWidth={3} /><circle cx={38} cy={38} r={11} fill="#8a949c" /><circle cx={112} cy={38} r={11} fill="#8a949c" /></>, 435, 22)}
      {part("pot_ph", "Potensiometer pH", <><rect width={92} height={92} rx={10} fill="#3b82c4" /><circle cx={46} cy={46} r={27} fill="#e8edf2" stroke="#1d4f82" strokeWidth={3} /><path d="M46 46 L32 28" stroke="#1d4f82" strokeWidth={5} strokeLinecap="round" /></>, 640, 20)}
      {part("pot_turb", "Potensiometer kekeruhan", <><rect width={92} height={92} rx={10} fill="#3b82c4" /><circle cx={46} cy={46} r={27} fill="#e8edf2" stroke="#1d4f82" strokeWidth={3} /><path d="M46 46 L64 30" stroke="#1d4f82" strokeWidth={5} strokeLinecap="round" /></>, 830, 20)}
      {part("btn", "Tombol aliran air", <><rect width={78} height={78} rx={10} fill="#d7dde2" stroke="#9aa5ae" /><circle cx={39} cy={39} r={24} fill="#1f5fd6" stroke="#143f94" strokeWidth={4} /></>, 960, 22)}
      {part("dht", "Sensor DHT22", <><rect width={56} height={96} rx={8} fill="#f2f4f6" stroke="#aeb7bf" strokeWidth={2} />{Array.from({ length: 6 }).map((_, i) => <line key={i} x1={10} x2={46} y1={14 + i * 11} y2={14 + i * 11} stroke="#b8c1c9" strokeWidth={3} strokeLinecap="round" />)}<rect x={14} y={78} width={28} height={10} rx={2} fill="#6b7782" /></>, 245, 50)}
      {part("esp", "ESP32 DevKit", <><rect width={118} height={196} rx={8} fill="#222a33" stroke="#0e1318" /><rect x={30} y={14} width={58} height={50} rx={4} fill="#cfd5db" /><text x={59} y={44} textAnchor="middle" fontSize={13} fontWeight={600} fill="#222a33">ESP32</text>{Array.from({ length: 10 }).map((_, i) => <g key={i}><rect x={-6} y={74 + i * 11} width={10} height={6} fill="#c9a24a" /><rect x={114} y={74 + i * 11} width={10} height={6} fill="#c9a24a" /></g>)}<rect x={42} y={176} width={34} height={20} rx={3} fill="#9aa5ae" /></>, 470, 218)}
      {part("lcd", "Layar LCD 16x2", <><rect width={200} height={104} rx={8} fill="#1d6a4a" /><rect x={14} y={14} width={172} height={76} rx={4} fill="#a9c94a" /><text x={26} y={46} fontSize={16} fontFamily="monospace" fill="#2f4410">Air (cm):</text><text x={26} y={72} fontSize={16} fontFamily="monospace" fill="#2f4410">301.1</text></>, 12, 338)}
      {part("buzzer", "Buzzer", <><circle cx={34} cy={34} r={34} fill="#14181c" /><circle cx={34} cy={34} r={9} fill="#3a434c" /></>, 690, 214)}
      {part("led", "LED merah", <><circle cx={22} cy={22} r={22} fill="#e5484d" /><rect x={14} y={44} width={16} height={26} fill="#b8c1c9" /></>, 790, 285)}
      {PARTS.map((p) => {
        const pos: Record<PartId, [number, number]> = { us1: [435, 22], pot_ph: [640, 20], pot_turb: [830, 20], btn: [960, 22], dht: [245, 50], esp: [470, 218], lcd: [12, 338], buzzer: [690, 214], led: [790, 285] }
        return <g key={p.id}>{badge(p.id, pos[p.id][0] + 4, pos[p.id][1] + 4)}</g>
      })}
      <text x={12} y={690} fontSize={20} fill="var(--muted-foreground)">Gambar disederhanakan. Rangkaian dan kabel asli ada di Wokwi.</text>
    </svg>
  )
}

function Status() {
  const { role } = useAuth()
  const { latest, online } = useDash()
  if (role === "guest") return <p className="text-sm text-muted-foreground">Masuk dengan akun untuk melihat apakah simulasi Anda sudah mengirim data.</p>
  if (!latest) return <p className="text-sm text-muted-foreground">Belum ada data dari simulasi. Tekan Play di Wokwi dan tunggu sekitar 10 detik.</p>
  const age = Math.max(0, Math.round((Date.now() - latest.t) / 60_000))
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Badge variant={online ? "secondary" : "outline"} className={cn(online ? "text-[var(--eco-ok)]" : "text-[var(--eco-bad)]")}>{online ? "Terhubung" : "Offline"}</Badge>
      <span className="text-muted-foreground">Data terakhir {age < 1 ? "baru saja" : `${age} menit lalu`}. {online ? "Simulasi Anda sedang mengirim." : "Tekan Play di Wokwi untuk mengirim lagi."}</span>
    </p>
  )
}

const TONE = { ok: "text-[var(--eco-ok)]", warn: "text-[var(--eco-warn)]", bad: "text-[var(--eco-bad)]" }

export function SimulationPage() {
  const [active, setActive] = useState<PartId>("us1")
  const part = PARTS.find((p) => p.id === active)!
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Simulasi perangkat di Wokwi</CardTitle>
          <CardDescription>Perangkat EcoSense dijalankan di simulator, jadi data dashboard bisa diubah tanpa alat sungguhan. Putar sensor di Wokwi dan lihat waduk, grafik, dan Tirta bereaksi.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button nativeButton={false} size="lg" render={<a href={WOKWI_URL} target="_blank" rel="noopener noreferrer" />}>
              Buka proyek Wokwi <ExternalLink data-icon="inline-end" />
            </Button>
            <Status />
          </div>
          <ol className="grid gap-2 text-sm">
            {STEPS.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium tabular-nums">{i + 1}</span>
                <span className="text-muted-foreground">{s}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Petunjuk tiap komponen</CardTitle>
          <CardDescription>Arahkan kursor atau tekan Tab ke komponen untuk melihat fungsinya. Nomor di gambar sama dengan nomor di daftar.</CardDescription>
        </CardHeader>
        <CardContent className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
          <div className="overflow-hidden rounded-lg bg-muted/30 p-2"><Circuit active={active} setActive={setActive} /></div>
          <div className="grid gap-3">
            <ul className="grid gap-1" aria-label="Daftar komponen">
              {PARTS.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setActive(p.id)}
                    aria-pressed={active === p.id}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring", active === p.id && "bg-accent font-medium")}
                  >
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-xs tabular-nums", active === p.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{p.n}</span>
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
            <div className="grid gap-2 rounded-lg border bg-card p-4 text-sm" aria-live="polite">
              <p className="font-semibold">{part.n}. {part.name}</p>
              <p className="text-muted-foreground">{part.role}</p>
              <dl className="grid gap-2">
                <div><dt className="text-xs font-medium text-muted-foreground">Cara memakai</dt><dd>{part.how}</dd></div>
                <div><dt className="text-xs font-medium text-muted-foreground">Efek di dashboard</dt><dd>{part.effect}</dd></div>
                {part.range && <div><dt className="text-xs font-medium text-muted-foreground">Batas nilai</dt><dd>{part.range}</dd></div>}
                {part.tryIt && <div><dt className="text-xs font-medium text-muted-foreground">Coba</dt><dd>{part.tryIt}</dd></div>}
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Skenario siap coba</CardTitle>
          <CardDescription>Ikuti langkahnya di Wokwi, lalu buka halaman Ringkasan untuk melihat hasilnya.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SCENARIOS.map((s) => (
            <div key={s.title} className="grid content-start gap-2 rounded-lg border bg-card p-4 text-sm">
              <p className={cn("font-semibold", TONE[s.tone])}>{s.title}</p>
              <p>{s.steps}</p>
              {s.serial && <p className="flex flex-wrap items-center gap-2 text-muted-foreground">Atau ketik di Serial Monitor: <CopyCode text={s.serial} /></p>}
              <p className="text-muted-foreground">Hasil: {s.result}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Perintah Serial Monitor</CardTitle>
          <CardDescription>Cara tercepat mengubah nilai bila slider Wokwi tidak terbaca. Ketik di kotak di bawah log simulasi, lalu Enter. Klik perintah untuk menyalin.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead className="w-32">Perintah</TableHead><TableHead>Efek</TableHead></TableRow></TableHeader>
            <TableBody>{SERIAL.map(([c, d]) => <TableRow key={c}><TableCell><CopyCode text={c} /></TableCell><TableCell>{d}</TableCell></TableRow>)}</TableBody>
          </Table>
          <p className="mt-3 text-sm text-muted-foreground">Bila data berhenti, simulasi gratis Wokwi berhenti sendiri setelah beberapa menit tanpa aktivitas. Tekan Play lagi. Setelah mengganti sketch, tekan Save agar tidak hilang.</p>
        </CardContent>
      </Card>
    </div>
  )
}
