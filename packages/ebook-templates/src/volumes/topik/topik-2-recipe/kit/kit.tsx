import { createContext, useContext, type ReactNode } from 'react'

import { explanationLangAttrs } from '../../../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../../../core/kit/builder.ts'
import type { EbookCoreKit, EbookOptionalCapabilities, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { mergeRowNotesIntoLastCell } from '../../../../core/primitives/book-table-notes.tsx'
import { printChartStrategy } from '../../../../core/strategies/chart-print.tsx'
import { lockOnCheckBehavior } from '../../../../core/strategies/exercise-behavior.ts'
import { createSplitAsidePageLayout } from '../../../../core/strategies/page-layout.tsx'
import { headphoneAudioStrategy } from '../../../../series/topik/audio-strategy.tsx'
import { ChapterTriangle, HanjiTexture, LatticeCorner } from '../../../../series/topik/ornaments.tsx'
import { examPaperQuestionStrategy } from '../../../../series/topik/question-strategy.tsx'
import { RankingTable } from '../../../../series/topik/ranking-table.tsx'
import { RecipeNote } from '../../../../series/topik/recipe-notes.tsx'
import { wongojiWriteStrategy } from '../../../../series/topik/write-strategy.tsx'

const LABEL_SPLIT = ' | '
const CHAPTER_LABEL = 'Chapter'
const EXAM_COVER_KICKER = '한·국·어·능·력·시·험·T·O·P·I·K·Ⅱ'
const LEADING_ARROW_RE = /^\s*[▶▸►]\s*/

function stripLeadingArrow(text: string): string {
  return text.replace(LEADING_ARROW_RE, '')
}

const PageFrameContext = createContext<{ pageKind: string; side?: string }>({ pageKind: 'content' })

function ExamCoverHeader({
  title,
  subtitle,
  translation,
  badge,
}: {
  title: string
  subtitle?: string
  translation?: string
  badge?: string
}) {
  const parts = subtitle ? subtitle.split(/\s*[·•]\s*/).filter(Boolean) : []
  const levelLine = parts[0] ?? subtitle
  const skillsLine = parts.length > 1 ? parts.slice(1).join(' · ') : undefined

  return (
    <header data-tr-exam-cover-head="" className="flex w-full flex-col items-center gap-10 text-center">
      <div className="flex w-full max-w-xl flex-col items-stretch gap-2.5">
        <p className="tr-exam-cover-kicker text-right text-xs font-medium tracking-[0.28em] sm:text-sm">
          {renderInlineEmphasis(badge ?? EXAM_COVER_KICKER)}
        </p>
        <div className="tr-exam-cover-pill rounded-2xl px-5 py-7 sm:px-12 sm:py-10">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{renderInlineEmphasis(title)}</h1>
        </div>
      </div>

      {levelLine ? (
        <div className="tr-exam-cover-level w-full max-w-xl border-y py-5">
          <p className="text-2xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(levelLine)}</p>
        </div>
      ) : null}

      {skillsLine ? (
        <p className="tr-exam-cover-skills mt-10 inline-block px-8 py-2 text-sm font-medium tracking-wide sm:px-16 sm:py-2.5 sm:text-base">
          {renderInlineEmphasis(skillsLine)}
        </p>
      ) : null}

      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </header>
  )
}

function RecipeChapterHeader({
  title,
  subtitle,
  translation,
  badge,
}: {
  title: string
  subtitle?: string
  translation?: string
  badge?: string
}) {
  const { pageKind, side } = useContext(PageFrameContext)
  if (pageKind === 'exam-cover') {
    return <ExamCoverHeader title={title} subtitle={subtitle} translation={translation} badge={badge} />
  }
  const bleedClass =
    side === 'left'
      ? '-ml-4 -mt-5 sm:-ml-9 sm:-mt-8 sm:w-[calc(91%+2.25rem)]'
      : side === 'right'
        ? '-ml-4 -mt-5 sm:-ml-12 sm:-mt-8 sm:w-[calc(91%+3rem)]'
        : '-ml-4 -mt-5 sm:-ml-10 sm:-mt-8 sm:w-[calc(91%+2.5rem)]'

  return (
    <div className="flex flex-col gap-2">
      <div className={`relative pt-[46px] sm:pt-[55px] ${bleedClass}`}>
        <LatticeCorner className="absolute top-0 left-0 z-0 size-[94px] sm:size-[108px]" />
        {badge ? (
          <ChapterTriangle
            label={CHAPTER_LABEL}
            className="absolute top-[20px] left-[8px] z-10 sm:top-[27px] sm:left-[12px]"
          />
        ) : null}
        <header
          data-tr-opener=""
          className="tr-opener relative overflow-hidden rounded-r-2xl"
        >
          <HanjiTexture />
          <div className="relative z-20 flex h-[96px] items-end gap-2 px-3 pb-[15px] sm:h-[114px] sm:gap-2 sm:pl-[40px] sm:pr-8 sm:pb-[19px]">
            {badge ? (
              <span className="tr-chapter-num inline-flex w-[76px] shrink-0 -translate-y-[8px] items-end justify-center text-[74px] leading-[0.82] sm:w-[76px] sm:-translate-y-[10px] sm:text-[92px]">
                {renderInlineEmphasis(badge)}
              </span>
            ) : null}
            {badge ? <span aria-hidden="true" className="tr-dash-rule h-[60px] w-0 shrink-0 border-l-2 border-dashed sm:h-[74px] sm:-translate-y-[2px]" /> : null}
            <div className="flex min-w-0 flex-col gap-1 pl-3 pb-[12px] sm:pl-4 sm:pb-[17px]">
              <h1 className="tr-opener-title text-balance text-3xl leading-none sm:text-[38px]">{renderInlineEmphasis(title)}</h1>
              {subtitle ? <p className="tr-opener-sub text-pretty text-sm">{renderInlineEmphasis(subtitle)}</p> : null}
            </div>
          </div>
        </header>
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function LabelFrame({ title, subtitle, translation }: { title: string; subtitle?: string; translation?: string }) {
  const [head, ...rest] = title.split(LABEL_SPLIT)
  const tail = rest.join(LABEL_SPLIT)
  return (
    <div data-section-variant="label" className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="tr-label-frame inline-flex items-center gap-2 border px-2.5 py-0.5 text-xs leading-5 font-normal sm:text-sm">
          <span>{renderInlineEmphasis(head ?? title)}</span>
          {tail ? (
            <>
              <span aria-hidden="true" className="tr-label-bar h-3 w-px" />
              <span className="tr-label-tail">{renderInlineEmphasis(tail)}</span>
            </>
          ) : null}
        </h3>
        {subtitle ? (
          <span className="text-sm font-normal sm:text-base">
            <span aria-hidden="true" className="tr-section-arrow">▶ </span>
            {renderInlineEmphasis(stripLeadingArrow(subtitle))}
          </span>
        ) : null}
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function YesangTab({ title, subtitle, translation }: { title: string; subtitle?: string; translation?: string }) {
  return (
    <div data-section-variant="tab" className="flex flex-col gap-1.5">
      <div className="tr-yesang-tab flex min-h-10 flex-wrap items-baseline gap-x-4 gap-y-1 border-x-[1.5px] border-t-[1.5px] px-5 pt-2.5 pb-1.5">
        <h2 className="text-2xl font-extrabold tracking-tight">{renderInlineEmphasis(title)}</h2>
        {subtitle ? <span className="eb-muted-ink text-sm font-medium">{renderInlineEmphasis(subtitle)}</span> : null}
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function SectionNumber({
  badge,
  title,
  subtitle,
  translation,
}: {
  badge: string
  title: string
  subtitle?: string
  translation?: string
}) {
  return (
    <div data-section-variant="numbered" className="mt-2 flex flex-col gap-3 sm:mt-4">
      <div className="tr-section-title flex items-center gap-3.5">
        <span className="tr-section-badge inline-flex size-8 shrink-0 items-center justify-center border-[1.5px] text-xl font-semibold leading-none sm:size-[38px] sm:text-[22px]">
          {renderInlineEmphasis(badge)}
        </span>
        <h2 className="tr-section-heading min-w-0 text-balance text-2xl tracking-tight sm:text-[28px]">
          {renderInlineEmphasis(title)}
        </h2>
      </div>
      {subtitle ? (
        <p className="tr-lead text-pretty text-sm leading-6 sm:pl-9 sm:text-base sm:leading-7">
          <span aria-hidden="true" className="tr-section-arrow">▶ </span>
          {renderInlineEmphasis(stripLeadingArrow(subtitle))}
        </p>
      ) : null}
      {translation ? (
        <p className={`tr-heading-vi eb-muted-ink text-pretty text-sm leading-relaxed ${subtitle ? 'sm:pl-9' : ''}`}>
          {renderInlineEmphasis(translation)}
        </p>
      ) : null}
    </div>
  )
}

function ExamPill({
  badge,
  title,
  subtitle,
  translation,
}: {
  badge: string
  title: string
  subtitle?: string
  translation?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3
          data-section-variant="exam-pill"
          className="tr-exam-pill inline-flex max-w-full flex-wrap items-baseline gap-x-2 self-start rounded-[calc(0.5lh+0.5rem)] border px-6 py-2 text-base font-bold tracking-tight sm:text-lg"
        >
          <span>{renderInlineEmphasis(badge)}</span>
          <span>{renderInlineEmphasis(title)}</span>
          {subtitle ? <span className="font-normal">{renderInlineEmphasis(subtitle)}</span> : null}
        </h3>
      </div>
      {translation ? (
        <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
      ) : null}
    </div>
  )
}

function SpiralRings(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 420 26" className="tr-spiral-rings mx-auto h-6 w-full max-w-lg" preserveAspectRatio="xMidYMid meet">
      {Array.from({ length: 12 }, (_, idx) => {
        const x = 18 + idx * 34
        return (
          <g key={idx}>
            <circle cx={x + 5} cy="22" r="3" fill="currentColor" opacity="0.35" />
            <path
              d={`M${String(x)} 6 C${String(x)} 1, ${String(x + 9)} 1, ${String(x + 9)} 7 L${String(x + 6)} 22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d={`M${String(x + 3.5)} 6 C${String(x + 3.5)} 2, ${String(x + 12)} 2, ${String(x + 12)} 8 L${String(x + 9)} 22`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>
        )
      })}
    </svg>
  )
}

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

  SectionHeading: ({ title, subtitle, translation, badge, level = 2 }) => {
    if (level === 3) {
      if (badge) return <ExamPill badge={badge} title={title} subtitle={subtitle} translation={translation} />
      return (
        <div data-section-level="3" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="min-w-0 text-base font-bold">
              <span aria-hidden="true" className="eb-accent-ink">▶ </span>
              {renderInlineEmphasis(stripLeadingArrow(title))}
            </h3>
            {subtitle ? <span className="eb-muted-ink min-w-0 text-sm">{renderInlineEmphasis(subtitle)}</span> : null}
          </div>
          {translation ? (
            <p className="tr-heading-vi eb-muted-ink text-pretty text-sm">{renderInlineEmphasis(translation)}</p>
          ) : null}
        </div>
      )
    }
    if (badge) return <SectionNumber badge={badge} title={title} subtitle={subtitle} translation={translation} />
    if (title.includes(LABEL_SPLIT)) return <LabelFrame title={title} subtitle={subtitle} translation={translation} />
    return <YesangTab title={title} subtitle={subtitle} translation={translation} />
  },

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

export const topikRecipeKit: EbookTemplateKit = defineEbookKit({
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
