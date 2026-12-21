import { cva } from 'class-variance-authority'

export const topBarLinkVariants = cva(
  'relative flex h-full shrink-0 items-center justify-center px-2 whitespace-nowrap type-nav motion-safe:transition-colors after:absolute after:inset-x-1/6 after:-bottom-px after:h-0.5 after:rounded-full after:motion-safe:transition-colors lg:px-3 large-type:max-lg:px-1.5',
  {
    variants: {
      active: {
        true: 'text-link after:bg-link',
        false: 'text-muted-foreground after:bg-transparent hover:text-foreground hover:after:bg-border',
      },
    },
    defaultVariants: { active: false },
  },
)

export const topBarSearchVariants = cva(
  'ml-auto hidden h-10 w-75 items-center gap-2.5 rounded-full bg-secondary px-4 text-muted-foreground type-meta transition-colors hover:text-foreground xl:flex',
)

export const tabBarLinkVariants = cva('group/tab flex min-w-0 flex-col items-center justify-center gap-0.5 type-tab', {
  variants: {
    active: {
      true: 'text-link',
      false: 'text-muted-foreground',
    },
  },
  defaultVariants: { active: false },
})
