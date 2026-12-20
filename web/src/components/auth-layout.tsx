import type { ReactNode } from "react"
import { Link } from "react-router"
import { ArrowLeft } from "lucide-react"
import { Backdrop } from "@/components/backdrop"
import { Brand } from "@/components/brand"
import { DemoReservoir } from "@/components/demo-reservoir"

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-6 p-6 md:p-10">
        <div className="flex items-center justify-between">
          <Brand />
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Beranda
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
      <aside className="relative isolate hidden flex-col justify-center gap-6 overflow-hidden bg-secondary/40 p-10 lg:flex" aria-label="Ilustrasi waduk">
        <Backdrop />
        <div className="relative mx-auto w-full max-w-xl text-foreground">
          <DemoReservoir />
          <h2 className="mt-8 text-2xl font-bold tracking-tight">Pantau waduk dari mana saja.</h2>
          <p className="mt-2 text-muted-foreground">Tinggi air, pH, kekeruhan, debit, suhu, dan kelembapan tampil langsung, lengkap dengan peringatan ke Telegram saat ada yang tidak wajar.</p>
        </div>
      </aside>
    </div>
  )
}
