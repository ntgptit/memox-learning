import { cn } from '@/shared/lib/utils'

const SIZE = {
  default: 'w-14 gap-0.5',
  sm: 'w-12 gap-0.5',
} as const

export interface BoxMeterProps {
  filled: number
  total: number
  learned?: boolean
  label: string
  size?: keyof typeof SIZE
  className?: string
}

export function BoxMeter({ filled, total, learned = false, label, size = 'default', className }: BoxMeterProps) {
  return (
    <span data-slot="box-meter" data-filled-boxes={filled} role="img" aria-label={label} className={cn('inline-flex h-1.5 shrink-0', SIZE[size], className)}>
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          data-filled={index < filled ? '' : undefined}
          className={cn('h-full flex-1 rounded-xs', index >= filled ? 'border border-subtle-foreground bg-rail' : learned ? 'bg-success' : 'bg-rail-fill')}
        />
      ))}
    </span>
  )
}

export function CaptionedBoxMeter({ caption, className, ...meter }: BoxMeterProps & { caption: string }) {
  return (
    <span data-slot="box-meter-captioned" className={cn('inline-flex shrink-0 flex-col items-center gap-1', className)}>
      <BoxMeter {...meter} />
      <span aria-hidden="true" className={cn('type-meta whitespace-nowrap tabular-nums', meter.learned === true ? 'text-success' : 'text-muted-foreground')}>
        {caption}
      </span>
    </span>
  )
}
