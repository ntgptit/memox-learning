import type { ReactNode } from 'react'

import { useEbookRenderContext } from '../../core/kit/context.tsx'
import type { EbookPageSide } from '../../core/schema/index.ts'

export function KgiuRunningFooter({
  pageLabel,
  side,
  runningText,
  levelLabel,
  onOpener = false,
}: {
  pageLabel: string
  side?: EbookPageSide
  runningText?: string
  levelLabel: string
  onOpener?: boolean
}): ReactNode {
  const { chapterMeta } = useEbookRenderContext()
  if (pageLabel.length === 0) return null

  const numericPage = Number(pageLabel.replace(/[^\d]/g, ''))
  const isEven = side === 'left' || (side === undefined && Number.isFinite(numericPage) && numericPage > 0 && numericPage % 2 === 0)

  const chapterLabel =
    runningText && runningText.trim().length > 0
      ? runningText
      : [chapterMeta?.badge, chapterMeta?.title].filter(Boolean).join('. ')

  if (onOpener) {
    return (
      <footer className="mt-auto flex items-center justify-between pt-4 text-xs font-semibold opacity-90">
        <span>
          Korean Grammar <em className="font-serif italic">in Use</em> · {levelLabel}
        </span>
        <span className="tabular-nums">{pageLabel}</span>
      </footer>
    )
  }

  if (isEven) {
    return (
      <footer className="kgiu-running-footer mt-auto flex items-baseline justify-start gap-3 pt-6 text-xs text-[var(--eb-ink-muted)]">
        <span className="text-sm font-bold tabular-nums text-[var(--eb-ink)]">{pageLabel}</span>
        <span>
          <strong className="font-bold text-[var(--eb-ink)]">Korean Grammar</strong>{' '}
          <em className="kgiu-footer-in-use">in Use</em> · {levelLabel}
        </span>
      </footer>
    )
  }

  return (
    <footer className="kgiu-running-footer mt-auto flex items-baseline justify-end gap-3 pt-6 text-xs text-[var(--eb-ink-muted)]">
      {chapterLabel ? <span>{chapterLabel}</span> : null}
      <span className="text-sm font-bold tabular-nums text-[var(--eb-ink)]">{pageLabel}</span>
    </footer>
  )
}
