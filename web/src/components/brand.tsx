import { Droplet } from "lucide-react"
import { Link } from "react-router"

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 font-semibold">
      <Droplet className="size-5 text-primary" aria-hidden="true" />
      EcoSense Station
    </Link>
  )
}
