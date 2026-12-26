import { Fragment, useId, type ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../core/kit/builder.ts'
import { useHost } from '../../core/kit/context.tsx'
import { textbookStrategies } from '../../core/strategies/defaults.tsx'
import { lockOnCheckBehavior } from '../../core/strategies/exercise-behavior.ts'
import type { TranslationStrategy } from '../../core/strategies/contracts.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { BookTableColumnGroupRow, type BookTableColumnGroup } from '../../core/primitives/book-table-groups.tsx'
import { BookTableRowNote, spansWithRowNotes } from '../../core/primitives/book-table-notes.tsx'
import { isCalendarTable, stackedCellProps, useTableFit, type BookTableColumn } from '../../core/primitives/book-table-stack.ts'
import type {
  EbookCoreKit,
  EbookOptionalCapabilities,
  EbookTemplateKit,
  HangeulStrokeRow,
} from '../../core/kit/contract.ts'
import { HangeulStrokeDiagram } from './ui/hangeul-stroke-diagram.tsx'
import { splitTipTitle } from './model/tip-title.ts'

const koreanGeneralTranslations: TranslationStrategy = { id: 'korean-general-translations', fillSentences: 'without-answer', titles: 'below' }

function RibbonSectionBanner({ title, subtitle }: { title: string; subtitle?: string }) {
  const clipId = useId()
  return (
    <div className="kg-banner relative flex min-h-14 items-stretch overflow-hidden rounded-2xl px-4 shadow-xs sm:px-5">
      <div className="relative z-10 flex w-full flex-wrap items-center gap-x-4 gap-y-1 py-2.5 sm:flex-nowrap">
        <h2 className="shrink-0 text-balance text-xl font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h2>
        {subtitle ? (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 48 56"
              preserveAspectRatio="none"
              className="pointer-events-none hidden h-10 w-10 shrink-0 opacity-95 sm:block"
            >
              <defs>
                <clipPath id={clipId}>
                  <rect x="0" y="0" width="48" height="56" />
                </clipPath>
              </defs>
              <path
                clipPath={`url(#${clipId})`}
                d="M 8 0 C 20 18, 24 38, 38 56 L 46 56 C 30 36, 26 16, 16 0 Z"
                fill="var(--eb-paper)"
              />
            </svg>
            <span className="min-w-0 text-pretty text-sm font-bold">{renderInlineEmphasis(subtitle)}</span>
          </>
        ) : null}
      </div>
    </div>
  )
}

function StepSubBar({ badge, title, subtitle }: { badge?: string; title: string; subtitle?: string }) {
  return (
    <div className="kg-subbar flex min-h-11 items-stretch justify-between gap-3 overflow-hidden rounded-xl pr-4 shadow-2xs">
      <div className="flex min-w-0 flex-1 items-stretch gap-3">
        {badge ? (
          <span className="kg-subbar-badge flex min-w-11 shrink-0 items-center justify-center self-stretch px-3 text-base font-extrabold leading-none">
            {renderInlineEmphasis(badge)}
          </span>
        ) : null}
        <h3 className={`flex items-center py-2 text-base font-bold tracking-tight ${badge ? '' : 'pl-4'}`}>{renderInlineEmphasis(title)}</h3>
      </div>
      {subtitle ? <span className="flex shrink-0 items-center py-2 text-sm font-semibold">{renderInlineEmphasis(subtitle)}</span> : null}
    </div>
  )
}

function WritingCell({ glyph, guide, trace }: { glyph?: string; guide?: string; trace?: boolean }) {
  const patternId = useId()
  return (
    <div
      data-trace={trace ? 'true' : undefined}
      className="kg-paper relative flex size-16 items-center justify-center overflow-hidden rounded-lg border text-2xl font-semibold"
    >
      <svg aria-hidden="true" viewBox="0 0 64 64" className="pointer-events-none absolute inset-0 size-full">
        <defs>
          <pattern id={patternId} width="64" height="64" patternUnits="userSpaceOnUse">
            <line x1="0" y1="32" x2="64" y2="32" stroke="var(--eb-notebook-rule)" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="32" y1="0" x2="32" y2="64" stroke="var(--eb-notebook-rule)" strokeDasharray="3 3" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="64" height="64" fill={`url(#${patternId})`} />
      </svg>
      <span
        aria-hidden={trace ? 'true' : undefined}
        className={trace ? 'kg-muted-ink relative z-10 select-none opacity-30' : 'relative z-10'}
      >
        {glyph ?? ''}
      </span>
      {guide ? <span className="kg-muted-ink absolute right-1 bottom-0.5 text-sm">{renderInlineEmphasis(guide)}</span> : null}
    </div>
  )
}

function SeriesChapterHeader({ title, subtitle, translation, badge }: { title: string; subtitle?: string; translation?: string; badge?: string }) {
  const host = useHost()
  const resolvedSub = subtitle ?? translation
  return (
    <header className="flex flex-wrap items-baseline gap-x-5 gap-y-2 border-b border-border/60 pb-4">
      {badge ? (
        <div className="flex items-baseline gap-2">
          <span className="kg-accent-ink text-sm font-extrabold uppercase tracking-widest">
            {host.t('ebook.chapter.badgePrefix')}
          </span>
          <span className="kg-chapter-num text-5xl leading-none sm:text-6xl">{renderInlineEmphasis(badge)}</span>
        </div>
      ) : null}
      <div className="flex flex-col gap-0.5">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(title)}</h1>
        {resolvedSub ? <p className="kg-muted-ink text-balance text-sm font-medium uppercase tracking-wider">{renderInlineEmphasis(resolvedSub)}</p> : null}
      </div>
    </header>
  )
}

