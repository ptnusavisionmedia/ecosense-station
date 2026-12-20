export type Reading = {
  t: number
  water: number | null
  ph: number | null
  turb: number | null
  temp: number | null
  rh: number | null
  flow: number | null
  volume: number | null
  distance: number | null
}

export type Cfg = {
  reservoir_height_cm: number
  low_water_cm: number
  high_water_cm: number
  ph_min: number
  ph_max: number
  turbidity_max_ntu: number
  offline_minutes: number
}

export type AlarmEvent = { kind: string; start: number; end: number | null }

export type RangeKey = "1h" | "24h" | "7d" | "30d" | "custom"

export const RANGE_MS: Record<Exclude<RangeKey, "custom">, number> = {
  "1h": 3600e3,
  "24h": 86400e3,
  "7d": 7 * 86400e3,
  "30d": 30 * 86400e3,
}

export type DayStat = {
  day: string
  n: number
  waterAvg: number | null
  waterMin: number | null
  waterMax: number | null
  phAvg: number | null
  phMin: number | null
  phMax: number | null
  turbAvg: number | null
  turbMax: number | null
  tempAvg: number | null
  rhAvg: number | null
  usageL: number
  alarmCount: number
  reservoirCm: number | null
}
