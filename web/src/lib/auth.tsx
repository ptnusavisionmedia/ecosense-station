import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { createSource, type AuthUser, type Source } from "@/lib/data"

export type Role = "guest" | "member" | "admin"

type Auth = {
  src: Source | null
  user: AuthUser | null
  role: Role
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<{ needsConfirm: boolean }>
  signOut: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)
export const useAuth = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAuth di luar AuthProvider")
  return v
}

// Peran: tamu (tanpa sesi), member (sesi terkonfirmasi), admin (ada di tabel admins).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [src, setSrc] = useState<Source | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [role, setRole] = useState<Role>("guest")
  const [loading, setLoading] = useState(true)

  const apply = useCallback(async (s: Source, u: AuthUser | null) => {
    setUser(u)
    setRole(u ? ((await s.auth.isAdmin()) ? "admin" : "member") : "guest")
    setLoading(false)
  }, [])

  useEffect(() => {
    let off: (() => void) | undefined
    let dead = false
    void createSource().then(async (s) => {
      if (dead) return
      setSrc(s)
      await apply(s, await s.auth.user())
      if (!dead) off = s.auth.onChange((u) => void apply(s, u))
    })
    return () => {
      dead = true
      off?.()
    }
  }, [apply])

  const value = useMemo<Auth>(
    () => ({
      src,
      user,
      role,
      loading,
      signIn: async (e, p) => void (await src!.auth.signIn(e, p)),
      signUp: (e, p) => src!.auth.signUp(e, p),
      signOut: async () => void (await src!.auth.signOut()),
    }),
    [src, user, role, loading],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
