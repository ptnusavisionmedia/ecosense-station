export const clamp: (v: number, lo: number, hi: number) => number
export const isNum: (v: unknown) => v is number
export function fmt(v: number | null | undefined, digits?: number): string
export const fmtTime: (t: number) => string
export const fmtDay: (t: number) => string
export const fmtFull: (t: number) => string
export function ago(ms: number): string
export function nearestIndex(arr: { t: number }[], t: number): number
export function usageFromVolumes(volumes: (number | null)[]): number
