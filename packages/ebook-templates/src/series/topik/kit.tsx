import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../core/kit/builder.ts'
import type { EbookCoreKit, EbookOptionalCapabilities, EbookTemplateKit } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { mergeRowNotesIntoLastCell } from '../../core/primitives/book-table-notes.tsx'
import { printChartStrategy } from '../../core/strategies/chart-print.tsx'
import { lockOnCheckBehavior } from '../../core/strategies/exercise-behavior.ts'
import { createSplitAsidePageLayout } from '../../core/strategies/page-layout.tsx'
import { headphoneAudioStrategy } from './strategies/audio-trigger-strategy.tsx'
import { examPaperQuestionStrategy } from './strategies/question-strategy.tsx'
import { wongojiWriteStrategy } from './strategies/write-surface-strategy.tsx'
import { PageFrameContext, RecipeChapterHeader, RecipeSectionHeading } from './ui/headings.tsx'
import { LatticeCorner, SpiralRings } from './ui/ornaments.tsx'
import { RankingTable } from './ui/ranking-table.tsx'
import { RecipeNote } from './ui/recipe-notes.tsx'

const recipeCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, side, pageKind, runningText, children }) => {
    const isExamCover = pageKind === 'exam-cover'
    const paddingClass =
      side === 'right'
        ? 'px-4 py-5 sm:py-8 sm:pl-12 sm:pr-9'
        : side === 'left'
          ? 'px-4 py-5 sm:py-8 sm:pl-9 sm:pr-12'
          : 'px-4 py-5 sm:px-10 sm:py-8'

    return (
      <PageFrameContext.Provider value={{ pageKind, side }}>
        <section
          data-object=""
          data-tr-page={pageKind}
          data-page-side={side}
          className={`tr-paper relative mx-auto flex min-h-136 w-full max-w-215 break-keep flex-col border-0 border-b max-sm:shadow-none! sm:border ${paddingClass}`}
        >
          {pageKind === 'level-opener' ? (
            <>
              <LatticeCorner className="absolute top-0 left-0 z-10 size-24 sm:size-36" />
              <LatticeCorner className="absolute right-0 bottom-0 z-10 size-24 rotate-180 sm:size-36" />
            </>
          ) : null}
          {isExamCover ? (
            <div className="tr-exam-cover-sheet flex flex-1 flex-col items-center justify-center py-12 sm:min-h-[760px]">
              <div className="flex w-full max-w-2xl flex-col items-stretch gap-6">{children}</div>
            </div>
          ) : (
            <div className="tr-page-flow flex flex-1 flex-col gap-6">{children}</div>
          )}
          {!isExamCover && pageKind !== 'level-opener' && pageLabel.length > 0 ? (
            <footer
              data-running-footer=""
              data-page-side={side}
              className={`tr-folio mt-auto flex items-baseline gap-2.5 pt-8 ${side === 'right' ? 'flex-row-reverse justify-start' : 'justify-start'}`}
            >
              <span className="text-base font-bold tabular-nums">{pageLabel}</span>
              {runningText ? <span className="tr-folio-text eb-muted-ink text-xs font-medium">{renderInlineEmphasis(runningText)}</span> : null}
            </footer>
          ) : null}
        </section>
      </PageFrameContext.Provider>
    )
  },

  ChapterHeader: RecipeChapterHeader,

  SectionHeading: RecipeSectionHeading,

  ExampleFrame: ({ label, variant = 'default', children }) => {
    if (variant === 'bogi') {
      return (
        <div data-example-variant="bogi" className="tr-bogi flex flex-col gap-1.5 py-1">
          {label ? (
            <span className="tr-bogi-badge inline-flex self-start px-2.5 py-0.5 text-xs font-bold tracking-wide">
              {renderInlineEmphasis(label)}
            </span>
          ) : null}
          <div className="tr-serif flex flex-col gap-1.5 pl-4 text-base leading-7 sm:pl-6">{children}</div>
        </div>
      )
    }
    if (variant === 'ordering') {
      return (
        <div data-example-variant="ordering" className="tr-ordering tr-serif flex flex-col gap-2 py-1 text-base leading-7">
          {label ? <p className="text-sm font-bold">{renderInlineEmphasis(label)}</p> : null}
          {children}
        </div>
      )
    }
    if (variant === 'spiral-outline') {
      return (
        <div data-example-variant="spiral-outline" className="tr-spiral-sheet relative flex flex-col gap-3 rounded-sm border px-5 pb-6 pt-2 shadow-sm sm:px-8 sm:pb-8">
          <SpiralRings />
          {label ? (
            <span className="tr-spiral-tag inline-flex self-start border px-2.5 py-0.5 text-sm font-bold tracking-wide">
              {renderInlineEmphasis(label)}
            </span>
          ) : null}
          <div className="tr-spiral-body flex flex-col gap-2.5 text-sm leading-7 sm:text-base">{children}</div>
        </div>
      )
    }
    return (
      <div className="tr-example flex flex-col gap-3 border px-4 py-4 sm:px-6">
        {label ? <p className="tr-example-label text-center text-base font-bold sm:text-lg">{renderInlineEmphasis(label)}</p> : null}
        <div className="tr-serif flex flex-col gap-2 text-base leading-7">{children}</div>
      </div>
    )
  },

  DialogueItem: ({ speaker, children, translation }) => (
    <div className="flex items-baseline gap-x-2">
      <span className="tr-dialogue-speaker w-10 shrink-0 text-sm font-semibold sm:w-11 sm:text-[15px]">{renderInlineEmphasis(speaker)}:</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="tr-serif text-[14.5px] leading-relaxed sm:text-[15px]">{children}</div>
        {translation ? <p className="tr-translation-vi eb-muted-ink text-pretty text-xs leading-relaxed sm:text-sm">{renderInlineEmphasis(translation)}</p> : null}
      </div>
    </div>
  ),

  VocabChip: ({ term, termLang, subtext, media, saved, onSelect }) => (
    <button
      type="button"
      onClick={onSelect}
      data-saved={saved ? '' : undefined}
      className="tr-vocab flex h-full w-full items-center gap-3 border-b px-1 py-2 text-left transition-colors"
    >
      {media ? <span className="shrink-0">{media}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="flex w-full items-center justify-between gap-2">
          <span {...explanationLangAttrs(termLang)} className="text-base font-bold">{renderInlineEmphasis(term)}</span>
          {saved ? (
            <span aria-hidden="true" className="eb-accent-ink text-sm font-bold">★</span>
          ) : null}
        </span>
        {subtext ? <span className="eb-muted-ink text-sm">{renderInlineEmphasis(subtext)}</span> : null}
      </span>
    </button>
  ),

  AnswerLine: ({ index, before, after, input, status }) => (
    <div data-grade-status={status} className="tr-serif flex flex-wrap items-center gap-2 text-base">
      {index !== undefined ? <span className="eb-accent-ink font-sans font-bold">({index})</span> : null}
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </div>
  ),

  ItemNumber: ({ value }) => (
    <span className="tr-item-number inline-flex min-w-5 items-baseline justify-start text-base font-bold leading-snug tabular-nums sm:min-w-6 sm:text-lg">
      {typeof value === 'number' ? `${String(value)}.` : renderInlineEmphasis(value)}
    </span>
  ),

  NoteCallout: RecipeNote,

  IllustrationFrame: ({ src, alt, caption }) => (
    <figure className="flex flex-col gap-2">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} className="tr-illustration max-h-96 w-auto self-center border object-contain" />
      ) : (
        <div role="img" aria-label={stripInlineEmphasis(alt)} className="eb-muted-ink flex min-h-36 items-center justify-center border border-dashed p-4 text-center text-pretty text-sm">
          {renderInlineEmphasis(alt)}
        </div>
      )}
      {caption ? <figcaption className="eb-muted-ink text-center text-pretty text-sm">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

const recipeCapabilities: EbookOptionalCapabilities = {
  WritingGridCell: ({ glyph, guide, trace }) => (
    <span data-trace={trace ? 'true' : undefined} className="tr-wongoji relative inline-flex size-10 items-center justify-center border text-xl">
      <span aria-hidden={trace ? 'true' : undefined} className={trace ? 'eb-muted-ink select-none opacity-40' : 'tr-wongoji-ink'}>
        {glyph ?? ''}
      </span>
      {guide ? <span className="eb-muted-ink absolute right-0.5 bottom-0 text-xs leading-none">{renderInlineEmphasis(guide)}</span> : null}
    </span>
  ),
  WordBank: ({ words }) => (
    <div className="tr-example tr-serif flex flex-wrap gap-x-1 gap-y-1 border px-4 py-2.5">
      {words.map((word, idx) => (
        <span key={word} className="inline-flex items-center gap-1">
          {idx > 0 ? <span aria-hidden="true" className="eb-muted-ink px-1">/</span> : null}
          <span>{renderInlineEmphasis(word)}</span>
        </span>
      ))}
    </div>
  ),
  CueTable: ({ rows, rowNotes, ...table }) => (
    <RankingTable {...table} rows={mergeRowNotesIntoLastCell(rows, rowNotes, table.firstCellSpans, table.secondCellSpans)} />
  ),
}

export const topikSeriesKit: EbookTemplateKit = defineEbookKit({
  coreKit: recipeCoreKit,
  optionalCapabilities: recipeCapabilities,
  strategies: {
    pageLayout: createSplitAsidePageLayout({
      gridClassName: 'eb-region-row grid gap-4 sm:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] sm:gap-6',
      asideBridgeClassName:
        "relative sm:after:pointer-events-none sm:after:absolute sm:after:top-full sm:after:left-0 sm:after:h-6 sm:after:border-l sm:after:border-[var(--tr-haeseol-line)] sm:after:content-['']",
      alignHeadingWithAside: true,
      groupRecipeExample: true,
    }),
    chart: printChartStrategy,
    question: examPaperQuestionStrategy,
    exerciseBehavior: lockOnCheckBehavior,
    writeSurface: wongojiWriteStrategy,
    audioTrigger: headphoneAudioStrategy,
  },
})
