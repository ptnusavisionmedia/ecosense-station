import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router"
import { CheckCircle2, Copy, ExternalLink, LogOut, Send } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/lib/auth"

const BOT = import.meta.env.VITE_TELEGRAM_BOT as string | undefined
const TTL = 10 * 60

export function AccountPage() {
  const { src, user, role, signOut } = useAuth()
  const nav = useNavigate()
  const [linked, setLinked] = useState<boolean | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [left, setLeft] = useState(0)
  const [err, setErr] = useState("")
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(async () => {
    if (!src) return
    try {
      setLinked(await src.telegram.status())
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }, [src])
  useEffect(() => void refresh(), [refresh])

  // Hitung mundur kode, dan cek status tiap 4 detik selagi kode aktif (mendeteksi tautan berhasil).
  useEffect(() => {
    if (!code) return
    const tick = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    const poll = setInterval(() => void refresh(), 4000)
    return () => { clearInterval(tick); clearInterval(poll) }
  }, [code, refresh])
  useEffect(() => { if (linked) setCode(null) }, [linked])
  useEffect(() => { if (code && left === 0) setCode(null) }, [code, left])

  const make = async () => {
    setErr("")
    try {
      setCode(await src!.telegram.createCode())
      setLeft(TTL)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  const unlink = async () => {
    setErr("")
    try {
      await src!.telegram.unlink()
      await refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Akun</CardTitle>
          <CardDescription>Terdaftar sebagai</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{user?.email}</span>
            <Badge variant={role === "admin" ? "default" : "secondary"}>{role === "admin" ? "Admin" : "Member"}</Badge>
          </div>
          <Button variant="outline" className="h-9" onClick={async () => { await signOut(); nav("/", { replace: true }) }}><LogOut aria-hidden="true" />Keluar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Send className="size-4" aria-hidden="true" />Notifikasi Telegram</CardTitle>
          <CardDescription>Dapatkan pesan saat alarm aktif atau pulih, dan cek kondisi lewat /status atau /histori.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {linked === null ? (
            <p className="text-muted-foreground">Memeriksa status…</p>
          ) : linked ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-semibold text-[var(--eco-ok)]"><CheckCircle2 className="size-4" aria-hidden="true" />Tertaut. Notifikasi dikirim ke Telegram Anda.</p>
              <Button variant="outline" onClick={unlink}>Lepas tautan</Button>
            </div>
          ) : code ? (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">Buka bot di Telegram dan kirim kode ini. Kode berlaku sekali pakai.</p>
              <div className="flex flex-wrap items-center gap-3">
                <code className="rounded-lg border bg-muted px-4 py-2 text-xl font-bold tracking-widest" aria-label={`Kode tautan ${code.split("").join(" ")}`}>{code}</code>
                <Button variant="outline" size="sm" onClick={async () => { await navigator.clipboard?.writeText(`/start ${code}`); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
                  <Copy aria-hidden="true" />{copied ? "Tersalin" : "Salin perintah"}
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground" role="timer">Berlaku {mm}</span>
              </div>
              {BOT ? (
                <Button nativeButton={false} className="h-10 w-fit" render={<a href={`https://t.me/${BOT}?start=${code}`} target="_blank" rel="noreferrer" />}>
                  Buka bot di Telegram<ExternalLink aria-hidden="true" />
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">Kirim <code>/start {code}</code> ke bot EcoSense Anda.</p>
              )}
              <p className="text-xs text-muted-foreground" role="status">Menunggu tautan… halaman ini memeriksa otomatis.</p>
            </div>
          ) : (
            <div><Button onClick={make} className="h-10">Buat kode tautan</Button></div>
          )}
          <p role="alert" className="min-h-5 text-sm text-[var(--eco-bad)]">{err}</p>
        </CardContent>
      </Card>
    </div>
  )
}
