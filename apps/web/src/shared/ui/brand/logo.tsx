import { useId } from 'react'

import { cn } from '@/shared/lib/utils'

const MX_PATH = 'M7.5 21.3V10.6l4.44 5.84 4.44-5.84 8.12 10.7M24.5 10.6l-8.12 10.7'
const MX_STROKE = 3

const WORDMARK = { base: 'Memo', accent: 'X' } as const

export type LogoTone = 'brand' | 'inverse'

const TONE = {
  brand: { root: 'text-foreground', mark: 'text-logo', accent: 'text-logo' },
  inverse: { root: 'text-primary-foreground', mark: undefined, accent: undefined },
} as const satisfies Record<LogoTone, { root: string; mark: string | undefined; accent: string | undefined }>

export function LogoMark({ className }: { className?: string }) {
  const maskId = `logo-cut-${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg data-slot="logo-mark" viewBox="0 0 32 32" aria-hidden="true" className={cn('size-6 shrink-0 md:size-6.5', className)}>
      <defs>
        <mask id={maskId}>
          <rect width="32" height="32" fill="white" />
          <path d={MX_PATH} fill="none" stroke="black" strokeWidth={MX_STROKE} strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  )
}

export function LogoMonogram({ className }: { className?: string }) {
  return (
    <svg data-slot="logo-monogram" viewBox="0 0 32 32" aria-hidden="true" className={cn('shrink-0', className)}>
      <path d={MX_PATH} fill="none" stroke="currentColor" strokeWidth={MX_STROKE} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ tone = 'brand', label, className, 'data-part': part }: { tone?: LogoTone; label?: string; className?: string; 'data-part'?: string }) {
  const colours = TONE[tone]
  const name = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label }
  return (
    <span data-slot="logo" data-part={part} data-tone={tone} {...name} className={cn('type-logo inline-flex items-center gap-2 whitespace-nowrap', colours.root, className)}>
      <LogoMark className={colours.mark} />
      <span>
        {WORDMARK.base}
        <span data-slot="logo-accent" className={colours.accent}>
          {WORDMARK.accent}
        </span>
      </span>
    </span>
  )
}
