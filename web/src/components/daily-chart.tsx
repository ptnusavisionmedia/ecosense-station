import { useEffect, useRef } from "react"
import * as echarts from "echarts/core"
import { BarChart, LineChart } from "echarts/charts"
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"
import { fmt } from "@/lib/util"
import type { DayStat } from "@/lib/types"
import { useTheme } from "@/hooks/use-theme"

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, AriaComponent, CanvasRenderer])

export type DailySeries = {
  name: string
  type: "line" | "bar"
  color: [string, string]
  get: (d: DayStat) => number | null
  // Pita rentang (terendah–tertinggi) di belakang garis rata-rata.
  band?: { lo: (d: DayStat) => number | null; hi: (d: DayStat) => number | null }
}

type Props = { days: DayStat[]; series: DailySeries[]; unit?: string; digits?: number; height: number; label: string }

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })

export function DailyChart({ days, series, unit = "", digits = 1, height, label }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    if (!el.current) return
    const c = echarts.init(el.current)
    chart.current = c
    const ro = new ResizeObserver(() => c.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      c.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    const c = chart.current
    if (!c) return
    const dark = theme === "dark"
    const text = dark ? "#9bb0c0" : "#4a6073"
    const grid = dark ? "#1f3345" : "#e3eaef"
    const xs = days.map((d) => d.day)
    const out: unknown[] = []
    series.forEach((s, i) => {
      const col = dark ? s.color[1] : s.color[0]
      if (s.band) {
        out.push(
          { name: `_lo${i}`, type: "line", stack: `band${i}`, data: days.map((d) => s.band!.lo(d)), symbol: "none", lineStyle: { opacity: 0 }, silent: true },
          { name: `_hi${i}`, type: "line", stack: `band${i}`, data: days.map((d) => { const lo = s.band!.lo(d), hi = s.band!.hi(d); return lo === null || hi === null ? null : hi - lo }), symbol: "none", lineStyle: { opacity: 0 }, areaStyle: { color: col, opacity: 0.14 }, silent: true },
        )
      }
      out.push({
        name: s.name, type: s.type, data: days.map((d) => s.get(d)),
        showSymbol: s.type === "line" && days.length <= 31, symbolSize: 5, itemStyle: { color: col }, lineStyle: { width: 2, color: col },
        barMaxWidth: 22, emphasis: { focus: "series" },
      })
    })
    c.setOption(
      {
        animation: false,
        aria: { enabled: true, label: { description: label } },
        grid: { left: 44, right: 12, top: 16, bottom: 28 },
        tooltip: {
          trigger: "axis", confine: true, axisPointer: { type: "shadow", shadowStyle: { opacity: 0.08 } },
          backgroundColor: dark ? "#e8f0f5" : "#0f2a3d", borderWidth: 0, textStyle: { color: dark ? "#0b1620" : "#fff", fontSize: 12 },
          formatter: (p: unknown) => {
            const items = (p as { dataIndex: number; seriesName: string; value: number | null; marker: string }[]).filter((x) => !x.seriesName.startsWith("_"))
            if (!items.length) return ""
            const d = days[items[0].dataIndex]
            const lines = items.map((x) => {
              const s = series.find((q) => q.name === x.seriesName)
              const range = s?.band ? ` (${fmt(s.band.lo(d), digits)}–${fmt(s.band.hi(d), digits)})` : ""
              return `${x.marker}${x.seriesName}: <b>${fmt(x.value, digits)}${unit ? " " + unit : ""}</b>${range}`
            })
            return `${dayLabel(d.day)}<br/>${lines.join("<br/>")}`
          },
        },
        xAxis: { type: "category", data: xs, axisTick: { show: false }, axisLine: { lineStyle: { color: grid } }, axisLabel: { color: text, fontSize: 11, hideOverlap: true, formatter: dayLabel } },
        yAxis: { type: "value", scale: series[0]?.type === "line", axisLabel: { color: text, fontSize: 11 }, splitLine: { lineStyle: { color: grid } }, splitNumber: 4, minInterval: unit === "" && digits === 0 ? 1 : undefined },
        series: out,
      },
      true,
    )
  }, [days, series, unit, digits, label, theme])

  return <div ref={el} style={{ height }} className="w-full" role="img" aria-label={label} />
}
