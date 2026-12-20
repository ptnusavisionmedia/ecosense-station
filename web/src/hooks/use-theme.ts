import { useCallback, useEffect, useState } from "react"

export type Theme = "light" | "dark"


export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.classList.contains("dark") ? "dark" : "light"))
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
  }, [theme])
  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem("ecosense.theme", t)
    } catch {
      /* penyimpanan dinonaktifkan */
    }
    setThemeState(t)
  }, [])
  return { theme, setTheme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") }
}

