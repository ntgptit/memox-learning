import { cn } from '@/shared/lib/utils'

export type SrsMaturityIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export interface SrsMaturityBadgeProps {
  index: SrsMaturityIndex
  label: string
  intervalLabel?: string
  size?: 'sm' | 'md'
  className?: string
}

const BOX_CLASSES: Readonly<Record<SrsMaturityIndex, string>> = {
  0: 'bg-srs-box-0 text-srs-box-0-foreground',
  1: 'bg-srs-box-1 text-srs-box-1-foreground',
  2: 'bg-srs-box-2 text-srs-box-2-foreground',
  3: 'bg-srs-box-3 text-srs-box-3-foreground',
  4: 'bg-srs-box-4 text-srs-box-4-foreground',
  5: 'bg-srs-box-5 text-srs-box-5-foreground',
  6: 'bg-srs-box-6 text-srs-box-6-foreground',
  7: 'bg-srs-box-7 text-srs-box-7-foreground',
  8: 'bg-srs-box-8 text-srs-box-8-foreground',
}

export function SrsMaturityBadge({ index, label, intervalLabel, size = 'md', className }: SrsMaturityBadgeProps) {
  return (
    <span
      data-slot="srs-maturity-badge"
      data-srs-box={index}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full whitespace-nowrap type-label tabular-nums',
        size === 'sm' ? 'h-6 px-2' : 'h-7 px-2.5',
        BOX_CLASSES[index],
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 26 12" className="h-3 w-6.5 shrink-0" fill="currentColor">
        {Array.from({ length: 9 }, (_, step) => {
          const height = 3 + step
          return (
            <rect
              key={step}
              x={step * 3}
              y={12 - height}
              width="2"
              height={height}
              rx="0.75"
              opacity={step <= index ? 1 : 0.25}
            />
          )
        })}
      </svg>
      <span>{label}</span>
      {intervalLabel !== undefined && intervalLabel.length > 0 && <span className="opacity-80">{intervalLabel}</span>}
    </span>
  )
}
