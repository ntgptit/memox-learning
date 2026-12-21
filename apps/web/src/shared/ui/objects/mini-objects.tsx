import { cn } from '@/shared/lib/utils'

const TILE = 'grid size-11 shrink-0 place-items-center rounded-xl'

export function MiniTrophy({ part, className }: { part?: string; className?: string }) {
  return (
    <span data-slot="mini-trophy" data-part={part} aria-hidden="true" className={cn(TILE, 'bg-pillar-award', className)}>
      <svg viewBox="0 0 28 28" className="size-8 -rotate-4">
        <ellipse cx="14" cy="25" rx="6.5" ry="1.3" className="fill-pillar-award-foreground opacity-20" />
        <path d="M8.5 7.5H6.2a3 3 0 0 0 0 6h2.8M19.5 7.5h2.3a3 3 0 0 1 0 6H19" fill="none" stroke="var(--clay-pop-deep)" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="12.4" y="16" width="3.2" height="5" fill="var(--clay-pop-deep)" />
        <rect x="8.8" y="20.2" width="10.4" height="3.6" rx="1.2" fill="var(--clay-pop-deep)" />
        <path d="M8 4.5h12v6.5a6 6 0 0 1-12 0z" fill="var(--clay-pop)" />
        <path d="M17 4.5h3v6.5a6 6 0 0 1-4.2 5.7A6 6 0 0 0 17 13z" fill="var(--clay-pop-deep)" opacity="0.45" />
        <rect x="10.2" y="6.5" width="1.9" height="6" rx="0.95" className="fill-object opacity-70" />
      </svg>
    </span>
  )
}

function KeyShape({ className }: { className: string }) {
  return (
    <g className={className}>
      <circle cx="8.5" cy="14" r="5.5" />
      <rect x="12.5" y="12.6" width="12" height="2.8" rx="1.4" />
      <rect x="19.2" y="14" width="2.4" height="4" rx="0.8" />
      <rect x="22.2" y="14" width="2.2" height="3" rx="0.8" />
    </g>
  )
}

export function MiniKey({ part, className }: { part?: string; className?: string }) {
  return (
    <span data-slot="mini-key" data-part={part} aria-hidden="true" className={cn(TILE, 'bg-pillar-class', className)}>
      <svg viewBox="0 0 28 28" className="size-9 -rotate-35">
        <g transform="translate(0 1.4)">
          <KeyShape className="fill-pillar-class-foreground opacity-35" />
        </g>
        <KeyShape className="fill-object" />
        <circle cx="8.5" cy="14" r="2" className="fill-pillar-class" />
        <rect x="13.2" y="12.6" width="2" height="2.8" className="fill-primary" />
      </svg>
    </span>
  )
}
