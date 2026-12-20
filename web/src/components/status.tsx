import { AlertTriangle, CheckCircle2, Info } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ago } from "@/lib/util"
import { useDash } from "@/lib/dashboard"
import { toneClass, type Tone } from "@/lib/model"
import { cn } from "@/lib/utils"

export function ToneIcon({ tone, className }: { tone: Tone; className?: string }) {
  const Icon = tone === "ok" ? CheckCircle2 : tone === "off" ? Info : AlertTriangle
  return <Icon className={cn("size-4 shrink-0", toneClass[tone], className)} aria-hidden="true" />
}

export function LiveBadge({ className }: { className?: string }) {
  const { latest, online, lastSeen, now, ready } = useDash()
  const state = !ready || !latest ? "wait" : online ? "online" : "offline"
  const text =
    state === "wait" ? "Menunggu data" : state === "online" ? `Langsung · ${ago(now - (lastSeen ?? now))}` : `Offline · terakhir ${lastSeen ? ago(now - lastSeen) : "—"}`
  return (
    <Badge variant="outline" role="status" aria-live="polite" className={cn("h-7 gap-2 px-3 font-medium", state === "offline" && "text-[var(--eco-bad)]", className)}>
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full", state === "online" ? "bg-[var(--eco-ok)] animate-pulse" : state === "offline" ? "bg-[var(--eco-bad)]" : "bg-muted-foreground")}
      />
      {text}
    </Badge>
  )
}
