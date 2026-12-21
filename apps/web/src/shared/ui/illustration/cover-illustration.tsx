import { useId } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { resolveIllustrationKey } from '@/shared/lib/illustration-key'
import { cn } from '@/shared/lib/utils'

import { ClayDefs } from './clay-parts'
import { COVER_ILLUSTRATIONS } from './cover-illustration-set'

export function CoverIllustration({
  illustrationKey,
  seed,
  named = false,
  part,
  className,
}: {
  illustrationKey?: number | null
  seed: string
  named?: boolean
  part?: string
  className?: string
}) {
  const t = useT()
  const id = `cover-${useId().replace(/[^\w-]/g, '')}-`
  const key = resolveIllustrationKey(illustrationKey, seed)
  const { Art, name } = COVER_ILLUSTRATIONS[key]!
  const label = named ? { role: 'img', 'aria-label': t(name) } : { 'aria-hidden': true }
  return (
    <svg data-slot="cover-illustration" data-key={key} data-part={part} viewBox="0 0 140 120" preserveAspectRatio="xMidYMax meet" {...label} className={cn('size-16 shrink-0', className)}>
      <ClayDefs id={id}>
        <Art />
      </ClayDefs>
    </svg>
  )
}
