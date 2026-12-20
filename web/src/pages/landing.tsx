import { Check, CloudFog, Droplets, Gauge, FlaskConical, Minus, Thermometer, Waves } from "lucide-react"
import { Link } from "react-router"
import { Brand } from "@/components/brand"
import { DemoReservoir } from "@/components/demo-reservoir"
import { LinkButton } from "@/components/link-button"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PARAMS = [
  { icon: Waves, name: "Tinggi air", text: "Dari sensor jarak ultrasonik, dihitung jadi persen isi waduk dan dibandingkan dengan batas rendah dan tinggi." },
  { icon: FlaskConical, name: "pH", text: "Dengan rentang aman yang bisa diatur admin. Di luar rentang, peringatan menyala." },
  { icon: CloudFog, name: "Kekeruhan", text: "Dalam NTU. Air di animasi ikut berubah keruh saat nilainya naik." },
  { icon: Gauge, name: "Debit dan volume", text: "Dari sensor aliran: liter per menit dan total pemakaian air pada rentang waktu yang dipilih." },
  { icon: Thermometer, name: "Suhu", text: "Suhu udara di sekitar waduk dalam derajat Celsius." },
  { icon: Droplets, name: "Kelembapan", text: "Kelembapan udara relatif dalam persen." },
]

const STEPS = [
  { title: "Sensor membaca", text: "ESP32 membaca semua sensor dan mengirimnya lewat internet. Bisa perangkat fisik, bisa juga simulasi Wokwi." },
  { title: "Server menyimpan dan menilai", text: "Supabase menyimpan data, membandingkannya dengan ambang batas, dan mencatat setiap alarm yang aktif atau pulih." },
  { title: "Anda melihat dan diberi tahu", text: "Dashboard menerima data langsung tanpa memuat ulang halaman. Alarm juga dikirim ke Telegram akun yang sudah tertaut." },
]

const FEATURES = [
  { title: "Waduk beranimasi", text: "Penampang waduk bergerak mengikuti data: air naik dan turun, retak saat kering, meluap saat penuh, keruh saat kekeruhan tinggi." },
  { title: "Grafik yang saling terhubung", text: "Arahkan kursor ke satu grafik, semua grafik menunjuk waktu yang sama dan waduk menampilkan kondisinya pada saat itu." },
  { title: "Alarm ke Telegram", text: "Satu pesan saat alarm aktif dan satu saat pulih, bukan berulang-ulang. Juga dikabari saat perangkat berhenti mengirim data." },
  { title: "Riwayat dan unduhan", text: "Rentang satu jam sampai tiga puluh hari atau tanggal bebas, lengkap dengan tabel dan unduhan CSV." },
]

type Cell = boolean | string
const ACCESS: { label: string; guest: Cell; member: Cell; admin: Cell }[] = [
  { label: "Statistik harian (rata-rata, terendah, tertinggi)", guest: true, member: true, admin: true },
  { label: "Waduk langsung dan nilai terkini", guest: false, member: true, admin: true },
  { label: "Riwayat detail, tabel, dan CSV", guest: false, member: true, admin: true },
  { label: "Daftar peringatan", guest: false, member: true, admin: true },
  { label: "Notifikasi Telegram", guest: false, member: true, admin: true },
  { label: "Mengubah ambang batas waduk", guest: false, member: false, admin: true },
]

const FAQ = [
  ["Apa bedanya tamu, member, dan admin?", "Tamu masuk tanpa login dan hanya melihat statistik harian. Member adalah akun terdaftar dengan monitoring langsung, riwayat, peringatan, dan Telegram. Admin adalah member yang juga boleh mengubah ambang batas. Admin ditetapkan oleh pengelola sistem, tidak bisa diminta lewat pendaftaran."],
  ["Mengapa email harus dikonfirmasi?", "Setelah mendaftar Anda menerima email berisi tautan. Akun baru aktif setelah tautan itu dibuka, supaya akun hanya dibuat oleh pemilik email yang sebenarnya."],
  ["Bagaimana menerima notifikasi di Telegram?", "Masuk, buka menu Akun, tekan Buat kode, lalu kirim kode itu ke bot lewat tautan yang tersedia. Kode berlaku sepuluh menit dan hanya bisa dipakai sekali. Anda bisa melepas tautan kapan saja."],
  ["Apakah data sensor bisa dilihat tanpa akun?", "Tidak. Tanpa akun hanya tersedia ringkasan per hari. Nilai terkini dan data per menit tidak dikirim ke pengunjung yang belum masuk."],
  ["Seberapa baru datanya?", "Pada pengaturan bawaan perangkat mengirim data tiap sepuluh detik dan dashboard menerimanya langsung. Jika tidak ada data dalam batas waktu yang diatur admin, perangkat ditandai offline."],
]

