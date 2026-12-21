import * as React from "react"
import { cn } from "@/shared/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 md:min-h-22 w-full resize-none rounded-2xl border border-field-edge bg-secondary px-4 py-2.5 type-input transition-[color,box-shadow,background-color,border-color] duration-150 ease-out outline-none placeholder:text-subtle-foreground hover:border-muted-foreground focus-visible:border-ring focus-visible:bg-card disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
