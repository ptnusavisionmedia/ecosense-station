import { Link, type LinkProps } from "react-router"
import { Button } from "@/components/ui/button"

type Props = Omit<React.ComponentProps<typeof Button>, "render" | "nativeButton"> & { to: LinkProps["to"]; state?: LinkProps["state"] }

// Tombol yang merender <a> (navigasi), bukan <button>.
export function LinkButton({ to, state, ...props }: Props) {
  return <Button nativeButton={false} render={<Link to={to} state={state} />} {...props} />
}