function SeriesNoteCallout({
  tone,
  title,
  titleTranslation,
  translationLang,
  children,
}: {
  tone: 'info' | 'tip' | 'culture' | 'pronunciation' | 'warning'
  title?: string
  titleTranslation?: string
  translationLang?: string
  children: ReactNode
}) {
  const host = useHost()
  if (tone === 'tip') {
    const { label, heading } = splitTipTitle(title ?? host.t('ebook.tip.badge'))
    return (
      <aside data-tone={tone} className="kg-tip-callout flex flex-col gap-2 rounded-2xl border p-4 text-sm">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          {label ? (
            <span className="kg-subbar-badge rounded-full px-3 py-0.5 text-sm font-extrabold uppercase tracking-wider">{renderInlineEmphasis(label)}</span>
          ) : null}
          {heading ? <span className="kg-accent-ink text-balance text-base font-bold leading-snug">{renderInlineEmphasis(heading.replaceAll(' · ', '\u00A0· '))}</span> : null}
        </div>
        <div className="leading-relaxed">{children}</div>
      </aside>
    )
  }
  return (
    <aside data-tone={tone} className="kg-soft-surface kg-note-callout flex flex-col gap-1.5 rounded-2xl border p-4 pl-5 text-sm">
      {title ? <div className="kg-accent-ink text-sm font-extrabold uppercase tracking-wider">{renderInlineEmphasis(title)}</div> : null}
      {titleTranslation ? (
        <p data-title-translation="" lang={translationLang} className="kg-muted-ink text-pretty text-sm">
          {renderInlineEmphasis(titleTranslation)}
        </p>
      ) : null}
      <div className="leading-relaxed">{children}</div>
    </aside>
  )
}

