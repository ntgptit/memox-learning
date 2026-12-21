import { cn } from '@/shared/lib/utils'
import { MASTERY_LEVEL_STEPS } from '@/shared/lib/mastery-level'

const SIZE = {
  default: 'w-14 gap-0.5',
  sm: 'w-9 gap-0.5',
} as const

export function MasteryMeter({ steps, label, size = 'default', className }: { steps: number; label: string; size?: keyof typeof SIZE; className?: string }) {
  const filled = Math.min(MASTERY_LEVEL_STEPS, Math.max(0, Math.floor(steps)))
  return (
    <span data-slot="mastery-meter" data-steps={filled} role="img" aria-label={label} className={cn('inline-flex h-1.5 shrink-0', SIZE[size], className)}>
      {Array.from({ length: MASTERY_LEVEL_STEPS }, (_, index) => (
        <span
          key={index}
          data-filled={index < filled ? '' : undefined}
          className={cn('h-full flex-1 rounded-xs', index < filled ? 'bg-link' : 'border border-subtle-foreground bg-track')}
        />
      ))}
    </span>
  )
}

export function CaptionedMasteryMeter({ steps, label, caption, size = 'default', className }: { steps: number; label: string; caption: string; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span data-slot="mastery-meter-captioned" className={cn('inline-flex shrink-0 flex-col items-center gap-1', className)}>
      <MasteryMeter steps={steps} label={label} size={size} />
      <span aria-hidden="true" className="type-meta whitespace-nowrap text-muted-foreground tabular-nums">
        {caption}
      </span>
    </span>
  )
}
