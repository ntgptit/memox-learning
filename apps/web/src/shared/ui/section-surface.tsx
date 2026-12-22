import type { ComponentPropsWithoutRef } from 'react'

import {
  sectionSurfaceClassName,
  type SectionSurfaceDensity,
  type SectionSurfaceKind,
  type SectionSurfaceRadius,
} from './section-surface-variants'

export type SectionSurfaceElement = 'div' | 'section' | 'aside' | 'nav' | 'article'

export type SectionSurfaceProps<T extends SectionSurfaceElement = 'div'> = {
  as?: T
  slot?: string
  surface?: SectionSurfaceKind
  density?: SectionSurfaceDensity
  radius?: SectionSurfaceRadius
} & ComponentPropsWithoutRef<T>

export function SectionSurface<T extends SectionSurfaceElement = 'div'>({
  as,
  slot = 'section-surface',
  surface = 'raised',
  density = 'default',
  radius,
  className,
  ...props
}: SectionSurfaceProps<T>) {
  const Tag = (as ?? 'div') as SectionSurfaceElement
  return (
    <Tag
      data-slot={slot}
      data-surface={surface}
      className={sectionSurfaceClassName({ surface, density, radius, className })}
      {...(props as ComponentPropsWithoutRef<'div'>)}
    />
  )
}
