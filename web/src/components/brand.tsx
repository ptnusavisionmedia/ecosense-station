import { Link } from "react-router"

// Logo EcoSense Station: tetesan air dengan permukaan bergelombang di lencana indigo.
// Dibuat di VectorCraft; sumber ada di public/brand/logo-mark.svg.
export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" className={className} role="img" aria-label="Logo EcoSense Station">
      <path d="M58 0 L198 0 C230.033 0 256 25.967 256 58 L256 198 C256 230.033 230.033 256 198 256 L58 256 C25.967 256 0 230.033 0 198 L0 58 C0 25.967 25.967 0 58 0 Z" fill="#5e6ad2" />
      <path d="M128 38 C128 38 70 100 70 152 C70 184.033 95.967 210 128 210 C160.033 210 186 184.033 186 152 C186 100 128 38 128 38 Z" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M70 152 C88 138 108 166 128 152 C148 138 168 166 186 152 C186 184.033 160.033 210 128 210 C95.967 210 70 184.033 70 152 Z" fill="#ffffff" />
    </svg>
  )
}

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex min-h-10 items-center gap-2.5 text-[15px] font-[590] tracking-tight">
      <LogoMark className="size-6" />
      EcoSense Station
    </Link>
  )
}
