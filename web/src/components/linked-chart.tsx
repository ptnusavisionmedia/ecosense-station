import { useEffect, useRef } from "react"
import * as echarts from "echarts/core"
import { LineChart } from "echarts/charts"
import { AriaComponent, GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components"
import { CanvasRenderer } from "echarts/renderers"
import { fmt, fmtDay, fmtFull, fmtTime, isNum } from "@/lib/util"
import type { Reading } from "@/lib/types"
import { useTheme } from "@/hooks/use-theme"

echarts.use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, AriaComponent, CanvasRenderer])

export type Threshold = { v: number; label: string; tone: "bad" | "warn" }

type Props = {
  rows: Reading[]
  field: keyof Reading
  label: string
  color: [string, string] // [terang, gelap]
  unit?: string
  digits?: number
  y?: [number, number]
  area?: boolean
  thresholds?: Threshold[]
  from: number
  to: number
  height: number
  hoverT: number | null
  onHover: (t: number | null) => void
}

// Sisipkan null di tiap celah data supaya garis putus, bukan disambung.
function toSeries(rows: Reading[], field: keyof Reading) {
  const pts = rows.filter((r) => isNum(r[field])).map((r) => [r.t, r[field] as number] as [number, number | null])
  if (pts.length < 2) return pts
  const d = pts.slice(1).map((p, i) => p[0] - pts[i][0]).sort((a, b) => a - b)
  const gap = Math.max(d[d.length >> 1] * 4, 30_000)
  const out: [number, number | null][] = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][0] - pts[i - 1][0] > gap) out.push([pts[i - 1][0] + 1, null])
    out.push(pts[i])
  }
  return out
}

export function LinkedChart({ rows, field, label, color, unit = "", digits = 1, y, area, thresholds = [], from, to, height, hoverT, onHover }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)
  const hover = useRef(onHover)
  const syncing = useRef(false)
  hover.current = onHover
  const { theme } = useTheme()
  const [c0, c1] = color
  const y0 = y?.[0]
  const y1 = y?.[1]

  useEffect(() => {
    if (!el.current) return
    const c = echarts.init(el.current, undefined, { renderer: "canvas" })
    chart.current = c
    c.on("updateAxisPointer", (e: unknown) => {
      if (syncing.current) return
      const v = (e as { axesInfo?: { value: number }[] }).axesInfo?.[0]?.value
      if (typeof v === "number") hover.current(v)
    })
    c.getZr().on("globalout", () => {
      if (!syncing.current) hover.current(null)
    })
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
    const line = dark ? c1 : c0
    const tone = (k: "bad" | "warn") => (k === "bad" ? (dark ? "#ff8a80" : "#b3261e") : dark ? "#f0b24a" : "#a15c00")
    const span = to - from
    c.setOption(
      {
        animation: false,
        aria: { enabled: true, label: { description: label } },
        grid: { left: 44, right: 12, top: 12, bottom: 26 },
        axisPointer: { link: [{ xAxisIndex: "all" }] },
        tooltip: {
          trigger: "axis",
          confine: true,
          axisPointer: { type: "line", lineStyle: { color: text }, snap: true },
          backgroundColor: dark ? "#e8f0f5" : "#0f2a3d",
          borderWidth: 0,
          textStyle: { color: dark ? "#0b1620" : "#ffffff", fontSize: 12 },
          formatter: (p: unknown) => {
            const a = (p as { value: [number, number] }[])[0]
            return a ? `${fmt(a.value[1], digits)}${unit ? " " + unit : ""} · ${fmtFull(a.value[0])}` : ""
          },
        },
        xAxis: {
          type: "time",
          min: from,
          max: to,
          axisLine: { lineStyle: { color: grid } },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { color: text, fontSize: 11, hideOverlap: true, formatter: (v: number) => (span <= 2 * 86400e3 ? fmtTime(v) : fmtDay(v)) },
        },
        yAxis: {
          type: "value",
          min: y0,
          max: y1,
          scale: y0 === undefined,
          axisLabel: { color: text, fontSize: 11 },
          splitLine: { lineStyle: { color: grid } },
          splitNumber: 4,
        },
        series: [
          {
            type: "line",
            data: toSeries(rows, field),
            showSymbol: false,
            symbolSize: 6,
            smooth: false,
            connectNulls: false,
            lineStyle: { width: 2, color: line },
            itemStyle: { color: line },
            areaStyle: area ? { color: line, opacity: 0.12 } : undefined,
            emphasis: { disabled: true },
            markLine: thresholds.length
              ? {
                  silent: true,
                  symbol: "none",
                  animation: false,
                  data: thresholds.map((t) => ({
                    yAxis: t.v,
                    lineStyle: { color: tone(t.tone), type: "dashed", width: 1.5 },
                    label: { formatter: t.label, color: tone(t.tone), position: "insideEndTop", fontSize: 11 },
                  })),
                }
              : undefined,
          },
        ],
      },
      true,
    )
  }, [rows, field, label, c0, c1, unit, digits, y0, y1, area, thresholds, from, to, theme])

  // Ikuti kursor dari grafik lain: gambar penunjuk dan tooltip di waktu yang sama.
  useEffect(() => {
    const c = chart.current
    if (!c) return
    syncing.current = true
    try {
      if (hoverT === null) {
        c.dispatchAction({ type: "hideTip" })
      } else {
        const px = c.convertToPixel({ xAxisIndex: 0 }, hoverT)
        if (Number.isFinite(px)) c.dispatchAction({ type: "showTip", x: px, y: height / 2 })
      }
    } finally {
      syncing.current = false
    }
  }, [hoverT, height])

  return <div ref={el} style={{ height }} className="w-full touch-pan-y" role="img" aria-label={label} />
}
