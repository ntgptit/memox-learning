import { cn } from "@/shared/lib/utils"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, label, ...props }: React.ComponentProps<"svg"> & { label?: string }) {
  const named = label === undefined ? { "aria-hidden": true } : { role: "status", "aria-label": label }
  return (
    <Loader2Icon data-slot="spinner" {...named} className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }
