import { useId } from 'react'

import { resolveIllustrationKey } from '@/shared/lib/illustration-key'
import { cn } from '@/shared/lib/utils'

const TONE = {
  1: 'aurora-tone-1',
  2: 'aurora-tone-2',
  3: 'aurora-tone-3',
  4: 'aurora-tone-4',
  5: 'aurora-tone-5',
  6: 'aurora-tone-6',
} as const

type AuroraTone = keyof typeof TONE

function Motif({ variant, gradId }: { variant: number; gradId: string }) {
  switch (variant) {
    case 0:
      return (
        <>
          <circle cx="32" cy="32" r="22" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="1" />
          <circle cx="32" cy="32" r="14" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.75" />
          <circle cx="32" cy="32" r="6" fill="var(--aurora-accent)" fillOpacity="0.88" />
          <path d="M18 18 A20 20 0 0 1 46 18" fill="none" stroke="var(--obsidian-ink)" strokeOpacity="0.4" strokeWidth="1.25" strokeLinecap="round" />
        </>
      )
    case 1:
      return (
        <>
          <rect x="13" y="20" width="24" height="24" rx="6" transform="rotate(-14 25 32)" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="1" />
          <rect x="21" y="16" width="24" height="24" rx="6" transform="rotate(-14 33 28)" fill={`url(#${gradId})`} fillOpacity="0.42" stroke="var(--obsidian-rim)" strokeWidth="1" />
          <rect x="29" y="22" width="22" height="22" rx="6" transform="rotate(-14 40 33)" fill="var(--aurora-accent)" fillOpacity="0.72" stroke="var(--obsidian-ink)" strokeOpacity="0.32" strokeWidth="1" />
        </>
      )
    case 2:
      return (
        <>
          <path d="M6 42 C18 32, 28 50, 42 38 C50 31, 56 33, 60 30" fill="none" stroke={`url(#${gradId})`} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M4 50 C18 40, 30 56, 46 44 C52 39, 57 41, 62 38" fill="none" stroke="var(--aurora-accent)" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="23" y="14" width="20" height="20" rx="5" transform="rotate(15 33 24)" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="1.25" />
          <circle cx="33" cy="24" r="3.5" fill="var(--aurora-accent)" />
        </>
      )
    case 3:
      return (
        <>
          <polygon points="32,11 52,47 12,47" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="1.25" strokeLinejoin="round" />
          <polygon points="38,20 53,48 23,48" fill={`url(#${gradId})`} fillOpacity="0.62" stroke="var(--obsidian-ink)" strokeOpacity="0.28" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="32" cy="11" r="2.5" fill="var(--aurora-accent)" />
        </>
      )
    case 4:
      return (
        <>
          <rect x="13" y="28" width="6" height="20" rx="3" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="0.75" />
          <rect x="22" y="20" width="6" height="28" rx="3" fill={`url(#${gradId})`} fillOpacity="0.72" />
          <rect x="31" y="14" width="6" height="34" rx="3" fill="var(--aurora-accent)" fillOpacity="0.92" />
          <rect x="40" y="23" width="6" height="25" rx="3" fill={`url(#${gradId})`} fillOpacity="0.62" />
          <rect x="49" y="31" width="6" height="17" rx="3" fill="var(--aurora-prism)" stroke="var(--obsidian-rim)" strokeWidth="0.75" />
        </>
      )
    default:
      return (
        <>
          <rect x="12" y="12" width="40" height="40" rx="12" fill="none" stroke="var(--obsidian-rim)" strokeWidth="1.25" />
          <rect x="19" y="19" width="26" height="26" rx="8" fill="var(--aurora-prism)" stroke={`url(#${gradId})`} strokeWidth="1.5" />
          <rect x="26" y="26" width="12" height="12" rx="4" fill="var(--aurora-accent)" fillOpacity="0.88" />
          <circle cx="46" cy="18" r="2.5" fill="var(--obsidian-ink)" fillOpacity="0.65" />
        </>
      )
  }
}

export function AuroraArtwork({
  illustrationKey,
  seed,
  part,
  className,
}: {
  illustrationKey?: number | null
  seed: string
  part?: string
  className?: string
}) {
  const gradId = useId()
  const key = resolveIllustrationKey(illustrationKey, seed)
  const tone = (((key - 1) % 6) + 1) as AuroraTone
  const motif = ((key - 1) + Math.floor((key - 1) / 6)) % 6
  return (
    <span
      data-slot="aurora-artwork"
      data-key={String(key)}
      data-tone-index={String(tone)}
      data-part={part}
      aria-hidden="true"
      className={cn('relative grid place-items-center overflow-hidden bg-aurora', TONE[tone], className)}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full max-h-36 max-w-36">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--obsidian-ink)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--aurora-accent)" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <Motif variant={motif} gradId={gradId} />
      </svg>
    </span>
  )
}
