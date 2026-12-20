import { useSyncExternalStore } from "react"

export type Theme = "light" | "dark"

// Satu sumber: kelas "dark" di <html>. Semua pemakai (sidebar, grafik, menu) ikut berubah bersamaan.
const read = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light")
const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb)
  mo.observe(document.documentElement, { attributeFilter: ["class"] })
  return () => mo.disconnect()
}
const setTheme = (t: Theme) => {
  try {
    localStorage.setItem("ecosense.theme", t)
  } catch {
    /* penyimpanan dinonaktifkan */
  }
  document.documentElement.classList.toggle("dark", t === "dark")
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read)
  return { theme, setTheme, toggle: () => setTheme(read() === "dark" ? "light" : "dark") }
}
