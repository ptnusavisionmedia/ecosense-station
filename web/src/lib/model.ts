import { clamp, isNum } from "@/lib/util"
import type { Cfg, Reading } from "@/lib/types"
import type { ReservoirModel } from "@/components/reservoir"

export function buildModel(cfg: Cfg, r: Reading | null, tryPct: number | null, online: boolean): ReservoirModel {
  const tried = tryPct !== null
  const water = tried ? (tryPct / 100) * cfg.reservoir_height_cm : (r?.water ?? null)
  return {
    waterCm: water,
    pct: isNum(water) ? water / cfg.reservoir_height_cm : null,
    reservoirCm: cfg.reservoir_height_cm,
    lowCm: cfg.low_water_cm,
    highCm: cfg.high_water_cm,
    distanceCm: tried ? cfg.reservoir_height_cm - (water as number) : (r?.distance ?? (isNum(r?.water) ? cfg.reservoir_height_cm - r.water : null)),
    ntu: r?.turb ?? null,
    ph: r?.ph ?? null,
    phMin: cfg.ph_min,
    phMax: cfg.ph_max,
    turbMax: cfg.turbidity_max_ntu,
    flow: r?.flow ?? null,
    online,
  }
}

export type Tone = "ok" | "warn" | "bad" | "off"
export type LevelState = { tone: Tone; text: string }

export const isPhBad = (m: ReservoirModel) => isNum(m.ph) && (m.ph < m.phMin || m.ph > m.phMax)
export const isTurbBad = (m: ReservoirModel) => isNum(m.ntu) && m.ntu > m.turbMax

export function levelState(m: ReservoirModel, history: boolean): LevelState {
  if (!m.online && !history) return { tone: "off", text: "Perangkat offline, menampilkan data terakhir" }
  if (!isNum(m.pct)) return { tone: "off", text: "Belum ada data" }
  if (m.pct >= 0.99) return { tone: "bad", text: "Penuh, air meluap" }
  if ((m.waterCm as number) >= m.highCm) return { tone: "warn", text: "Hampir penuh" }
  if ((m.waterCm as number) <= m.lowCm) return { tone: "bad", text: "Air rendah" }
  const ph = isPhBad(m), tb = isTurbBad(m)
  if (ph && tb) return { tone: "warn", text: "Level normal, pH dan kekeruhan di luar batas" }
  if (ph) return { tone: "warn", text: `Level normal, air ${(m.ph as number) < m.phMin ? "terlalu asam" : "terlalu basa"} (pH ${(m.ph as number).toFixed(1)})` }
  if (tb) return { tone: "warn", text: "Level normal, air keruh" }
  return { tone: "ok", text: "Normal" }
}

export const pctOf = (m: ReservoirModel) => (isNum(m.pct) ? clamp(m.pct, 0, 1) * 100 : null)
export const toneClass: Record<Tone, string> = {
  ok: "text-[var(--eco-ok)]",
  warn: "text-[var(--eco-warn)]",
  bad: "text-[var(--eco-bad)]",
  off: "text-muted-foreground",
}
