import { cn } from "@/lib/utils"

const BUBBLES = [[6, 18, 9, 0], [14, 26, 16, 6], [23, 14, 11, 11], [33, 30, 8, 3], [44, 20, 14, 9], [53, 34, 10, 14], [62, 16, 12, 5], [71, 28, 7, 12], [80, 22, 15, 2], [88, 32, 9, 8], [94, 15, 13, 15]]

// Latar bertema air: cahaya, kisi halus, gelembung naik, dan gelombang di dasar.
// Bergerak pelan mengikuti gulir lewat variabel --sp dari useScrollFx.
export function Backdrop({ className, fixed = false }: { className?: string; fixed?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("backdrop pointer-events-none inset-0 overflow-hidden", fixed ? "fixed" : "absolute", className)}>
      <div className="backdrop-glow" />
      <div className="backdrop-grid" />
      {BUBBLES.map(([x, s, d, delay], i) => <span key={i} className="backdrop-bubble" style={{ left: `${x}%`, width: s, height: s, animationDuration: `${d + 12}s`, animationDelay: `-${delay * 2}s` }} />)}
      <svg className="backdrop-waves" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <path className="w1" d="M0 120 C160 70 320 70 480 120 S800 170 960 120 1280 70 1440 120 1760 170 1920 120 V220 H0Z" />
        <path className="w2" d="M0 150 C180 110 300 110 480 150 S780 190 960 150 1260 110 1440 150 1740 190 1920 150 V220 H0Z" />
      </svg>
    </div>
  )
}
