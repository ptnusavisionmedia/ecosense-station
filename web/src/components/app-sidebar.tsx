import { BarChart3, Bell, CircleHelp, Cpu, History, LayoutDashboard, Lock, LogOut, Moon, Search, Settings, Sun, UserRound } from "lucide-react"
import { Link, NavLink, useLocation, useNavigate } from "react-router"
import { Brand } from "@/components/brand"
import { openCommandMenu } from "@/components/command-menu"
import { startTour } from "@/components/tour"
import { LinkButton } from "@/components/link-button"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { useAuth, type Role } from "@/lib/auth"
import { useDash } from "@/lib/dashboard"
import { useTheme } from "@/hooks/use-theme"

type Item = { to: string; label: string; icon: typeof Bell; min: "guest" | "member" | "admin" }

const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Ringkasan data", items: [{ to: "/app/statistik", label: "Statistik", icon: BarChart3, min: "guest" }] },
  {
    label: "Monitoring",
    items: [
      { to: "/app/ringkasan", label: "Ringkasan", icon: LayoutDashboard, min: "member" },
      { to: "/app/riwayat", label: "Riwayat", icon: History, min: "member" },
      { to: "/app/peringatan", label: "Peringatan", icon: Bell, min: "member" },
    ],
  },
  { label: "Simulasi", items: [{ to: "/app/simulasi", label: "Simulasi Wokwi", icon: Cpu, min: "guest" }] },
  { label: "Akun", items: [{ to: "/app/akun", label: "Akun", icon: UserRound, min: "member" }, { to: "/app/pengaturan", label: "Pengaturan", icon: Settings, min: "admin" }] },
]

const allowed = (min: Item["min"], role: Role) => min === "guest" || (min === "member" ? role !== "guest" : role === "admin")

export function AppSidebar() {
  const { role, user, signOut } = useAuth()
  const nav = useNavigate()
  const { events } = useDash()
  const { theme, toggle } = useTheme()
  const { setOpenMobile } = useSidebar()
  const loc = useLocation()
  const logout = async () => {
    nav("/", { replace: true })
    await signOut()
  }
  const active = role === "guest" ? 0 : events.filter((e) => e.end === null).length

  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <div className="px-1 text-sm"><Brand to="/" /></div>
        <button type="button" data-tour="search" onClick={openCommandMenu} className="flex h-8 items-center gap-2 rounded-full border bg-panel px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <Search className="size-3.5" aria-hidden="true" />Cari atau buka
          <kbd className="ml-auto font-sans text-[11px]">Ctrl K</kbd>
        </button>
      </SidebarHeader>
      <SidebarContent data-tour="nav">
        {GROUPS.map((g) => {
          // Admin hanya muncul untuk admin; item lain tetap tampil (bergembok) untuk tamu.
          const items = g.items.filter((i) => i.min !== "admin" || role === "admin")
          if (!items.length) return null
          return (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map(({ to, label, icon: Icon, min }) => {
                    const ok = allowed(min, role)
                    return (
                      <SidebarMenuItem key={to} data-tour={to.endsWith("simulasi") ? "nav-simulasi" : undefined}>
                        <SidebarMenuButton isActive={loc.pathname === to} render={<NavLink to={to} onClick={() => setOpenMobile(false)} aria-label={ok ? undefined : `${label} (khusus akun terdaftar)`} />}>
                          <Icon aria-hidden="true" />
                          <span>{label}</span>
                          {!ok && <Lock className="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />}
                        </SidebarMenuButton>
                        {to.endsWith("peringatan") && active > 0 && <SidebarMenuBadge className="bg-[var(--eco-bad)] text-white" aria-label={`${active} peringatan aktif`}>{active}</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => { setOpenMobile(false); startTour() }}><CircleHelp aria-hidden="true" /><span>Panduan</span></SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={toggle} aria-label="Ganti tema terang atau gelap">
              {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              <span>{theme === "dark" ? "Tema terang" : "Tema gelap"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {role !== "guest" && (
            <SidebarMenuItem>
              <SidebarMenuButton onClick={logout}><LogOut aria-hidden="true" /><span>Keluar</span></SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
        {role === "guest" ? (
          <div className="grid gap-2 border-t border-border px-2 pt-3">
            <p className="text-[13px] text-muted-foreground">Anda melihat sebagai tamu.</p>
            <div className="flex gap-2">
              <LinkButton to="/masuk" state={{ from: loc.pathname }} className="flex-1">Masuk</LinkButton>
              <LinkButton to="/daftar" variant="outline" className="flex-1">Daftar</LinkButton>
            </div>
          </div>
        ) : (
          <Link to="/app/akun" onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5 rounded-lg border-t border-border px-2 pb-1 pt-3 text-[13px] hover:text-foreground">
            <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-sidebar-accent text-[11px] font-[590] uppercase text-foreground">{user?.email?.[0] ?? "?"}</span>
            <span className="min-w-0 flex-1 truncate" title={user?.email}>{user?.email}</span>
            <span className="text-xs text-muted-foreground">{role === "admin" ? "Admin" : "Member"}</span>
          </Link>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
