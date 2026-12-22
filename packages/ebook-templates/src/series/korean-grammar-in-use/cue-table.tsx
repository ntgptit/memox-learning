import type { ReactNode } from 'react'

import { DEFAULT_EBOOK_I18N } from '../../core/host/runtime-host.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../core/kit/contract.ts'
import { DefaultCueTable } from '../../core/primitives/book-cue-table.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

type CueTableProps = Parameters<NonNullable<EbookOptionalCapabilities['CueTable']>>[0]

const SIDE_NUMBER_CAPTION_RE = /^\(\d+\)$/

export function KgiuCueTable(props: CueTableProps): ReactNode {
  const host = useHost()
  const fallbackLabel = host.t('ebook.table.label') || DEFAULT_EBOOK_I18N['ebook.table.label']
  const hideContentsEn = props.appearance === 'contents' && host.translationLang === 'en'
  const captionSide =
    props.caption !== undefined && SIDE_NUMBER_CAPTION_RE.test(props.caption.trim()) ? props.caption.trim() : null
  const badgeSide =
    captionSide === null && props.badge !== undefined && SIDE_NUMBER_CAPTION_RE.test(props.badge.trim())
      ? props.badge.trim()
      : null
  const sideNumber = captionSide ?? badgeSide

  const rows =
    props.appearance === 'contents'
      ? props.rows.map((row) =>
          row.length > 0
            ? [<span key="toc-num" className="kgiu-toc-num">{row[0]}</span>, ...row.slice(1)]
            : row,
        )
      : props.rows

  const tableEl = (
    <div
      data-kgiu-table={props.appearance ?? 'default'}
      data-kgiu-hide-en={hideContentsEn ? 'true' : undefined}
      className="kgiu-table-shell min-w-0 flex-1"
    >
      <DefaultCueTable
        {...props}
        caption={captionSide ? undefined : props.caption}
        badge={badgeSide ? undefined : props.badge}
        rows={rows}
        fallbackLabel={fallbackLabel}
      />
    </div>
  )

  if (sideNumber) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
        <span className="kgiu-table-side-num shrink-0 pt-2 text-base font-bold tabular-nums text-[var(--eb-ink)]">
          {renderInlineEmphasis(sideNumber)}
        </span>
        {tableEl}
      </div>
    )
  }

  return tableEl
}
