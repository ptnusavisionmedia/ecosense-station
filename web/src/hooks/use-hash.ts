import { useEffect, useState } from "react"

export const VIEWS = ["ringkasan", "riwayat", "peringatan", "pengaturan"] as const
export type View = (typeof VIEWS)[number]

function read(): View {
  const h = location.hash.slice(1)
  return (VIEWS as readonly string[]).includes(h) ? (h as View) : "ringkasan"
}

export function useView(): View {
  const [v, setV] = useState<View>(read)
  useEffect(() => {
    const on = () => {
      setV(read())
      window.scrollTo(0, 0)
    }
    addEventListener("hashchange", on)
    return () => removeEventListener("hashchange", on)
  }, [])
  return v
}
