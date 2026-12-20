import type { AlarmEvent, Cfg, DayStat, Reading } from "./types"
export const DEFAULT_CFG: Cfg
export type AuthUser = { email?: string }
export type Source = {
  mode: "live" | "demo"
  scenario?: string
  getConfig(): Promise<Cfg>
  getLatest(): Promise<{ reading: Reading | null; state: { lastSeen: number | null; online: boolean } | null }>
  getHistory(from: number, to: number): Promise<Reading[]>
  getUsage(from: number, to: number): Promise<number>
  getEvents(from: number): Promise<AlarmEvent[]>
  getPublicStats(days: number): Promise<DayStat[]>
  subscribe(h: {
    onReading: (r: Reading) => void
    onState: (s: { lastSeen: number | null; online: boolean }) => void
    onEvent: () => void
  }): () => void
  telegram: {
    createCode(): Promise<string>
    status(): Promise<boolean>
    unlink(): Promise<void>
  }
  auth: {
    user(): Promise<AuthUser | null>
    isAdmin(): Promise<boolean>
    onChange(cb: (u: AuthUser | null) => void): () => void
    signIn(email: string, password: string): Promise<void>
    signUp(email: string, password: string): Promise<{ needsConfirm: boolean }>
    signOut(): Promise<void>
    saveConfig(cfg: Partial<Cfg>): Promise<void>
  }
}
export function createSource(): Promise<Source>
