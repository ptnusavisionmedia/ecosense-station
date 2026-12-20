import { useEffect, useState } from "react"
import { useNavigate } from "react-router"
import { BarChart3, Bell, CircleHelp, Cpu, ExternalLink, History, LayoutDashboard, LogIn, LogOut, Moon, Settings, Sun, UserRound } from "lucide-react"
import { startTour } from "@/components/tour"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { useAuth } from "@/lib/auth"
import { WOKWI_URL } from "@/lib/wokwi"
import { useTheme } from "@/hooks/use-theme"

const OPEN = "ecosense:command"
export const openCommandMenu = () => dispatchEvent(new Event(OPEN))

// Menu cepat (Ctrl+K atau Cmd+K): pindah halaman, ganti tema, keluar.
export function CommandMenu() {
  const [open, setOpen] = useState(false)
  const { role, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const nav = useNavigate()
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    const show = () => setOpen(true)
    addEventListener("keydown", key)
    addEventListener(OPEN, show)
    return () => { removeEventListener("keydown", key); removeEventListener(OPEN, show) }
  }, [])
  const run = (f: () => void) => () => { setOpen(false); f() }
  const go = (to: string) => run(() => void nav(to))
  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Menu cepat" description="Cari halaman atau tindakan">
      <Command>
        <CommandInput placeholder="Ketik halaman atau tindakan…" />
        <CommandList>
          <CommandEmpty>Tidak ada yang cocok.</CommandEmpty>
          <CommandGroup heading="Buka halaman">
            <CommandItem onSelect={go("/app/statistik")}><BarChart3 />Statistik</CommandItem>
            <CommandItem onSelect={go("/app/simulasi")}><Cpu />Simulasi Wokwi</CommandItem>
            {role !== "guest" && <>
              <CommandItem onSelect={go("/app/ringkasan")}><LayoutDashboard />Ringkasan</CommandItem>
              <CommandItem onSelect={go("/app/riwayat")}><History />Riwayat</CommandItem>
              <CommandItem onSelect={go("/app/peringatan")}><Bell />Peringatan</CommandItem>
              <CommandItem onSelect={go("/app/akun")}><UserRound />Akun dan Telegram</CommandItem>
            </>}
            {role === "admin" && <CommandItem onSelect={go("/app/pengaturan")}><Settings />Pengaturan ambang batas</CommandItem>}
          </CommandGroup>
          <CommandGroup heading="Tindakan">
            <CommandItem onSelect={run(() => setTimeout(startTour, 150))}><CircleHelp />Mulai panduan penggunaan</CommandItem>
            <CommandItem onSelect={run(() => void window.open(WOKWI_URL, "_blank", "noopener,noreferrer"))}><ExternalLink />Buka proyek Wokwi</CommandItem>
            <CommandItem onSelect={run(toggle)}>{theme === "dark" ? <Sun /> : <Moon />}{theme === "dark" ? "Pakai tema terang" : "Pakai tema gelap"}</CommandItem>
            {role === "guest"
              ? <CommandItem onSelect={go("/masuk")}><LogIn />Masuk</CommandItem>
              : <CommandItem onSelect={run(() => { void nav("/", { replace: true }); void signOut() })}><LogOut />Keluar</CommandItem>}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
