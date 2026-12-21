import { cn } from '@/shared/lib/utils'
import { CoverIllustration } from '@/shared/ui'

const STACK = 'deck-stack-class text-pillar-class-foreground'
const FLAT = 'bg-pillar-class text-pillar-class-foreground'

export function ClassMarkTile({ mark, size = 'lg', illustration, part, className }: { mark: string; size?: 'sm' | 'lg'; illustration?: { key: number | null; seed: string }; part?: string; className?: string }) {
  if (size === 'sm') {
    return (
      <span data-part={part} aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-2xl type-item', FLAT, className)}>
        {mark}
      </span>
    )
  }
  return (
    <span data-part={part} data-object="" aria-hidden="true" className={cn('scheme-paper grid size-19 shrink-0 place-items-center rounded-3xl md:size-30', STACK, className)}>
      {illustration === undefined ? <span className="type-object-code">{mark}</span> : <CoverIllustration illustrationKey={illustration.key} seed={illustration.seed} className="size-15 md:size-24" />}
    </span>
  )
}
