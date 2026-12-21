import { useId } from 'react'

import { cn } from '@/shared/lib/utils'

export type Daypart = 'morning' | 'afternoon' | 'evening' | 'night'

function Morning({ id }: { id: string }) {
  return (
    <>
      <circle cx="18" cy="18.5" r="9.5" fill="var(--clay-pop-deep)" />
      <circle cx="18" cy="16.5" r="9.5" fill={`url(#${id}-pop)`} />
      <ellipse cx="14.5" cy="12" rx="3.4" ry="1.8" transform="rotate(-24 14.5 12)" fill="var(--clay-shine)" opacity="0.45" />
      <rect x="4" y="21.5" width="28" height="7" rx="3.5" fill="var(--clay-paper-2)" />
      <rect x="4" y="19.5" width="28" height="7" rx="3.5" fill={`url(#${id}-paper)`} />
      <rect x="7" y="21" width="10" height="1.8" rx="0.9" fill="var(--clay-shine)" opacity="0.6" />
    </>
  )
}

function Afternoon({ id }: { id: string }) {
  return (
    <>
      <circle cx="15" cy="16" r="9" fill="var(--clay-pop-deep)" />
      <circle cx="15" cy="14" r="9" fill={`url(#${id}-pop)`} />
      <ellipse cx="12" cy="10" rx="3.2" ry="1.7" transform="rotate(-24 12 10)" fill="var(--clay-shine)" opacity="0.48" />
      <path d="M13 28.5h15.5a4.5 4.5 0 0 0 .5-8.97A6.2 6.2 0 0 0 17.2 21a4 4 0 0 0-4.2 7.5z" fill="var(--clay-paper-2)" />
      <path d="M13 26.5h15.5a4.5 4.5 0 0 0 .5-8.97A6.2 6.2 0 0 0 17.2 19a4 4 0 0 0-4.2 7.5z" fill={`url(#${id}-paper)`} />
      <ellipse cx="22.5" cy="19.5" rx="3" ry="1.2" fill="var(--clay-shine)" opacity="0.65" />
    </>
  )
}

function Evening({ id }: { id: string }) {
  return (
    <>
      <circle cx="17.5" cy="17.5" r="9.5" fill="var(--clay-sub-deep)" />
      <circle cx="17.5" cy="15.5" r="9.5" fill={`url(#${id}-sunset)`} />
      <ellipse cx="14" cy="11" rx="3.5" ry="1.8" transform="rotate(-24 14 11)" fill="var(--clay-shine)" opacity="0.42" />
      <path d="M6.5 29h20a4.2 4.2 0 0 0 .4-8.38A5.8 5.8 0 0 0 15.8 21a3.8 3.8 0 0 0-9.3 8z" fill="var(--clay-1)" />
      <path d="M6.5 27h20a4.2 4.2 0 0 0 .4-8.38A5.8 5.8 0 0 0 15.8 19a3.8 3.8 0 0 0-9.3 8z" fill={`url(#${id}-cloud)`} />
      <ellipse cx="20.5" cy="20.5" rx="3.2" ry="1.2" fill="var(--clay-shine)" opacity="0.35" />
    </>
  )
}

function Night({ id }: { id: string }) {
  return (
    <>
      <path d="M17.8 8a10.2 10.2 0 1 0 10.4 13.4 8.2 8.2 0 0 1-10.4-13.4z" fill="var(--clay-pop-deep)" />
      <path d="M17.8 6a10.2 10.2 0 1 0 10.4 13.4 8.2 8.2 0 0 1-10.4-13.4z" fill={`url(#${id}-pop)`} />
      <ellipse cx="13.2" cy="12.5" rx="2.4" ry="1.2" transform="rotate(-38 13.2 12.5)" fill="var(--clay-shine)" opacity="0.45" />
      <rect x="17" y="23.5" width="14" height="6" rx="3" fill="var(--clay-1)" />
      <rect x="17" y="21.5" width="14" height="6" rx="3" fill={`url(#${id}-cloud)`} />
      <rect x="19.5" y="22.8" width="5.5" height="1.4" rx="0.7" fill="var(--clay-shine)" opacity="0.35" />
    </>
  )
}

const PICTURE = { morning: Morning, afternoon: Afternoon, evening: Evening, night: Night } as const

export function DaypartIcon({ part, className }: { part: Daypart; className?: string }) {
  const id = useId()
  const Picture = PICTURE[part]
  return (
    <svg data-slot="daypart-icon" data-daypart={part} viewBox="0 0 36 36" aria-hidden="true" className={cn('size-6 shrink-0', className)}>
      <defs>
        <linearGradient id={`${id}-pop`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--clay-pop)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--clay-pop-deep)' }} />
        </linearGradient>
        <linearGradient id={`${id}-sunset`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--clay-pop)' }} />
          <stop offset="55%" style={{ stopColor: 'var(--clay-sub)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--clay-sub-deep)' }} />
        </linearGradient>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--clay-cream)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--clay-paper-2)' }} />
        </linearGradient>
        <linearGradient id={`${id}-cloud`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--clay-3)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--clay-2)' }} />
        </linearGradient>
      </defs>
      <Picture id={id} />
    </svg>
  )
}
