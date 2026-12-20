import type { AlarmEvent, Cfg, Reading } from "./types"
export const DEFAULT_CFG: Cfg
export type Source = {
  mode: "live" | "demo"
  scenario?: string
  getConfig(): Promise<Cfg>
  getLatest(): Promise<{ reading: Reading | null; state: { lastSeen: number | null; online: boolean } | null }>
  getHistory(from: number, to: number): Promise<Reading[]>
  getUsage(from: number, to: number): Promise<number>
  getEvents(from: number): Promise<AlarmEvent[]>
  subscribe(h: {
    onReading: (r: Reading) => void
    onState: (s: { lastSeen: number | null; online: boolean }) => void
    onEvent: () => void
  }): () => void
  auth: {
    user(): Promise<{ email?: string } | null>
    isAdmin(): Promise<boolean>
    signIn(email: string, password: string): Promise<void>
    signOut(): Promise<void>
    saveConfig(cfg: Partial<Cfg>): Promise<void>
  }
}
export function createSource(): Promise<Source>
