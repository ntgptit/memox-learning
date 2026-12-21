import { cn } from '@/shared/lib/utils'

const RADIUS = 9
const LENGTH = 2 * Math.PI * RADIUS

export function ProgressRing({ value, className }: { value: number | null; className?: string }) {
  const share = value === null ? 0 : Math.min(100, Math.max(0, value)) / 100
  return (
    <svg data-slot="progress-ring" viewBox="0 0 24 24" aria-hidden="true" className={cn('size-6 shrink-0', className)}>
      <circle data-slot="progress-ring-track" cx="12" cy="12" r={RADIUS} fill="none" strokeWidth="3.5" className="stroke-rail" />
      {share > 0 ? (
        <circle
          data-slot="progress-ring-value"
          cx="12"
          cy="12"
          r={RADIUS}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${(share * LENGTH).toFixed(1)} ${LENGTH.toFixed(1)}`}
          transform="rotate(-90 12 12)"
          className="stroke-rail-fill"
        />
      ) : null}
    </svg>
  )
}
