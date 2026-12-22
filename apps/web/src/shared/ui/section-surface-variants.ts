import { cn } from '@/shared/lib/utils'

export type SectionSurfaceKind = 'raised' | 'tray' | 'outlined' | 'plain'
export type SectionSurfaceDensity = 'default' | 'compact' | 'flush'
export type SectionSurfaceRadius = 'lg' | 'xl'

const SURFACE: Readonly<Record<SectionSurfaceKind, string>> = {
  raised: 'border border-border bg-surface-raised shadow-card-rest',
  tray: 'border border-border bg-surface-raised shadow-popover-elevated',
  outlined: 'border border-border bg-card/60',
  plain: 'border-0 bg-transparent shadow-none',
}

const DENSITY: Readonly<Record<SectionSurfaceDensity, string>> = {
  default: 'p-4 md:p-6',
  compact: 'p-3 md:p-4',
  flush: 'p-0',
}

const RADIUS: Readonly<Record<SectionSurfaceRadius, string>> = {
  lg: 'rounded-3xl',
  xl: 'rounded-3xl md:rounded-4xl',
}

export function sectionSurfaceClassName({
  surface = 'raised',
  density = 'default',
  radius,
  className,
}: {
  surface?: SectionSurfaceKind
  density?: SectionSurfaceDensity
  radius?: SectionSurfaceRadius
  className?: string
} = {}): string {
  const effectiveRadius = surface === 'plain' ? undefined : (radius ?? (surface === 'outlined' ? 'lg' : 'xl'))
  return cn(
    'min-w-0',
    effectiveRadius === undefined ? undefined : RADIUS[effectiveRadius],
    SURFACE[surface],
    surface === 'plain' ? 'p-0' : DENSITY[density],
    className,
  )
}
