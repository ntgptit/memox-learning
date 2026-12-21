import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/lib/utils"

const buttonVariantClasses = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding type-button whitespace-nowrap transition-[color,background-color,border-color,box-shadow,translate,scale,opacity] duration-150 ease-out outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 motion-safe:active:not-aria-[haspopup]:translate-y-px motion-safe:active:not-aria-[haspopup]:scale-98 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-primary hover:bg-primary/90 active:bg-primary disabled:shadow-none md:shadow-primary-lg md:disabled:shadow-none",
        outline:
          "border-input bg-card text-foreground shadow-card-rest hover:border-field-edge/50 hover:bg-secondary hover:shadow-card-hover active:shadow-xs disabled:shadow-none aria-expanded:bg-secondary",
        secondary:
          "bg-accent text-accent-foreground hover:inset-ring hover:inset-ring-accent-foreground/20 active:inset-ring active:inset-ring-accent-foreground/30 aria-expanded:bg-accent",
        ghost:
          "text-link hover:bg-accent hover:text-accent-foreground active:bg-accent/70 aria-expanded:bg-accent aria-expanded:text-accent-foreground",
        quiet:
          "text-muted-foreground hover:bg-secondary hover:text-foreground aria-expanded:bg-secondary",
        destructive:
          "border-destructive/30 bg-card text-destructive hover:bg-destructive-muted focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
        link: "text-link underline-offset-4 hover:underline motion-safe:active:not-aria-[haspopup]:scale-100",
        right: "bg-success-muted text-success hover:bg-success-muted/80",
        wrong: "bg-destructive-muted text-destructive hover:bg-destructive-muted/80",
        choice:
          "justify-start rounded-2xl border-border bg-card text-left text-foreground whitespace-normal hover:bg-secondary data-[feedback=correct]:border-success data-[feedback=correct]:bg-success-muted data-[feedback=correct]:text-success data-[feedback=wrong]:border-destructive data-[feedback=wrong]:bg-destructive-muted data-[feedback=wrong]:text-destructive",
        remembered: "rounded-2xl border-success/25 bg-success-muted text-success hover:bg-success-muted/80",
        forgot: "rounded-2xl border-destructive/25 bg-destructive-muted text-destructive hover:bg-destructive-muted/80",
        day: "rounded-lg type-label text-muted-foreground tabular-nums hover:bg-secondary data-studied:bg-accent data-studied:not-data-selected:text-accent-foreground data-selected:border-primary data-selected:text-foreground data-selected:inset-ring data-selected:inset-ring-primary",
        row: "w-full justify-start rounded-none text-left text-foreground whitespace-normal hover:bg-accent/60 focus-visible:border-transparent focus-visible:ring-inset motion-safe:active:not-aria-[haspopup]:scale-100",
        key: "rounded-sm bg-key text-foreground shadow-key active:bg-accent motion-safe:active:not-aria-[haspopup]:scale-100",
        "key-number": "rounded-sm bg-key-number text-foreground shadow-key active:bg-accent motion-safe:active:not-aria-[haspopup]:scale-100",
        "key-modifier": "rounded-sm bg-key-modifier text-foreground shadow-key active:bg-accent motion-safe:active:not-aria-[haspopup]:scale-100",
        "key-on": "rounded-sm bg-accent text-accent-foreground shadow-key motion-safe:active:not-aria-[haspopup]:scale-100",
      },
      size: {
        tile: "h-auto min-h-14 gap-3 px-4 py-3 md:min-h-16",
        row: "h-auto min-h-16 gap-3 px-4 py-3.5 md:gap-3.5 md:px-5",
        lg: "h-12 gap-2 px-6 has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5 md:h-13 [&_svg:not([class*='size-'])]:size-5",
        default:
          "h-11 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 [&_svg:not([class*='size-'])]:size-5",
        sm: "h-9 gap-1.5 px-4 type-label has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-11 [&_svg:not([class*='size-'])]:size-5.5",
        "icon-sm": "size-9 [&_svg:not([class*='size-'])]:size-5",
        "icon-lg": "size-12 [&_svg:not([class*='size-'])]:size-6",
        key: "h-11 min-w-0 gap-0 px-0 [&_svg:not([class*='size-'])]:size-5",
        "key-sm": "h-8 min-w-0 gap-0 px-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function buttonVariants(props?: Parameters<typeof buttonVariantClasses>[0]): string {
  return cn(buttonVariantClasses(props))
}

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
