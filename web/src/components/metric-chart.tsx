import { useEffect, useMemo, useRef } from "react"
import * as echarts from "echarts/core"
import { LineChart, ScatterChart } from "echarts/charts"
import { AriaComponent, GridComponent, MarkAreaComponent, MarkLineComponent, MarkPointComponent, TooltipComponent, VisualMapComponent } from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"
import { fmt, isNum } from "@/lib/util"
import type { Reading } from "@/lib/types"
import { useTheme } from "@/hooks/use-theme"

echarts.use([LineChart, ScatterChart, GridComponent, TooltipComponent, MarkAreaComponent, MarkLineComponent, MarkPointComponent, VisualMapComponent, AriaComponent, CanvasRenderer])

type Props = {
  rows: Reading[]
  field: keyof Reading
  label: string
  unit?: string
  digits?: number
  // Rentang aman: bagian di luarnya digambar merah, rentangnya diberi pita hijau.
  safe?: { lo?: number; hi?: number }
  hoverT?: number | null
  height?: number
}

const hhmm = (t: number) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":")

export function MetricChart({ rows, field, label, unit = "", digits = 1, safe, hoverT = null, height = 72 }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  const { theme } = useTheme()

  const data = useMemo(() => rows.filter((r) => isNum(r[field])).map((r) => [r.t, r[field] as number] as [number, number]), [rows, field])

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
  }, [data.length < 2])

  useEffect(() => {
    const c = chart.current
    if (!c || data.length < 2) return
    const dark = theme === "dark"
    const line = dark ? "#4aa3e6" : "#1f74b3"
    const bad = dark ? "#eb6b6b" : "#c62f2f"
    const ok = dark ? "#4cb782" : "#1a7f37"
    const text = dark ? "#8a8f98" : "#6b6f76"
    const grid = dark ? "#26272a" : "#e6e7e9"

    const vals = data.map((d) => d[1])
    const lo = Math.min(...vals), hi = Math.max(...vals)
    const loIdx = vals.indexOf(lo), hiIdx = vals.indexOf(hi)
    const last = data[data.length - 1]
    // Sumbu Y mencakup rentang aman supaya terlihat seberapa jauh nilai keluar batas.
    const yLo = Math.min(lo, safe?.lo ?? lo), yHi = Math.max(hi, safe?.hi ?? hi)
    const pad = (yHi - yLo || 1) * 0.18
    const flat = hi === lo
    const outside = (v: number) => (safe?.lo !== undefined && v < safe.lo) || (safe?.hi !== undefined && v > safe.hi)
    const lastBad = outside(last[1])

    const pieces: { gt?: number; gte?: number; lt?: number; lte?: number; color: string }[] = []
    if (safe?.lo !== undefined) pieces.push({ lt: safe.lo, color: bad })
    pieces.push({ gte: safe?.lo ?? -1e9, lte: safe?.hi ?? 1e9, color: line })
    if (safe?.hi !== undefined) pieces.push({ gt: safe.hi, color: bad })

    const markArea: unknown[] = []
    if (safe && (safe.lo !== undefined || safe.hi !== undefined)) {
      markArea.push([{ yAxis: safe.lo ?? "min", itemStyle: { color: ok, opacity: 0.1 } }, { yAxis: safe.hi ?? "max" }])
    }
    const markLine: unknown[] = []
    // Batas atas dilabeli di atas garisnya, batas bawah di bawah garisnya, supaya tidak menimpa data.
    for (const [v, pos] of [[safe?.lo, "insideEndBottom"], [safe?.hi, "insideEndTop"]] as const) {
      if (v === undefined) continue
      markLine.push({ yAxis: v, lineStyle: { color: ok, type: "dashed", width: 1, opacity: 0.65 }, label: { show: true, position: pos, color: text, fontSize: 10, formatter: () => `batas ${fmt(v, digits)}` } })
    }
    if (hoverT !== null) markLine.push({ xAxis: hoverT, lineStyle: { color: text, type: "solid", width: 1, opacity: 0.7 }, label: { show: false } })
    const edge = (v: number) => ({ symbol: "circle", symbolSize: 5, itemStyle: { color: outside(v) ? bad : line }, label: { show: true, color: text, fontSize: 10, formatter: () => fmt(v, digits), position: "top" as const, distance: 3 } })

    c.setOption(
      {
        animation: false,
        aria: { enabled: true, label: { description: `${label}, grafik riwayat. Terendah ${fmt(lo, digits)}${unit}, tertinggi ${fmt(hi, digits)}${unit}, terakhir ${fmt(last[1], digits)}${unit}.` } },
        grid: { left: 6, right: 6, top: 16, bottom: 16 },
        tooltip: {
          trigger: "axis", confine: true, axisPointer: { type: "line", lineStyle: { color: text, opacity: 0.5 } },
          backgroundColor: dark ? "#1f2022" : "#17181a", borderWidth: 0, textStyle: { color: "#f7f8f8", fontSize: 12 },
          formatter: (p: unknown) => {
            const it = (p as { value: [number, number]; seriesName: string }[]).find((x) => x.seriesName === label)
            if (!it) return ""
            const flag = outside(it.value[1]) ? ` <span style="color:${bad}">· di luar batas</span>` : ""
            return `${hhmm(it.value[0])} WIB<br/><b>${fmt(it.value[1], digits)}${unit ? " " + unit : ""}</b>${flag}`
          },
        },
        xAxis: { type: "time", boundaryGap: false, axisTick: { show: false }, axisLine: { lineStyle: { color: grid } }, splitLine: { show: false }, axisLabel: { color: text, fontSize: 10, hideOverlap: true, formatter: (v: number) => hhmm(v), showMinLabel: true, showMaxLabel: true, alignMinLabel: "left", alignMaxLabel: "right" }, splitNumber: 3 },
        yAxis: { type: "value", show: false, min: yLo - pad * (flat ? 2 : 2.4), max: yHi + pad * (flat ? 2 : 1.2) },
        visualMap: { show: false, type: "piecewise", dimension: 1, seriesIndex: 0, pieces, outOfRange: { color: line } },
        series: [
          {
            name: label, type: "line", data, sampling: "lttb", showSymbol: false, smooth: 0.15, lineStyle: { width: 1.75 },
            areaStyle: { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: line }, { offset: 1, color: line }] }, opacity: 0.1 },
            emphasis: { disabled: true },
            markArea: { silent: true, data: markArea },
            markLine: { silent: true, symbol: "none", animation: false, data: markLine },
            markPoint: flat ? undefined : { silent: true, data: [{ coord: data[loIdx], ...edge(lo), label: { ...edge(lo).label, position: "bottom" as const } }, { coord: data[hiIdx], ...edge(hi) }] },
            z: 3,
          },
          { name: `${label}-terakhir`, type: "scatter", data: [last], symbolSize: 8, itemStyle: { color: lastBad ? bad : line, borderColor: dark ? "#111214" : "#ffffff", borderWidth: 2 }, silent: true, tooltip: { show: false }, z: 4 },
        ],
      },
      true,
    )
  }, [data, theme, safe?.lo, safe?.hi, hoverT, label, unit, digits])

  if (data.length < 2) {
    return <div style={{ height }} className="grid place-items-center rounded-md bg-muted/40 text-xs text-muted-foreground">Menunggu riwayat data</div>
  }
  return <div ref={el} style={{ height }} className="w-full" role="img" aria-label={`${label}, grafik riwayat`} />
}
