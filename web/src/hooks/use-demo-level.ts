import { useEffect, useState } from "react"

// Ilustrasi (bukan data sungguhan) untuk landing dan halaman login:
// level air naik-turun pelan, kekeruhan dan debit ikut berubah.
export function useDemoLevel(periodMs = 24000) {
  const [t, setT] = useState(0)
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) return
    const id = setInterval(() => setT((x) => x + 1500), 1500)
    return () => clearInterval(id)
  }, [])
  const phase = (2 * Math.PI * t) / periodMs
  const pct = 0.5 + 0.32 * Math.sin(phase)
  return { pct, ntu: 14 + 10 * (1 + Math.sin(phase * 2.3)), flow: 1.2 + 1.2 * (1 + Math.sin(phase + 1)), ph: 7.2 + 0.4 * Math.sin(phase * 1.7) }
}
