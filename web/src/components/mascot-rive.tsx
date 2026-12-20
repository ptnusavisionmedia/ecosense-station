import { useEffect, useState, type ReactNode } from "react"
import { RuntimeLoader, useRive, useViewModelInstanceNumber } from "@rive-app/react-canvas"
import wasmUrl from "@rive-app/canvas/rive.wasm?url"
import type { Mood } from "@/components/mascot"

// Wasm disajikan dari situs sendiri (CSP tidak mengizinkan CDN).
RuntimeLoader.setWasmUrl(wasmUrl)

// Urutan sama dengan kondisi "mood" di state machine Tirta (rive/tirta/scene.rml).
const MOOD: Record<Mood, number> = { halo: 0, senang: 1, waspada: 2, meluap: 3, keruh: 4, tidur: 5 }

export default function RiveMascot({ mood, level, fallback, onFail }: { mood: Mood; level: number; fallback: ReactNode; onFail: () => void }) {
  const [ready, setReady] = useState(false)
  const { rive, RiveComponent } = useRive({
    src: "/mascot/tirta.riv",
    artboard: "Tirta",
    stateMachines: "Tirta",
    autoplay: true,
    autoBind: true,
    onLoad: () => setReady(true),
    onLoadError: onFail,
  })
  const vm = rive?.viewModelInstance
  const { setValue: setMood } = useViewModelInstanceNumber("mood", vm)
  const { setValue: setLevel } = useViewModelInstanceNumber("level", vm)
  useEffect(() => setMood(MOOD[mood]), [mood, setMood, vm])
  useEffect(() => setLevel(level), [level, setLevel, vm])
  return (
    <div className="relative size-full">
      {!ready && <div className="absolute inset-0">{fallback}</div>}
      <RiveComponent className="size-full cursor-pointer" />
    </div>
  )
}
