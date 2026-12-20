import { lazy, Suspense, type ReactNode } from "react"
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar } from "@/components/app-sidebar"
import { RequireRole } from "@/components/role-gate"
import { LiveBadge } from "@/components/status"
import { AuthProvider, useAuth } from "@/lib/auth"
import { DashboardProvider, useDash } from "@/lib/dashboard"
import { buildModel, levelState, pctOf } from "@/lib/model"
import { fmt, fmtFull, nearestIndex } from "@/lib/util"
import { AlertsPage } from "@/pages/alerts"
import { AccountPage } from "@/pages/account"
import { AuthPage } from "@/pages/auth"
import { OverviewPage } from "@/pages/overview"
import { SettingsPage } from "@/pages/settings"
import LandingPage from "@/pages/landing"

// ECharts hanya dimuat saat halaman bergrafik dibuka.
const HistoryPage = lazy(() => import("@/pages/history").then((m) => ({ default: m.HistoryPage })))
const StatsPage = lazy(() => import("@/pages/stats").then((m) => ({ default: m.StatsPage })))

const TITLES: Record<string, [string, string]> = {
  statistik: ["Statistik", "Ringkasan harian"],
  ringkasan: ["Ringkasan", "Kondisi waduk saat ini"],
  riwayat: ["Riwayat", "Grafik dan pemakaian air"],
  peringatan: ["Peringatan", "Alarm yang pernah dan sedang aktif"],
  akun: ["Akun", "Profil dan notifikasi Telegram"],
  pengaturan: ["Pengaturan", "Ambang batas waduk"],
}

const Loading = ({ children = "Memuat…" }: { children?: ReactNode }) => <p className="text-muted-foreground">{children}</p>

// Pill melayang saat kursor di grafik: waduk di halaman ini mungkin di luar layar.
function HoverPill() {
  const { rows, hoverT, setHoverT, cfg } = useDash()
  if (hoverT === null || !rows.length) return null
  const r = rows[nearestIndex(rows, hoverT)]
  const m = buildModel(cfg, r, null, true)
  const p = pctOf(m)
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-popover py-1.5 pl-4 pr-1.5 text-sm font-medium text-popover-foreground shadow-2xl">
      <span>{fmtFull(r.t)} · {p === null ? "—" : `${fmt(p, 0)}%`} · {levelState(m, true).text}</span>
      <Button size="sm" variant="secondary" className="rounded-full" onClick={() => setHoverT(null)}>Tutup</Button>
    </div>
  )
}

function Shell() {
  const loc = useLocation()
  const { role } = useAuth()
  const { error, ready, src } = useDash()
  const key = loc.pathname.split("/")[2] ?? ""
  const [title, sub] = TITLES[key] ?? ["EcoSense Station", ""]
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex flex-wrap items-center gap-3 px-4 pt-4 md:px-6">
          <SidebarTrigger className="size-10 md:hidden" aria-label="Buka menu" />
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-muted-foreground max-sm:hidden">{sub}</p>
          {role !== "guest" && <LiveBadge className="ml-auto md:hidden" />}
        </header>
        <main className="grid gap-4 px-4 py-4 md:px-6 md:pb-8">
          {src?.mode === "demo" && (
            <Alert><AlertDescription>Mode contoh: data dibuat otomatis, bukan dari perangkat, dan akun hanya simulasi. Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> untuk memakai Supabase.</AlertDescription></Alert>
          )}
          {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
          {!ready && !error ? <Loading>Menghubungkan…</Loading> : <Outlet />}
        </main>
      </SidebarInset>
      <HoverPill />
    </SidebarProvider>
  )
}

function AppRoutes() {
  const { role, loading } = useAuth()
  if (loading) return <div className="p-6"><Loading /></div>
  // key=role: data monitoring dimuat ulang bersih saat masuk atau keluar.
  return (
    <DashboardProvider key={role} enabled={role !== "guest"}>
      <Shell />
    </DashboardProvider>
  )
}

const Lazy = ({ children }: { children: ReactNode }) => <Suspense fallback={<div className="grid gap-4" aria-busy="true" aria-label="Memuat grafik"><div className="h-20 animate-pulse rounded-xl bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>}>{children}</Suspense>

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/masuk" element={<AuthPage mode="login" />} />
            <Route path="/daftar" element={<AuthPage mode="register" />} />
            <Route path="/app" element={<AppRoutes />}>
              <Route index element={<IndexRedirect />} />
              <Route path="statistik" element={<Lazy><StatsPage /></Lazy>} />
              <Route path="ringkasan" element={<RequireRole min="member"><OverviewPage /></RequireRole>} />
              <Route path="riwayat" element={<RequireRole min="member"><Lazy><HistoryPage /></Lazy></RequireRole>} />
              <Route path="peringatan" element={<RequireRole min="member"><AlertsPage /></RequireRole>} />
              <Route path="akun" element={<RequireRole min="member"><AccountPage /></RequireRole>} />
              <Route path="pengaturan" element={<RequireRole min="admin"><SettingsPage /></RequireRole>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

function IndexRedirect() {
  const { role } = useAuth()
  return <Navigate to={role === "guest" ? "statistik" : "ringkasan"} replace />
}
