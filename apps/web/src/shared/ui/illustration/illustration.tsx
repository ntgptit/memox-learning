import { useId } from 'react'

import { cn } from '@/shared/lib/utils'

export type IllustrationKind = 'done'

function ClayDefs({ id }: { id: string }) {
  const gradient = (name: string, top: string, bottom: string, x2 = '0.2') => (
    <linearGradient id={`${id}${name}`} x1="0" y1="0" x2={x2} y2="1">
      <stop offset="0%" stopColor={`var(${top})`} />
      <stop offset="100%" stopColor={`var(${bottom})`} />
    </linearGradient>
  )
  return (
    <defs>
      {gradient('pri', '--clay-2', '--clay-1')}
      {gradient('pap', '--clay-cream', '--clay-paper-2', '0')}
      {gradient('pop', '--clay-pop', '--clay-pop-deep')}
      {gradient('ok', '--clay-ok-light', '--clay-ok')}
    </defs>
  )
}

function DoneScene({ id }: { id: string }) {
  return (
    <>
      <ellipse cx="70" cy="107" rx="44" ry="7.5" fill="var(--clay-shadow)" opacity="0.11" />
      <g transform="rotate(-3 64 78)">
        <rect x="20" y="60" width="86" height="40" rx="15" fill="var(--clay-1)" />
        <rect x="22" y="53" width="84" height="39" rx="14" fill={`url(#${id}pri)`} />
        <rect x="29" y="55.5" width="70" height="3.2" rx="1.6" fill="var(--clay-shine)" opacity="0.26" />
      </g>
      <g transform="rotate(4 70 44)">
        <rect x="38" y="18" width="66" height="50" rx="13" fill={`url(#${id}pap)`} stroke="var(--clay-line)" strokeWidth="1.5" />
        <rect x="45" y="21" width="52" height="2.5" rx="1.25" fill="var(--clay-shine)" opacity="0.75" />
        <rect x="48" y="31" width="34" height="9" rx="4.5" fill={`url(#${id}pop)`} />
        <rect x="48" y="46" width="42" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.32" />
        <rect x="48" y="55" width="26" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.2" />
      </g>
      <g>
        <circle cx="106" cy="66.5" r="15" fill="var(--clay-ok-deep)" />
        <circle cx="106" cy="64" r="15" fill={`url(#${id}ok)`} />
        <circle cx="101" cy="58.5" r="3.8" fill="var(--clay-shine)" opacity="0.32" />
        <path d="M99.5 64.5 L104 69 L112.5 60" fill="none" stroke="var(--clay-shine)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  )
}

export function Illustration({ kind, className }: { kind: IllustrationKind; className?: string }) {
  const id = `clay-${useId().replace(/[^\w-]/g, '')}-`
  return (
    <svg data-slot="illustration" data-kind={kind} viewBox="0 0 140 120" aria-hidden="true" className={cn('h-auto w-35 shrink-0', className)}>
      <ClayDefs id={id} />
      {kind === 'done' ? <DoneScene id={id} /> : null}
    </svg>
  )
}
