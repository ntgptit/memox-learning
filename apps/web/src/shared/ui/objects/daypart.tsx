import { cn } from '@/shared/lib/utils'

import { Edge, Face } from '../illustration/still-life-parts'

export type Daypart = 'morning' | 'afternoon' | 'evening' | 'night'

function Morning() {
  return (
    <>
      <Face d="M7.5 22a10.5 10.5 0 0 1 21 0Z" tone="brass" />
      <Face d="M20.5 11.8a10.5 10.5 0 0 1 8 10.2h-6c1-3.6 .4-7.2-2-10.2Z" tone="brass-deep" />
      <Edge d="M4 23.5H32" tone="paper" width={2.4} />
      <Edge d="M9 28H27M14 32H22" tone="glass-deep" width={2} />
    </>
  )
}

function Afternoon() {
  return (
    <>
      <Face d="M14 4a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19Z" tone="brass" />
      <Face d="M17 4.5a9.5 9.5 0 0 1-3 18.5c5.5-4 6.5-12.5 3-18.5Z" tone="brass-deep" />
      <Face d="M12 31a4.8 4.8 0 0 1-.4-9.58A7.4 7.4 0 0 1 25.6 19.6A5.75 5.75 0 0 1 27.2 31Z" tone="paper" />
      <Face d="M25.6 19.6A5.75 5.75 0 0 1 27.2 31H12a4.8 4.8 0 0 1-3.6-1.6C16 30 24 28 25.6 19.6Z" tone="paper-shade" />
    </>
  )
}

function Evening() {
  return (
    <>
      <Face d="M18 5a10 10 0 1 0 0 20a10 10 0 1 0 0-20Z" tone="brick" />
      <Face d="M21 5.5a10 10 0 0 1-3 19.5c5.8-4 6.8-13 3-19.5Z" tone="brick-deep" />
      <Face d="M15 30L26 17.5L34 30Z" tone="ink" />
      <Face d="M2 30L12 15.5L22 30Z" tone="ink-soft" />
      <Face d="M12 15.5L22 30H13.5L11 23Z" tone="ink" />
      <Edge d="M3 31.2H33" tone="paper-deep" width={1.8} />
    </>
  )
}

function Night() {
  return (
    <>
      <Face d="M18.5 4.5A12 12 0 1 0 30.5 20.5A10 10 0 0 1 18.5 4.5Z" tone="paper" />
      <g transform="translate(1.5 -3.4)">
        <Face d="M17.5 32a3.5 3.5 0 0 1-.3-7A5.4 5.4 0 0 1 27.2 23.8A4.2 4.2 0 0 1 29 32Z" tone="ink-soft" />
        <Face d="M27.2 23.8A4.2 4.2 0 0 1 29 32H17.5a3.5 3.5 0 0 1-2.5-1C20.5 31 26 29.5 27.2 23.8Z" tone="ink" />
      </g>
    </>
  )
}

const PICTURE = { morning: Morning, afternoon: Afternoon, evening: Evening, night: Night } as const

export function DaypartIcon({ part, className }: { part: Daypart; className?: string }) {
  const Picture = PICTURE[part]
  return (
    <svg data-slot="daypart-icon" data-daypart={part} viewBox="0 0 36 36" aria-hidden="true" className={cn('size-6 shrink-0', className)}>
      <Picture />
    </svg>
  )
}