function SeriesHangeulStrokeTable({ caption, rows }: { caption?: string; rows: readonly HangeulStrokeRow[] }) {
  const host = useHost()
  const colGlyph = host.t('ebook.hangeul.colGlyph')
  const colSound = host.t('ebook.hangeul.colSound')
  const colStrokes = host.t('ebook.hangeul.colStrokes')
  return (
    <div tabIndex={0} role="region" aria-label={stripInlineEmphasis(caption) ?? colStrokes} className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full border-collapse text-left text-sm">
        {caption ? (
          <caption className="kg-example-frame border-b border-border px-4 py-2 text-left text-pretty text-sm font-bold">
            {renderInlineEmphasis(caption)}
          </caption>
        ) : null}
        <thead>
          <tr className="kg-example-frame border-b border-border">
            <th className="whitespace-nowrap px-4 py-2.5 font-bold">{colGlyph}</th>
            <th className="whitespace-nowrap px-4 py-2.5 font-bold">{colSound}</th>
            <th className="whitespace-nowrap px-4 py-2.5 font-bold">{colStrokes}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr key={`${row.glyph}-${rowIdx}`} className="border-b border-border last:border-b-0">
              <td className="px-4 py-3">
                <WritingCell glyph={row.glyph} />
              </td>
              <td className="px-4 py-3 text-sm font-medium">
                <div className="flex flex-col gap-0.5">
                  {row.name ? <span className="font-bold">{renderInlineEmphasis(row.name)}</span> : null}
                  {row.romanization ? <span className="kg-muted-ink">[{renderInlineEmphasis(row.romanization)}]</span> : null}
                  {row.audio ? <span className="pt-1">{row.audio}</span> : null}
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <HangeulStrokeDiagram glyph={row.glyph} />
                  {(row.strokes ?? []).map((stroke, strokeIdx) => (
                    <span key={strokeIdx} className="kg-paper rounded-lg border px-2.5 py-1 text-sm font-semibold">
                      {strokeIdx + 1}. {renderInlineEmphasis(stroke)}
                    </span>
                  ))}
                  {Array.from({ length: row.practiceCount ?? 0 }).map((_, cellIdx) => (
                    <WritingCell
                      key={`p-${cellIdx}`}
                      glyph={cellIdx === 0 ? row.glyph : undefined}
                      trace={cellIdx === 0}
                    />
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const seriesCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, side, pageKind, children }) => {
    const isOpener = pageKind === 'chapter-opener'
    if (isOpener) {
      return (
        <section data-object="" className="kg-opener-shell mx-auto w-full max-w-[860px] break-keep rounded-none p-2 shadow-none sm:rounded-3xl sm:p-5 sm:shadow-sm">
          <div className="kg-opener-inner flex flex-col gap-5 rounded-2xl border-4 p-4 sm:gap-6 sm:p-8">{children}</div>
        </section>
      )
    }
    return (
      <section data-object="" className="kg-paper mx-auto flex w-full max-w-[860px] break-keep flex-col gap-5 rounded-none border-0 border-b px-3.5 py-4 shadow-none sm:gap-6 sm:rounded-3xl sm:border sm:p-8 sm:shadow-sm">
        <div className="flex flex-col gap-5">{children}</div>
        {pageLabel.length > 0 ? (
          <footer
            className={`kg-muted-ink flex items-center border-t border-border/60 pt-3 text-sm font-semibold ${
              side === 'right' ? 'justify-end' : 'justify-start'
            }`}
          >
            <span>{pageLabel}</span>
          </footer>
        ) : null}
      </section>
    )
  },

  ChapterHeader: SeriesChapterHeader,

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance }) => {
    const resolvedSub = subtitle ?? translation
    if (level === 3 && badge && appearance === 'exercise-number') {
      return (
        <div data-section-level="3" data-numbered-prompt="" className="flex items-start gap-3">
          <span data-exercise-number={badge} className="eb-exercise-number shrink-0">{badge}</span>
          <div className="flex min-w-0 max-w-prose flex-1 flex-col gap-0.5">
            <h3 className="text-pretty text-sm font-semibold">{renderInlineEmphasis(title)}</h3>
            {resolvedSub ? <p className="kg-muted-ink text-pretty text-sm">{renderInlineEmphasis(resolvedSub)}</p> : null}
          </div>
        </div>
      )
    }
    if (level === 3) {
      return (
        <div data-section-level="3" className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-1">
          <span className="inline-flex max-w-full items-baseline gap-2">
            <span aria-hidden="true" className="kg-accent-ink shrink-0 text-sm">▶</span>
            <h3 className="min-w-0 text-base font-bold">{renderInlineEmphasis(title)}</h3>
          </span>
          {resolvedSub ? <span className="kg-muted-ink min-w-0 text-sm font-medium">{renderInlineEmphasis(resolvedSub)}</span> : null}
        </div>
      )
    }
    if (badge) {
      return <StepSubBar badge={badge} title={title} subtitle={resolvedSub} />
    }
    return <RibbonSectionBanner title={title} subtitle={resolvedSub} />
  },

  ExampleFrame: ({ label, children }) => (
    <div className="kg-example-frame flex flex-col gap-3 rounded-2xl p-4 sm:p-5">
      {label ? <div className="kg-accent-ink text-sm font-bold tracking-wide">{renderInlineEmphasis(label)}</div> : null}
      <div className="flex flex-col gap-2.5">{children}</div>
    </div>
  ),

  DialogueItem: ({ speaker, children, translation }) => (
    <div className="kg-soft-surface flex flex-col gap-1 rounded-xl border px-4 py-3">
      <span className="kg-accent-ink text-sm font-bold">{renderInlineEmphasis(speaker)}</span>
      <div className="text-base leading-relaxed">{children}</div>
      {translation ? <p className="kg-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p> : null}
    </div>
  ),

  VocabChip: ({ term, termLang, subtext, media, saved, onSelect }) => (
    <button
      type="button"
      onClick={onSelect}
      data-saved={saved ? '' : undefined}
      className="kg-vocab-chip flex h-full w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors hover:opacity-95"
    >
      {media ? <span className="shrink-0">{media}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="flex w-full items-center justify-between gap-2">
          <span {...explanationLangAttrs(termLang)} className="text-base font-bold">{renderInlineEmphasis(term)}</span>
          {saved ? (
            <span aria-hidden="true" className="kg-accent-ink text-sm font-bold">
              ★
            </span>
          ) : null}
        </span>
        {subtext ? <span className="kg-muted-ink text-sm">{renderInlineEmphasis(subtext)}</span> : null}
      </span>
    </button>
  ),

  AnswerLine: ({ index, before, after, input, status }) => (
    <div data-grade-status={status} className="flex flex-wrap items-center gap-2 text-base">
      {index !== undefined ? <span className="kg-accent-ink font-bold">({index})</span> : null}
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </div>
  ),

  ItemNumber: ({ value }) => (
    <span className="kg-accent-ink inline-flex min-w-7 items-center justify-start text-sm font-bold">
      {typeof value === 'number' ? `(${String(value)})` : renderInlineEmphasis(value)}
    </span>
  ),

  NoteCallout: SeriesNoteCallout,

  IllustrationFrame: ({ src, alt, caption }) => (
    <figure className="kg-soft-surface flex flex-col gap-2 rounded-2xl border p-4">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} className="max-h-96 w-auto self-center rounded-xl object-contain" />
      ) : (
        <div role="img" aria-label={stripInlineEmphasis(alt)} className="kg-muted-ink flex min-h-36 items-center justify-center rounded-xl border border-dashed border-border p-4 text-center text-pretty text-sm">
          {renderInlineEmphasis(alt)}
        </div>
      )}
      {caption ? <figcaption className="kg-muted-ink text-center text-pretty text-sm font-medium">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

const seriesOptionalCapabilities: EbookOptionalCapabilities = {
  WritingGridCell: ({ glyph, guide, trace }) => <WritingCell glyph={glyph} guide={guide} trace={trace} />,
  HangeulStrokeTable: ({ caption, rows }) => <SeriesHangeulStrokeTable caption={caption} rows={rows} />,
  WordBank: ({ words }) => (
    <div className="kg-example-frame flex flex-wrap gap-2 rounded-xl border border-dashed border-border p-3">
      {words.map((word) => (
        <span key={word} className="kg-paper rounded-lg border px-3 py-1 text-sm font-semibold">
          {renderInlineEmphasis(word)}
        </span>
      ))}
    </div>
  ),
  CueTable: SeriesCueTable,
}

function SeriesCueTable({
  caption,
  badge,
  footnote,
  headers,
  rows,
  columnGroups,
  firstCellSpans,
  secondCellSpans,
  rowNotes,
  columns,
  headerHidden = false,
}: {
  caption?: string
  badge?: string
  footnote?: string
  headers: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  columnGroups?: readonly BookTableColumnGroup[]
  firstCellSpans?: readonly number[]
  secondCellSpans?: readonly number[]
  rowNotes?: readonly (string | undefined)[]
  columns?: readonly BookTableColumn[]
  headerHidden?: boolean
}) {
  const { frameRef, frameProps } = useTableFit()
  const firstSpans = spansWithRowNotes(firstCellSpans, rowNotes)
  const secondSpans = spansWithRowNotes(secondCellSpans, rowNotes)
  const host = useHost()
  return (
    <div tabIndex={0} role="region" aria-label={stripInlineEmphasis(caption) ?? host.t('ebook.table.label')} className="flex flex-col gap-1.5 overflow-x-auto">
      <div ref={frameRef} {...frameProps} data-table-calendar={isCalendarTable(headers) ? '' : undefined} className="@container overflow-x-auto rounded-2xl border border-border">
        <table className="w-full border-collapse text-left text-sm">
          {caption || badge ? (
            <caption className="kg-example-frame border-b border-border px-4 py-2 text-left text-pretty text-sm font-bold">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {caption ? <span>{renderInlineEmphasis(caption)}</span> : null}
                {badge ? <span className="eb-muted-ink text-xs font-semibold">{renderInlineEmphasis(badge)}</span> : null}
              </div>
            </caption>
          ) : null}
          <thead>
            <BookTableColumnGroupRow groups={columnGroups} rowClassName="kg-example-frame border-b border-border" cellClassName="px-2 sm:px-4 py-2.5 sm:whitespace-nowrap font-bold" />
            <tr className={headerHidden ? 'sr-only' : 'kg-example-frame border-b border-border'}>
              {headers.map((header, idx) => (
                <th key={`${renderInlineEmphasis(header)}-${String(idx)}`} className="px-2 sm:px-4 py-2.5 sm:whitespace-nowrap font-bold">
                  {renderInlineEmphasis(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, rIdx) => {
              const span0 = firstSpans?.[rIdx] ?? 1
              const span1 = secondSpans?.[rIdx] ?? 1
              return (
                <Fragment key={rIdx}>
                  <tr className={rowNotes?.[rIdx] ? undefined : 'border-b border-border last:border-b-0'}>
                    {cells.map((cell, cIdx) => {
                      if (cIdx === 0 && span0 === 0) return null
                      if (cIdx === 1 && span1 === 0) return null
                      const rowSpan =
                        cIdx === 0 && span0 > 1
                          ? span0
                          : cIdx === 1 && span1 > 1
                            ? span1
                            : undefined
                      return (
                        <td key={cIdx} {...stackedCellProps(columns?.[cIdx], cIdx)} rowSpan={rowSpan} className="px-2 sm:px-4 py-2.5">
                          {cell}
                        </td>
                      )
                    })}
                  </tr>
                  <BookTableRowNote
                    note={rowNotes?.[rIdx]}
                    rowIdx={rIdx}
                    columnCount={cells.length}
                    firstCellSpans={firstCellSpans}
                    secondCellSpans={secondCellSpans}
                    rowClassName="border-b border-border last:border-b-0"
                    cellClassName="px-2 sm:px-4 pb-2.5"
                  />
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {footnote ? <p className="eb-muted-ink text-xs leading-5">{renderInlineEmphasis(footnote)}</p> : null}
    </div>
  )
}

export const koreanGeneralSeriesKit: EbookTemplateKit = defineEbookKit({
  coreKit: seriesCoreKit,
  optionalCapabilities: seriesOptionalCapabilities,
  strategies: {
    ...textbookStrategies,
    exerciseBehavior: lockOnCheckBehavior,
    translations: koreanGeneralTranslations,
  },
})
