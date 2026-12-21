import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-7 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full [a&]:overflow-visible [button&]:overflow-visible border border-transparent px-2.5 type-label whitespace-nowrap transition-[color,background-color,border-color] duration-150 ease-out focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-4!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "border-secondary-foreground/10 bg-chip text-secondary-foreground [a]:hover:bg-chip/80",
        destructive:
          "border-destructive/20 bg-destructive-muted text-destructive focus-visible:ring-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground",
        link: "text-link underline-offset-4 hover:underline",
        success: "border-success/20 bg-success-muted text-success",
        accent: "border-accent-foreground/20 bg-accent text-accent-foreground",
        vocab: "border-pillar-vocab-foreground/15 bg-pillar-vocab text-pillar-vocab-foreground",
        exam: "border-pillar-exam-foreground/15 bg-pillar-exam text-pillar-exam-foreground",
        story: "border-pillar-story-foreground/15 bg-pillar-story text-pillar-story-foreground",
        class: "border-pillar-class-foreground/15 bg-pillar-class text-pillar-class-foreground",
        progress: "border-pillar-progress-foreground/15 bg-pillar-progress text-pillar-progress-foreground",
        award: "border-pillar-award-foreground/15 bg-pillar-award text-pillar-award-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
