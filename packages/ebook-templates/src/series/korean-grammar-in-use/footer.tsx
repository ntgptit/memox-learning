import type { ReactNode } from 'react'

import { useEbookRenderContext } from '../../core/kit/context.tsx'
import type { EbookPageSide } from '../../core/schema/index.ts'

function formatChapterFooterBadge(badge?: string): string | undefined {
  if (!badge) return undefined
  const trimmed = badge.trim()
  const kor = /^(\d+)\s*장\.?$/.exec(trimmed)
  if (kor) return kor[1]!
  const eng = /^\p{L}+\s+(\d+)\.?$/u.exec(trimmed)
  if (eng) return eng[1]!
  return trimmed.replace(/\.$/, '')
}

export function KgiuRunningFooter({
  pageLabel,
  side,
  runningText,
  levelLabel,
  onOpener = false,
  hideEvenTitle = false,
}: {
  pageLabel: string
  side?: EbookPageSide
  runningText?: string
  levelLabel: string
  onOpener?: boolean
  hideEvenTitle?: boolean
}): ReactNode {
  const { chapterMeta, host } = useEbookRenderContext()
  if (onOpener || pageLabel.length === 0) return null

  const numericPage = Number(pageLabel.replace(/[^\d]/g, ''))
  const isEven = side === 'left' || (side === undefined && Number.isFinite(numericPage) && numericPage > 0 && numericPage % 2 === 0)

  const badgeNum = formatChapterFooterBadge(chapterMeta?.badge)
  const chapterLabel =
    runningText && runningText.trim().length > 0
      ? runningText
      : [badgeNum, chapterMeta?.title].filter(Boolean).join('. ')
  const chapterLang = host.explanationLanguages !== undefined ? chapterMeta?.titleLang : levelLabel === 'Beginning' ? 'en' : undefined

  if (isEven) {
    return (
      <footer className="kgiu-running-footer relative z-10 mt-auto flex h-14 shrink-0 items-center justify-start gap-3 text-xs text-[var(--eb-ink-muted)]">
        <span className="text-sm font-medium tabular-nums text-[var(--eb-ink-muted)]">{pageLabel}</span>
        {!hideEvenTitle ? (
          <span lang="en" className="whitespace-nowrap">
            <strong className="font-bold text-[var(--eb-ink)]">Korean Grammar</strong>{' '}
            <em className="kgiu-footer-in-use">in Use</em> · {levelLabel}
          </span>
        ) : null}
      </footer>
    )
  }

  return (
    <footer className="kgiu-running-footer relative z-10 mt-auto flex h-14 shrink-0 items-center justify-end gap-3 text-xs text-[var(--eb-ink-muted)]">
      {chapterLabel ? <span lang={chapterLang}>{chapterLabel}</span> : null}
      <span className="text-sm font-medium tabular-nums text-[var(--eb-ink-muted)]">{pageLabel}</span>
    </footer>
  )
}
