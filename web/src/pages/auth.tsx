import { useState } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router"
import { MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LinkButton } from "@/components/link-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { AuthLayout } from "@/components/auth-layout"
import { useAuth } from "@/lib/auth"

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user, loading, signIn, signUp } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const from = (loc.state as { from?: string } | null)?.from ?? "/app"
  const register = mode === "register"
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  const [pass2, setPass2] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  if (!loading && user && !sent) return <Navigate to={from} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr("")
    if (register) {
      if (pass.length < 8) return setErr("Password minimal 8 karakter.")
      if (pass !== pass2) return setErr("Ulangi password tidak sama.")
    }
    setBusy(true)
    try {
      if (register) {
        const r = await signUp(email.trim(), pass)
        if (r.needsConfirm) setSent(true)
        else nav(from, { replace: true })
      } else {
        await signIn(email.trim(), pass)
        nav(from, { replace: true })
      }
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <AuthLayout>
        <div className="grid gap-4 text-center">
          <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
          <h1 className="text-2xl font-bold">Cek email Anda</h1>
          <p className="text-muted-foreground">
            Kami mengirim tautan konfirmasi ke <strong className="text-foreground">{email}</strong>. Buka tautan itu, lalu masuk. Akun baru aktif setelah email dikonfirmasi.
          </p>
          <LinkButton to="/masuk" className="h-10">Ke halaman masuk</LinkButton>
          <p className="text-sm text-muted-foreground">Tidak menemukan emailnya? Periksa folder spam.</p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="grid gap-6">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">{register ? "Buat akun" : "Masuk"}</h1>
          <p className="text-sm text-muted-foreground">
            {register ? "Akun terdaftar membuka monitoring langsung, riwayat, peringatan, dan notifikasi Telegram." : "Masuk untuk monitoring langsung dan fitur akun."}
          </p>
        </div>
        <form onSubmit={submit} className="grid gap-4" noValidate={false}>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete={register ? "new-password" : "current-password"} value={pass} onChange={(e) => setPass(e.target.value)} minLength={register ? 8 : undefined} required />
            {register && <p className="text-xs text-muted-foreground">Minimal 8 karakter.</p>}
          </div>
          {register && (
            <div className="grid gap-1.5">
              <Label htmlFor="password2">Ulangi password</Label>
              <Input id="password2" type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} required />
            </div>
          )}
          <p role="alert" className="min-h-5 text-sm text-[var(--eco-bad)]">{err}</p>
          <Button type="submit" disabled={busy} className="h-10">{busy ? "Memproses…" : register ? "Daftar" : "Masuk"}</Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          {register ? "Sudah punya akun? " : "Belum punya akun? "}
          <Link to={register ? "/masuk" : "/daftar"} state={loc.state} className="font-semibold text-foreground underline underline-offset-4">
            {register ? "Masuk" : "Daftar"}
          </Link>
        </p>
        <div className="flex items-center gap-3 text-xs text-muted-foreground"><Separator className="flex-1" />atau<Separator className="flex-1" /></div>
        <div className="grid gap-2">
          <LinkButton variant="outline" to="/app/statistik" className="h-10">Masuk tanpa login</LinkButton>
          <p className="text-center text-xs text-muted-foreground">Tanpa login Anda hanya melihat statistik harian, tanpa monitoring langsung.</p>
        </div>
      </div>
    </AuthLayout>
  )
}
