"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/lib/utils"

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid w-full gap-3", className)}
      {...props}
    />
  )
}

const radioGroupItemVariants = cva("", {
  variants: {
    variant: {
      default:
        "group/radio-group-item peer relative flex aspect-square size-4 shrink-0 rounded-full border border-field-edge bg-card outline-none group-has-[:focus-visible]/field-label:border-transparent group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-3.5 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary",
      tile:
        "group/tile relative grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-card outline-none transition-colors hover:border-ring focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 data-checked:border-primary data-checked:ring-2 data-checked:ring-primary",
      swatch:
        "group/swatch relative grid h-11 w-full shrink-0 place-items-center rounded-xl border border-border bg-background type-label text-foreground outline-none transition-colors hover:bg-card focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 data-checked:ring-2 data-checked:ring-primary data-checked:ring-offset-2 data-checked:ring-offset-popover",
      choice:
        "group/choice flex min-h-12 w-full items-start gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5 text-left text-card-foreground outline-none transition-colors hover:border-ring focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 data-checked:border-primary data-checked:bg-accent data-checked:text-accent-foreground data-disabled:cursor-default data-disabled:hover:border-border sm:min-h-13 sm:gap-3 sm:px-4 sm:py-3",
    },
    tone: {
      none: "",
      right: "border-success bg-success-muted text-success data-checked:border-success data-checked:bg-success-muted data-checked:text-success data-disabled:hover:border-success",
      wrong: "border-destructive bg-destructive-muted text-destructive data-checked:border-destructive data-checked:bg-destructive-muted data-checked:text-destructive data-disabled:hover:border-destructive",
    },
  },
  defaultVariants: { variant: "default", tone: "none" },
})

function RadioGroupItem({
  className,
  variant = "default",
  tone = "none",
  children,
  ...props
}: RadioPrimitive.Root.Props & VariantProps<typeof radioGroupItemVariants>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      data-variant={variant}
      data-tone={tone}
      className={cn(radioGroupItemVariants({ variant, tone }), className)}
      {...props}
    >
      {variant === "choice" || variant === "tile" || variant === "swatch" ? (
        children
      ) : (
        <RadioPrimitive.Indicator
          data-slot="radio-group-indicator"
          className="flex size-4 items-center justify-center"
        >
          <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground dark:size-2.5" />
        </RadioPrimitive.Indicator>
      )}
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem, radioGroupItemVariants }
