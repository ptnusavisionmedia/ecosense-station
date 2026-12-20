import type { ReactNode } from "react"
import { useLocation } from "react-router"
import { ShieldAlert } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mascot } from "@/components/mascot"
import { LinkButton } from "@/components/link-button"
import { useAuth } from "@/lib/auth"

// min="member": butuh akun terdaftar. min="admin": butuh admin.
export function RequireRole({ min, children }: { min: "member" | "admin"; children: ReactNode }) {
  const { role, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <p className="text-muted-foreground">Memuat…</p>
  if (min === "member" ? role !== "guest" : role === "admin") return <>{children}</>
  if (role === "guest") {
    return (
      <Card className="mx-auto w-full max-w-xl">
        <CardHeader>
          <Mascot decorative className="w-32" />
          <CardTitle className="mt-2">Fitur untuk akun terdaftar</CardTitle>
          <CardDescription className="text-base">
            {min === "admin" ? "Halaman ini khusus admin." : "Monitoring langsung, riwayat detail, peringatan, dan notifikasi Telegram terbuka setelah Anda masuk."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LinkButton to="/masuk" state={{ from: loc.pathname }} className="h-10">Masuk</LinkButton>
          <LinkButton to="/daftar" state={{ from: loc.pathname }} variant="outline" className="h-10">Buat akun</LinkButton>
          <LinkButton to="/app/statistik" variant="ghost" className="h-10">Kembali ke statistik</LinkButton>
        </CardContent>
      </Card>
    )
  }
  return (
    <Alert variant="destructive" className="mx-auto w-full max-w-xl">
      <ShieldAlert aria-hidden="true" />
      <AlertDescription>Halaman ini khusus admin. Akun Anda terdaftar sebagai member.</AlertDescription>
    </Alert>
  )
}
