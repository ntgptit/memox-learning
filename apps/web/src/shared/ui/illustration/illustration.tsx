import { cn } from '@/shared/lib/utils'

import { Contact, Disc, Edge, Face, Ring } from './still-life-parts'

export type IllustrationKind = 'done'

function DoneScene() {
  return (
    <>
      <Contact rx={42} />
      <g transform="rotate(-9 66 66)">
        <Face d="M39 26h50a5 5 0 0 1 5 5v66a5 5 0 0 1 -5 5h-50a5 5 0 0 1 -5 -5v-66a5 5 0 0 1 5 -5Z" tone="ink" />
      </g>
      <g transform="rotate(-3 68 66)">
        <Face d="M41 24h50a5 5 0 0 1 5 5v68a5 5 0 0 1 -5 5h-50a5 5 0 0 1 -5 -5v-68a5 5 0 0 1 5 -5Z" tone="brass" />
      </g>
      <g transform="rotate(4 72 64)">
        <Face d="M45 22h50a5 5 0 0 1 5 5v70a5 5 0 0 1 -5 5h-50a5 5 0 0 1 -5 -5v-70a5 5 0 0 1 5 -5Z" tone="paper" />
        <Face d="M86 22 H95 A5 5 0 0 1 100 27 V97 A5 5 0 0 1 95 102 H86Z" tone="paper-shade" />
        <Edge d="M49 33 H63" tone="ink-soft" width={2.6} />
        <Edge d="M54 52 H86" tone="ink" width={4} />
        <Edge d="M59 62 H81" tone="ink" width={2} opacity="0.45" />
        <Edge d="M49 76 H76" tone="paper-deep" width={1.2} />
        <Edge d="M49 84 H68 M49 91 H62" tone="ink" width={1.6} opacity="0.4" />
      </g>
      <Disc cx={101} cy={86} rx={18.5} tone="teal-deep" />
      <Disc cx={101} cy={86} rx={16} tone="teal" />
      <Face d="M101 70a16 16 0 0 1 0 32Z" tone="teal-deep" opacity="0.6" />
      <Ring cx={101} cy={86} r={13} tone="paper" width={1} />
      <Edge d="M93.4 86.4 L98.8 91.8 L109 80.6" tone="paper-bright" width={3.6} />
    </>
  )
}

export function Illustration({ kind, className }: { kind: IllustrationKind; className?: string }) {
  return (
    <svg data-slot="illustration" data-kind={kind} viewBox="0 0 140 120" aria-hidden="true" className={cn('h-auto w-35 shrink-0', className)}>
      {kind === 'done' ? <DoneScene /> : null}
    </svg>
  )
}
