import { lazy, Suspense, type ReactNode } from "react"
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ChevronRight } from "lucide-react"
import { CommandMenu } from "@/components/command-menu"
import { Tour } from "@/components/tour"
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
const SimulationPage = lazy(() => import("@/pages/simulation").then((m) => ({ default: m.SimulationPage })))
const StatsPage = lazy(() => import("@/pages/stats").then((m) => ({ default: m.StatsPage })))

const TITLES: Record<string, [string, string]> = {
  statistik: ["Statistik", "Ringkasan harian"],
  ringkasan: ["Ringkasan", "Kondisi waduk saat ini"],
  riwayat: ["Riwayat", "Grafik dan pemakaian air"],
  peringatan: ["Peringatan", "Alarm yang pernah dan sedang aktif"],
  akun: ["Akun", "Profil dan notifikasi Telegram"],
  pengaturan: ["Pengaturan", "Ambang batas waduk"],
  simulasi: ["Simulasi Wokwi", "Petunjuk sensor dan skenario uji"],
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
    <SidebarProvider style={{ "--sidebar-width": "15rem" } as React.CSSProperties}>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-panel md:m-2 md:ml-0 md:rounded-xl md:border">
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-panel/85 px-3 backdrop-blur-md md:rounded-t-xl md:px-4">
          <SidebarTrigger className="size-9 text-muted-foreground md:size-7" aria-label="Buka atau tutup menu" />
          <h1 className="text-[13px] font-[510] tracking-normal">{title}</h1>
          <ChevronRight className="size-3.5 text-muted-foreground max-sm:hidden" aria-hidden="true" />
          <p className="text-[13px] text-muted-foreground max-sm:hidden">{sub}</p>
          <div className="ml-auto flex items-center gap-2">
            {src?.mode === "demo" && (
              <span title="Data dibuat otomatis dan akun hanya simulasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY untuk memakai Supabase." className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">Data contoh</span>
            )}
            {role !== "guest" && <LiveBadge className="max-sm:hidden" />}
          </div>
        </header>
        <div key={loc.pathname} className="mx-auto grid w-full max-w-[1200px] animate-in gap-4 p-4 duration-200 fade-in-0 md:p-6">
          {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
          {!ready && !error ? <div aria-busy="true" aria-label="Memuat" className="grid gap-4"><div className="h-72 animate-pulse rounded-xl bg-muted/60" /><div className="h-40 animate-pulse rounded-xl bg-muted/40" /></div> : <Outlet />}
        </div>
      </SidebarInset>
      <CommandMenu />
      <Tour />
      {/* Ringkasan sudah menampilkan kondisi pada waktu itu sendiri. */}
      {key !== "ringkasan" && <HoverPill />}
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
              <Route path="simulasi" element={<Lazy><SimulationPage /></Lazy>} />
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
