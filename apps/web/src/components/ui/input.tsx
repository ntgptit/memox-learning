import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/lib/utils"

const inputVariants = cva(
  "w-full min-w-0 rounded-2xl border border-field-edge bg-secondary px-4 py-1 type-input transition-[color,box-shadow,background-color,border-color] duration-150 ease-out outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:type-label file:text-foreground placeholder:text-subtle-foreground hover:border-muted-foreground focus-visible:border-ring focus-visible:bg-card disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50",
  {
    variants: {
      size: {
        default: "h-11",
        compact: "h-9 pointer-coarse:h-11",
        inline: "h-8 rounded-lg px-2.5 py-0",
      },
      tone: {
        default: "",
        valid: "border-success bg-success-muted text-success",
      },
    },
    defaultVariants: {
      size: "default",
      tone: "default",
    },
  }
)

function Input({ className, type, size = "default", tone = "default", ...props }: Omit<React.ComponentProps<"input">, "size"> & VariantProps<typeof inputVariants>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      data-size={size}
      className={cn(inputVariants({ size, tone }), className)}
      {...props}
    />
  )
}

export { Input, inputVariants }
