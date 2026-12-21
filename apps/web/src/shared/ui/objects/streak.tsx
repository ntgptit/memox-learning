import { cn } from '@/shared/lib/utils'

export function StreakIcon({ className }: { className?: string }) {
  return (
    <svg data-slot="streak-icon" viewBox="0 0 24 24" aria-hidden="true" className={cn('size-5.5 shrink-0', className)}>
      <path
        className="fill-link"
        d="M12.6 2.6c.5 3.2 2.6 4.7 4.2 6.6a7.1 7.1 0 0 1 1.7 4.7 6.5 6.5 0 0 1-13 0c0-2.4 1-4.1 2.4-5.5.2 1.7 1 2.8 2.2 3.2-.2-3.6.6-6.4 2.5-9z"
      />
      <path
        className="fill-primary-foreground opacity-55"
        d="M12 21.4a3.3 3.3 0 0 1-3.3-3.3c0-1.7 1.2-2.7 2.3-3.9.4 1.1 1.3 1.7 2.1 1.8.9.6 2.2 1.5 2.2 3.1a3.3 3.3 0 0 1-3.3 2.3z"
      />
    </svg>
  )
}

export function StreakDay({ className }: { className?: string }) {
  return (
    <svg data-slot="streak-day" viewBox="0 0 24 24" aria-hidden="true" className={cn('size-6 shrink-0', className)}>
      <circle cx="12" cy="12" r="11" className="fill-primary" />
      <path d="M7.5 12.4l3 3 6-6.2" fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
    </svg>
  )
}
