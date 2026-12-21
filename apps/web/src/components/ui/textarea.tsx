import * as React from "react"
import { cn } from "@/shared/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-22 w-full resize-none rounded-2xl border border-field-edge bg-secondary inset-shadow-field px-4 py-2.5 type-input transition-[color,box-shadow,background-color,border-color] duration-150 ease-out outline-none placeholder:text-subtle-foreground hover:border-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:inset-shadow-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
