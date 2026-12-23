import type { ReactNode } from 'react'

import { DEFAULT_EBOOK_I18N } from '../../core/host/runtime-host.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../core/kit/contract.ts'
import { DefaultCueTable } from '../../core/primitives/book-cue-table.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { KgiuTableFootnote, markSignAndPhraseCells, repeatedHeadSpan, sizeNumberCells } from './cue-table-helpers.tsx'

type CueTableProps = Parameters<NonNullable<EbookOptionalCapabilities['CueTable']>>[0]

const SIDE_NUMBER_CAPTION_RE = /^\(\d+\)$/

function joinLeadingDash(raw: string): string {
  return raw.replace(/(^|[\s(/*_=])([–—-])(?=\S)/g, '$1$2\u2060')
}

export function KgiuCueTable({ footnoteParts, ...given }: CueTableProps): ReactNode {
  const host = useHost()
  const props = {
    ...given,
    blankGroups: 'merge-head' as const,
    footnote: footnoteParts ? (
      <KgiuTableFootnote source={footnoteParts.source} translated={footnoteParts.translated} translationLang={host.translationLang} />
    ) : undefined,
  }
  const fallbackLabel = host.t('ebook.table.label') || DEFAULT_EBOOK_I18N['ebook.table.label']
  const isContents = props.appearance === 'contents' || props.appearance === 'contents-2'
  const hideContentsEn = isContents && host.translationLang === 'en'
  const captionSide =
    props.caption !== undefined && SIDE_NUMBER_CAPTION_RE.test(props.caption.trim()) ? props.caption.trim() : null
  const badgeSide =
    captionSide === null && props.badge !== undefined && SIDE_NUMBER_CAPTION_RE.test(props.badge.trim())
      ? props.badge.trim()
      : null
  const sideNumber = captionSide ?? badgeSide

  if (props.appearance === 'split-columns') {
    const rightIdx = props.headers.length >= 3 ? props.headers.length - 1 : 1
    return (
      <div
        data-kgiu-table="split-columns"
        className="kgiu-split-cols mx-auto grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:w-3/4 sm:gap-6"
      >
        <div className="kgiu-split-col-box flex flex-col border border-[var(--kgiu-table-edge)]">
          {props.rows.map((row, idx) => (
            <div
              key={`sl-${String(idx)}`}
              className="kgiu-split-col-cell border-b border-[var(--kgiu-table-edge)] px-3 py-1.5 text-center last:border-b-0"
            >
              {row[0]}
            </div>
          ))}
        </div>
        <span aria-hidden="true" className="kgiu-split-arrow text-xl font-bold text-[var(--eb-ink)]">
          →
        </span>
        <div className="kgiu-split-col-box flex flex-col border border-[var(--kgiu-table-edge)]">
          {props.rows.map((row, idx) => (
            <div
              key={`sr-${String(idx)}`}
              className="kgiu-split-col-cell border-b border-[var(--kgiu-table-edge)] px-3 py-1.5 text-center last:border-b-0"
            >
              {row[rightIdx]}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const rows = isContents
    ? props.rows.map((row) =>
        row.length > 0
          ? [<span key="toc-num" className="kgiu-toc-num">{row[0]}</span>, ...row.slice(1)]
          : row,
      )
    : props.appearance === 'number-table'
      ? sizeNumberCells(props.rows, props.cellText)
      : props.appearance === 'compare-table' || props.appearance === 'situation-table'
        ? markSignAndPhraseCells(props.rows, props.cellText, props.cellMeta, props.rowHeader === true)
        : props.rows

  if (props.appearance === 'contents-2' && rows.length > 1) {
    const mid = Math.ceil(rows.length / 2)
    const leftRows = rows.slice(0, mid)
    const rightRows = rows.slice(mid)
    const leftMeta = props.cellMeta?.slice(0, mid)
    const rightMeta = props.cellMeta?.slice(mid)
    const leftEmpty = props.cellEmpty?.slice(0, mid)
    const rightEmpty = props.cellEmpty?.slice(mid)
    return (
      <div
        data-kgiu-table="contents"
        data-kgiu-contents-cols="2"
        data-kgiu-hide-en={hideContentsEn ? 'true' : undefined}
        className="kgiu-table-shell grid min-w-0 flex-1 grid-cols-1 gap-x-8 gap-y-0 sm:grid-cols-2"
      >
        <DefaultCueTable
          {...props}
          headers={props.headers.map(joinLeadingDash)}
          caption={captionSide ? undefined : props.caption}
          badge={badgeSide ? undefined : props.badge}
          rows={leftRows}
          cellMeta={leftMeta}
          cellEmpty={leftEmpty}
          fallbackLabel={fallbackLabel}
        />
        <DefaultCueTable
          {...props}
          headers={props.headers.map(joinLeadingDash)}
          caption={undefined}
          badge={undefined}
          footnote={undefined}
          audioCue={undefined}
          rows={rightRows}
          cellMeta={rightMeta}
          cellEmpty={rightEmpty}
          fallbackLabel={fallbackLabel}
        />
      </div>
    )
  }

  if (props.appearance === 'compare-table' && props.headers.length >= 3) {
    const colCount = props.headers.length
    const stackedCards = (
      <div data-kgiu-compare-stacked="true" className="flex flex-col gap-3 sm:hidden">
        {Array.from({ length: colCount }, (_, colIdx) => {
          const headNode =
            props.headerCells?.[colIdx]?.content ?? renderInlineEmphasis(joinLeadingDash(props.headers[colIdx] ?? ''))
          return (
            <div
              key={`cmp-col-${String(colIdx)}`}
              data-kgiu-compare-stack-col={String(colIdx + 1)}
              className="kgiu-compare-stack-card overflow-hidden border border-[var(--kgiu-table-edge)] bg-[var(--eb-paper)]"
            >
              <div className="kgiu-compare-stack-head border-b border-[var(--kgiu-table-edge)] px-3 py-2 text-center font-semibold">
                {headNode}
              </div>
              <div className="kgiu-compare-stack-body flex flex-col divide-y divide-dotted divide-[var(--kgiu-table-edge)]">
                {rows.map((row, rowIdx) => (
                  <div key={`cmp-r-${String(rowIdx)}`} className="px-3 py-2.5 text-left">
                    {row[colIdx]}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    )
    return (
      <div
        data-kgiu-table="compare-table"
        data-kgiu-compare-cols={String(colCount)}
        className="kgiu-table-shell min-w-0 flex-1"
      >
        {stackedCards}
        <div className="hidden sm:block">
          <DefaultCueTable
            {...props}
            headers={props.headers.map(joinLeadingDash)}
            caption={captionSide ? undefined : props.caption}
            badge={badgeSide ? undefined : props.badge}
            rows={rows}
            fallbackLabel={fallbackLabel}
          />
        </div>
      </div>
    )
  }

  const firstHead = props.headers[0] ?? ''
  const hasEmptyCorner = props.columnGroups?.[0]?.label === '' && !/[\p{L}\p{N}]/u.test(firstHead)
  const tableEl = (
    <div
      data-kgiu-corner={hasEmptyCorner ? 'empty' : undefined}
      data-kgiu-table={props.appearance ?? 'default'}
      data-kgiu-repeat-heads={repeatedHeadSpan(props.headers)}
      data-kgiu-hide-en={hideContentsEn ? 'true' : undefined}
      className="kgiu-table-shell min-w-0 flex-1"
    >
      <DefaultCueTable
        {...props}
        headers={props.headers.map(joinLeadingDash)}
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
