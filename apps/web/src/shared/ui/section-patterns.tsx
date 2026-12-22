import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export interface SectionHeadingProps {
  id?: string
  title: string
  description?: string
  part?: string
  tools?: ReactNode
  more?: ReactNode
  className?: string
}

export function SectionHeading({ id, title, description, part, tools, more, className }: SectionHeadingProps) {
  return (
    <div data-slot="section-heading" data-part={part} className={cn('flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2', className)}>
      {description === undefined ? (
        <h2 id={id} data-part={part === undefined ? undefined : `${part}/h2`} className="type-heading text-foreground md:flex-1">
          {title}
        </h2>
      ) : (
        <div className="flex min-w-0 flex-col gap-0.5 md:flex-1">
          <h2 id={id} data-part={part === undefined ? undefined : `${part}/h2`} className="type-heading text-foreground">
            {title}
          </h2>
          <p data-part={part === undefined ? undefined : `${part}/meta`} className="type-meta text-muted-foreground">
            {description}
          </p>
        </div>
      )}
      {tools}
      {more}
    </div>
  )
}

export type BentoGridColumns = 2 | 3 | 'auto'

const GRID_COLUMNS: Readonly<Record<BentoGridColumns, string>> = {
  2: 'grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2',
  3: 'grid-cols-1 gap-2 sm:grid-cols-2 md:gap-4 lg:grid-cols-3',
  auto: 'grid-cols-1 gap-8 md:gap-10 lg:grid-cols-2 lg:gap-x-12',
}

export type BentoGridProps<T extends 'div' | 'ul' = 'div'> = {
  as?: T
  columns?: BentoGridColumns
  stretchOddLast?: boolean
  part?: string
} & ComponentPropsWithoutRef<T>

export function BentoGrid<T extends 'div' | 'ul' = 'div'>({
  as,
  columns = 2,
  stretchOddLast = false,
  part,
  className,
  ...props
}: BentoGridProps<T>) {
  const classes = cn('grid items-stretch', GRID_COLUMNS[columns], stretchOddLast && 'lg:*:last:odd:col-span-2', className)
  if (as === 'ul') {
    return <ul data-slot="bento-grid" data-part={part} className={classes} {...(props as ComponentPropsWithoutRef<'ul'>)} />
  }
  return <div data-slot="bento-grid" data-part={part} className={classes} {...(props as ComponentPropsWithoutRef<'div'>)} />
}

export type BentoGridItemProps<T extends 'div' | 'li' = 'div'> = {
  as?: T
  spanFull?: boolean
} & ComponentPropsWithoutRef<T>

export function BentoGridItem<T extends 'div' | 'li' = 'div'>({ as, spanFull = false, className, ...props }: BentoGridItemProps<T>) {
  const classes = cn('@container flex min-w-0 flex-col', spanFull && 'lg:col-span-2', className)
  if (as === 'li') {
    return <li data-slot="bento-grid-item" className={classes} {...(props as ComponentPropsWithoutRef<'li'>)} />
  }
  return <div data-slot="bento-grid-item" className={classes} {...(props as ComponentPropsWithoutRef<'div'>)} />
}
