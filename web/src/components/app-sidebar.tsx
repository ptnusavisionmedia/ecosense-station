import { BarChart3, Bell, History, LayoutDashboard, Lock, LogIn, Moon, Settings, Sun, UserRound } from "lucide-react"
import { Link, NavLink, useLocation } from "react-router"
import { Brand } from "@/components/brand"
import { LiveBadge } from "@/components/status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  { label: "Akun", items: [{ to: "/app/akun", label: "Akun", icon: UserRound, min: "member" }, { to: "/app/pengaturan", label: "Pengaturan", icon: Settings, min: "admin" }] },
]

const allowed = (min: Item["min"], role: Role) => min === "guest" || (min === "member" ? role !== "guest" : role === "admin")

export function AppSidebar() {
  const { role, user } = useAuth()
  const { events } = useDash()
  const { theme, toggle } = useTheme()
  const { setOpenMobile } = useSidebar()
  const loc = useLocation()
  const active = role === "guest" ? 0 : events.filter((e) => e.end === null).length

  return (
    <Sidebar>
      <SidebarHeader><div className="px-2 py-1.5"><Brand to="/" /></div></SidebarHeader>
      <SidebarContent>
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
                      <SidebarMenuItem key={to}>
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
        {role !== "guest" && <LiveBadge className="w-full justify-start" />}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={toggle} aria-label="Ganti tema terang atau gelap">
              {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              <span>{theme === "dark" ? "Tema terang" : "Tema gelap"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {role === "guest" ? (
          <div className="grid gap-2 rounded-lg border p-3">
            <p className="text-sm text-muted-foreground">Anda melihat sebagai tamu.</p>
            <Button nativeButton={false} className="h-9" render={<Link to="/masuk" state={{ from: loc.pathname }} />}><LogIn aria-hidden="true" />Masuk</Button>
            <Button nativeButton={false} variant="outline" className="h-9" render={<Link to="/daftar" />}>Buat akun</Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border p-3 text-sm">
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate" title={user?.email}>{user?.email}</span>
            <Badge variant={role === "admin" ? "default" : "secondary"}>{role === "admin" ? "Admin" : "Member"}</Badge>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