export default function LandingPage() {
  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <Brand />
          <nav aria-label="Bagian halaman" className="hidden gap-6 text-sm text-muted-foreground md:flex">
            <a href="#fitur" className="hover:text-foreground">Fitur</a>
            <a href="#cara-kerja" className="hover:text-foreground">Cara kerja</a>
            <a href="#akses" className="hover:text-foreground">Akses</a>
            <a href="#tanya-jawab" className="hover:text-foreground">Tanya jawab</a>
          </nav>
          <div className="flex items-center gap-2">
            <LinkButton to="/masuk" variant="ghost" className="h-9">Masuk</LinkButton>
            <LinkButton to="/daftar" className="h-9">Daftar</LinkButton>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div className="grid gap-6">
            <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">Tahu kondisi waduk Anda tanpa datang ke lokasi.</h1>
            <p className="max-w-prose text-lg text-muted-foreground">
              EcoSense Station memantau tinggi air, kualitas air, debit, suhu, dan kelembapan, lalu menampilkannya langsung dan mengabari Anda lewat Telegram saat ada yang tidak wajar.
            </p>
            <div className="flex flex-wrap gap-3">
              <LinkButton to="/daftar" className="h-11 px-5 text-base">Buat akun</LinkButton>
              <LinkButton to="/masuk" variant="outline" className="h-11 px-5 text-base">Masuk</LinkButton>
            </div>
            <p className="text-sm text-muted-foreground">
              Hanya ingin melihat ringkasannya?{" "}
              <Link to="/app/statistik" className="font-medium text-foreground underline underline-offset-4">Lihat statistik tanpa login</Link>
            </p>
          </div>
          <DemoReservoir />
        </section>

        <section id="fitur" className="border-y bg-muted/40 py-16" aria-labelledby="h-param">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <h2 id="h-param" className="text-3xl font-bold tracking-tight">Enam hal yang dipantau</h2>
            <p className="mt-2 max-w-prose text-muted-foreground">Semuanya dari satu perangkat di waduk, dibaca bersamaan.</p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {PARAMS.map(({ icon: Icon, name, text }) => (
                <li key={name}>
                  <Card className="h-full">
                    <CardHeader>
                      <Icon className="size-6 text-primary" aria-hidden="true" />
                      <CardTitle className="mt-2">{name}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">{text}</CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="cara-kerja" className="mx-auto max-w-6xl px-4 py-16 md:px-6" aria-labelledby="h-cara">
          <h2 id="h-cara" className="text-3xl font-bold tracking-tight">Cara kerja</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid gap-2">
                <span className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground" aria-hidden="true">{i + 1}</span>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y bg-muted/40 py-16" aria-labelledby="h-fitur">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <h2 id="h-fitur" className="text-3xl font-bold tracking-tight">Dirancang agar mudah dibaca</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {FEATURES.map((f) => (
                <Card key={f.title}>
                  <CardHeader>
                    <CardTitle>{f.title}</CardTitle>
                    <CardDescription className="text-base">{f.text}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="akses" className="mx-auto max-w-6xl px-4 py-16 md:px-6" aria-labelledby="h-akses">
          <h2 id="h-akses" className="text-3xl font-bold tracking-tight">Siapa bisa melihat apa</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">Data pemantauan hanya untuk akun terdaftar. Tamu tetap bisa melihat statistik harian.</p>
          <div className="mt-8 overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-64">Fitur</TableHead>
                  <TableHead className="text-center">Tamu</TableHead>
                  <TableHead className="text-center">Member</TableHead>
                  <TableHead className="text-center">Admin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ACCESS.map((r) => (
                  <TableRow key={r.label}>
                    <TableCell className="whitespace-normal">{r.label}</TableCell>
                    {([r.guest, r.member, r.admin] as Cell[]).map((v, i) => (
                      <TableCell key={i} className="text-center">
                        {v ? <Check className="mx-auto size-4 text-[var(--eco-ok)]" aria-label="Bisa" /> : <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Tidak bisa" />}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <section id="tanya-jawab" className="border-t bg-muted/40 py-16" aria-labelledby="h-faq">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <h2 id="h-faq" className="text-3xl font-bold tracking-tight">Tanya jawab</h2>
            <Accordion className="mt-6">
              {FAQ.map(([q, a], i) => (
                <AccordionItem key={q} value={`q${i}`}>
                  <AccordionTrigger className="text-base">{q}</AccordionTrigger>
                  <AccordionContent className="text-base text-muted-foreground">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 text-center md:px-6">
          <h2 className="text-3xl font-bold tracking-tight">Mulai pantau waduk Anda</h2>
          <p className="mx-auto mt-2 max-w-prose text-muted-foreground">Daftar dengan email, konfirmasi, lalu monitoring langsung terbuka.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <LinkButton to="/daftar" className="h-11 px-5 text-base">Buat akun</LinkButton>
            <LinkButton to="/app/statistik" variant="outline" className="h-11 px-5 text-base">Lihat statistik</LinkButton>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-muted-foreground md:px-6">
          <Brand />
          <nav aria-label="Tautan" className="flex gap-4">
            <Link to="/masuk" className="hover:text-foreground">Masuk</Link>
            <Link to="/daftar" className="hover:text-foreground">Daftar</Link>
            <Link to="/app/statistik" className="hover:text-foreground">Statistik</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
