import { lazy, Suspense } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar } from "@/components/app-sidebar"
import { LiveBadge } from "@/components/status"
import { DashboardProvider, useDash } from "@/lib/dashboard"
import { buildModel, levelState, pctOf } from "@/lib/model"
import { fmt, fmtFull, nearestIndex } from "@/lib/util"
import { useView, type View } from "@/hooks/use-hash"
import { OverviewPage } from "@/pages/overview"
import { AlertsPage } from "@/pages/alerts"
import { SettingsPage } from "@/pages/settings"

// ECharts hanya dimuat saat halaman Riwayat dibuka.
const HistoryPage = lazy(() => import("@/pages/history").then((m) => ({ default: m.HistoryPage })))

const TITLES: Record<View, [string, string]> = {
  ringkasan: ["Ringkasan", "Kondisi waduk saat ini"],
  riwayat: ["Riwayat", "Grafik dan pemakaian air"],
  peringatan: ["Peringatan", "Alarm yang pernah dan sedang aktif"],
  pengaturan: ["Pengaturan", "Ambang batas dan akun admin"],
}

// Pill melayang saat kursor di grafik: waduk di halaman ini mungkin di luar layar.
function HoverPill() {
  const { rows, hoverT, setHoverT, cfg } = useDash()
  if (hoverT === null || !rows.length) return null
  const r = rows[nearestIndex(rows, hoverT)]
  const m = buildModel(cfg, r, null, true)
  const p = pctOf(m)
  return (
    <div role="status" className="fixed left-1/2 top-3 z-50 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-foreground py-1.5 pl-4 pr-1.5 text-sm font-semibold text-background shadow-lg">
      <span>{fmtFull(r.t)} · {p === null ? "—" : `${fmt(p, 0)}%`} · {levelState(m, true).text}</span>
      <Button size="sm" variant="secondary" className="rounded-full" onClick={() => setHoverT(null)}>Tutup</Button>
    </div>
  )
}

function Shell() {
  const view = useView()
  const { src, error, ready } = useDash()
  const [title, sub] = TITLES[view]
  return (
    <SidebarProvider>
      <AppSidebar view={view} />
      <SidebarInset>
        <header className="flex flex-wrap items-center gap-3 px-4 pt-4 md:px-6">
          <SidebarTrigger className="md:hidden" aria-label="Buka menu" />
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-muted-foreground max-sm:hidden">{sub}</p>
          <LiveBadge className="ml-auto md:hidden" />
        </header>
        <main className="grid gap-4 px-4 py-4 md:px-6 md:pb-8">
          {src?.mode === "demo" && (
            <Alert><AlertDescription>Mode contoh: data di bawah dibuat otomatis, bukan dari perangkat. Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> untuk memakai data Supabase.</AlertDescription></Alert>
          )}
          {error && <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
          {!ready && !error && <p className="text-muted-foreground">Menghubungkan…</p>}
          {ready && view === "ringkasan" && <OverviewPage />}
          {ready && view === "riwayat" && (
            <Suspense fallback={<p className="text-muted-foreground">Memuat grafik…</p>}>
              <HistoryPage />
            </Suspense>
          )}
          {ready && view === "peringatan" && <AlertsPage />}
          {ready && view === "pengaturan" && <SettingsPage />}
        </main>
      </SidebarInset>
      <HoverPill />
    </SidebarProvider>
  )
}

export default function App() {
  return (
    <DashboardProvider>
      <TooltipProvider>
        <Shell />
      </TooltipProvider>
    </DashboardProvider>
  )
}
