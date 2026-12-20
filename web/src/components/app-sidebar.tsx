import { Bell, Droplet, History, LayoutDashboard, Moon, Settings, Sun } from "lucide-react"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { LiveBadge } from "@/components/status"
import { useDash } from "@/lib/dashboard"
import { useTheme } from "@/hooks/use-theme"
import type { View } from "@/hooks/use-hash"

const ITEMS: { view: View; label: string; icon: typeof Bell }[] = [
  { view: "ringkasan", label: "Ringkasan", icon: LayoutDashboard },
  { view: "riwayat", label: "Riwayat", icon: History },
  { view: "peringatan", label: "Peringatan", icon: Bell },
  { view: "pengaturan", label: "Pengaturan", icon: Settings },
]

export function AppSidebar({ view }: { view: View }) {
  const { events } = useDash()
  const { theme, toggle } = useTheme()
  const { setOpenMobile } = useSidebar()
  const active = events.filter((e) => e.end === null).length
  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5 font-semibold">
          <Droplet className="size-5 text-primary" aria-hidden="true" />
          EcoSense Station
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu aria-label="Navigasi utama">
              {ITEMS.map(({ view: v, label, icon: Icon }) => (
                <SidebarMenuItem key={v}>
                  <SidebarMenuButton isActive={view === v} render={<a href={`#${v}`} aria-current={view === v ? "page" : undefined} onClick={() => setOpenMobile(false)} />}>
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {v === "peringatan" && active > 0 && <SidebarMenuBadge className="bg-[var(--eco-bad)] text-white" aria-label={`${active} peringatan aktif`}>{active}</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <LiveBadge className="w-full justify-start" />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={toggle} aria-label="Ganti tema terang atau gelap">
              {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              <span>{theme === "dark" ? "Tema terang" : "Tema gelap"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
