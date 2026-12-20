import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { createSource, DEFAULT_CFG, type Source } from "@/lib/data"
import { RANGE_MS, type AlarmEvent, type Cfg, type RangeKey, type Reading } from "@/lib/types"

type Dash = {
  src: Source | null
  cfg: Cfg
  setCfg: (c: Cfg) => void
  ready: boolean
  error: string | null
  latest: Reading | null
  online: boolean
  lastSeen: number | null
  now: number
  rangeKey: RangeKey
  from: number
  to: number
  rows: Reading[]
  usage: number | null
  events: AlarmEvent[]
  loadingRows: boolean
  setRange: (key: RangeKey, from?: number, to?: number) => void
  hoverT: number | null
  setHoverT: (t: number | null) => void
  tryPct: number | null
  setTryPct: (p: number | null) => void
}

const Ctx = createContext<Dash | null>(null)
export const useDash = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error("useDash di luar DashboardProvider")
  return v
}

// enabled=false (tamu): tidak memuat data monitoring sama sekali (RLS menolaknya).
export function DashboardProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [src, setSrc] = useState<Source | null>(null)
  const [cfg, setCfg] = useState<Cfg>(DEFAULT_CFG)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [latest, setLatest] = useState<Reading | null>(null)
  const [lastSeen, setLastSeen] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [rangeKey, setRangeKey] = useState<RangeKey>("24h")
  const [win, setWin] = useState(() => ({ from: Date.now() - RANGE_MS["24h"], to: Date.now() }))
  const [rows, setRows] = useState<Reading[]>([])
  const [usage, setUsage] = useState<number | null>(null)
  const [events, setEvents] = useState<AlarmEvent[]>([])
  const [loadingRows, setLoadingRows] = useState(true)
  const [hoverT, setHoverT] = useState<number | null>(null)
  const [tryPct, setTryPct] = useState<number | null>(null)
  const keyRef = useRef<RangeKey>("24h")

  const online = !!lastSeen && now - lastSeen <= cfg.offline_minutes * 60e3

  // Mulai: sumber data, konfigurasi, data terakhir, langganan realtime.
  useEffect(() => {
    let off: (() => void) | undefined
    let dead = false
    ;(async () => {
      try {
        const s = await createSource()
        if (dead) return
        setSrc(s)
        if (!enabled) {
          setReady(true)
          return
        }
        const c = await s.getConfig()
        const { reading, state } = await s.getLatest()
        if (dead) return
        setCfg(c)
        setLatest(reading)
        setLastSeen(state?.lastSeen ?? null)
        setReady(true)
        off = s.subscribe({
          onReading: (r) => {
            setLatest(r)
            setLastSeen(Date.now())
            if (keyRef.current !== "custom") {
              const to = Date.now()
              const from = to - RANGE_MS[keyRef.current]
              setWin({ from, to })
              setRows((prev) => [...prev, r].filter((x) => x.t >= from))
            }
          },
          onState: (st) => setLastSeen(st.lastSeen),
          onEvent: () => void s.getEvents(Date.now() - 30 * 86400e3).then(setEvents).catch(() => {}),
        })
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      dead = true
      off?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Detak 5 detik: status offline dan teks "x detik lalu".
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])

  // Muat riwayat tiap rentang berubah.
  useEffect(() => {
    if (!src || !enabled) return
    let dead = false
    setLoadingRows(true)
    Promise.all([src.getHistory(win.from, win.to), src.getUsage(win.from, win.to), src.getEvents(Math.min(win.from, Date.now() - 30 * 86400e3))])
      .then(([r, u, e]) => {
        if (dead) return
        setRows([...r].sort((a, b) => a.t - b.t))
        setUsage(u)
        setEvents(e)
        setError(null)
      })
      .catch((e) => !dead && setError(`Gagal memuat riwayat: ${e.message}`))
      .finally(() => !dead && setLoadingRows(false))
    return () => {
      dead = true
    }
    // win.to bergeser tiap data live masuk; muat ulang hanya saat rentang dipilih ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, rangeKey, rangeToken(rangeKey, win)])

  const setRange = useCallback((key: RangeKey, from?: number, to?: number) => {
    keyRef.current = key
    setRangeKey(key)
    setHoverT(null)
    if (key === "custom") setWin({ from: from!, to: to! })
    else {
      const t = Date.now()
      setWin({ from: t - RANGE_MS[key], to: t })
    }
  }, [])

  const value = useMemo<Dash>(
    () => ({ src, cfg, setCfg, ready, error, latest, online, lastSeen, now, rangeKey, from: win.from, to: win.to, rows, usage, events, loadingRows, setRange, hoverT, setHoverT, tryPct, setTryPct }),
    [src, cfg, ready, error, latest, online, lastSeen, now, rangeKey, win, rows, usage, events, loadingRows, setRange, hoverT, tryPct],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// Kunci muat-ulang: untuk rentang berjalan cukup berubah saat key berubah;
// untuk rentang kustom, saat tanggalnya berubah.
function rangeToken(key: RangeKey, win: { from: number; to: number }) {
  return key === "custom" ? `${win.from}-${win.to}` : key
}
