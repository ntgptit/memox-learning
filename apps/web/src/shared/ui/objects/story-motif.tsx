import { resolveIllustrationKey } from '@/shared/lib/illustration-key'
import { cn } from '@/shared/lib/utils'

function Shapes({ variant }: { variant: number }) {
  switch (variant) {
    case 0:
      return (
        <>
          <circle cx="36" cy="36" r="20" fill="var(--book-motif-soft)" stroke="var(--book-motif)" strokeOpacity="0.55" strokeWidth="1.25" />
          <circle cx="36" cy="36" r="12" fill="none" stroke="var(--book-motif)" strokeOpacity="0.85" strokeWidth="1.5" />
          <circle cx="36" cy="36" r="4" fill="var(--book-motif)" />
        </>
      )
    case 1:
      return (
        <>
          <path d="M16 44 A20 20 0 0 1 56 44" fill="var(--book-motif-soft)" stroke="var(--book-motif)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M24 44 A12 12 0 0 1 48 44" fill="none" stroke="var(--book-motif)" strokeOpacity="0.7" strokeWidth="1.25" strokeLinecap="round" />
          <line x1="12" y1="48" x2="56" y2="48" stroke="var(--book-motif)" strokeOpacity="0.5" strokeWidth="1.25" strokeLinecap="round" />
          <circle cx="36" cy="22" r="3.5" fill="var(--book-motif)" />
        </>
      )
    default:
      return (
        <>
          <rect x="18" y="18" width="28" height="28" rx="8" transform="rotate(14 32 32)" fill="var(--book-motif-soft)" stroke="var(--book-motif)" strokeOpacity="0.65" strokeWidth="1.25" />
          <rect x="26" y="26" width="20" height="20" rx="6" transform="rotate(-10 36 36)" fill="none" stroke="var(--book-motif)" strokeWidth="1.5" />
          <circle cx="36" cy="36" r="3" fill="var(--book-motif)" />
        </>
      )
  }
}

export function StoryMotif({
  illustrationKey,
  seed,
  className,
}: {
  illustrationKey?: number | null
  seed: string
  className?: string
}) {
  const key = resolveIllustrationKey(illustrationKey, seed)
  const variant = (key - 1) % 3
  return (
    <svg
      data-slot="story-motif"
      data-key={String(key)}
      aria-hidden="true"
      viewBox="0 0 64 64"
      className={cn('pointer-events-none', className)}
    >
      <Shapes variant={variant} />
    </svg>
  )
}
