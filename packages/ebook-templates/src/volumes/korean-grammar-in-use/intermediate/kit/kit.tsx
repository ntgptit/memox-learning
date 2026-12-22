import type { ReactNode } from 'react'

import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { createStackedPageLayout, type FrameRenderProps } from '../../../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuBrushBanner } from '../../../../series/korean-grammar-in-use/brush-label.tsx'
import { KgiuRunningFooter } from '../../../../series/korean-grammar-in-use/footer.tsx'
import {
  KgiuFrameGroup,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
  shouldShowKgiuHeadingTranslation,
} from '../../../../series/korean-grammar-in-use/kit.tsx'
import { createKgiuQuestionStrategy } from '../../../../series/korean-grammar-in-use/question-strategy.tsx'
import { KgiuDrillTipContext } from '../../../../series/korean-grammar-in-use/speaking-drill.tsx'
import type { EbookBlock } from '../../../../core/schema/index.ts'
import type { PageLayoutStrategy } from '../../../../core/strategies/contracts.ts'

function OpenerBrushBlob({ badge }: { badge: string }): ReactNode {
  const numMatch = /^(\d+)(.*)$/.exec(badge.trim())
  return (
    <div className="relative inline-flex size-36 shrink-0 items-center justify-center sm:size-44">
      <svg aria-hidden="true" viewBox="0 0 140 140" className="absolute inset-0 size-full" fill="#faf7f9">
        <path d="M72 8c34-4 58 20 60 52 3 34-19 64-53 69-36 4-66-18-69-54-3-33 25-63 62-67Z" />
      </svg>
      <span className="kgiu-int-opener-blob-text relative z-10 inline-flex items-baseline leading-none">
        {numMatch ? (
          <>
            <span className="text-5xl font-extrabold tracking-tight sm:text-[68px]">{numMatch[1]}</span>
            <span className="text-xl font-bold sm:text-2xl">{numMatch[2]}</span>
          </>
        ) : (
          <span className="text-4xl font-extrabold sm:text-5xl">{renderInlineEmphasis(badge)}</span>
        )}
      </span>
    </div>
  )
}

function IntermediateFrameGroup(props: FrameRenderProps): ReactNode {
  if (props.frame.kind === 'exercise') {
    return (
      <div className="-mx-4 flex flex-col sm:-mx-8">
        <svg aria-hidden="true" viewBox="0 0 860 20" preserveAspectRatio="none" className="kgiu-int-exercise-wave block h-5 w-full">
          <path d="M0 14 Q 110 2, 220 12 T 440 10 T 660 13 T 860 8 L 860 20 L 0 20 Z" fill="currentColor" />
        </svg>
        <section
          role="group"
          aria-label={props.ariaLabel}
          data-frame-id={props.frame.frameId}
          data-frame-kind={props.frame.kind}
          data-frame-continued={props.frame.continued ? 'true' : undefined}
          className="kgiu-frame kgiu-frame-exercise !mx-0 flex flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8"
        >
          {props.children}
        </section>
      </div>
    )
  }
  return <KgiuFrameGroup {...props} />
}

const intermediateStackedBase = createStackedPageLayout({ renderFrame: IntermediateFrameGroup })

const intermediatePageLayout: PageLayoutStrategy = {
  id: 'kgiu-intermediate-layout',
  Render: ({ page, blocks, renderBlock }) => {
    const tipMap = new Map<string, Extract<EbookBlock, { kind: 'glossary-box' }>>()
    const consumedTipIds = new Set<string>()
    for (let i = 0; i < blocks.length - 1; i += 1) {
      const curr = blocks[i]!
      const next = blocks[i + 1]!
      if (
        curr.kind === 'speaking-drill' &&
        next.kind === 'glossary-box' &&
        (next.payload.title ?? '').trim().toLowerCase() === 'tip'
      ) {
        tipMap.set(curr.blockId, next)
        consumedTipIds.add(next.blockId)
      }
    }
    const visibleBlocks = consumedTipIds.size > 0 ? blocks.filter((b) => !consumedTipIds.has(b.blockId)) : blocks
    return (
      <KgiuDrillTipContext.Provider value={tipMap}>
        <intermediateStackedBase.Render page={page} blocks={visibleBlocks} renderBlock={renderBlock} />
      </KgiuDrillTipContext.Provider>
    )
  },
}

const intermediateCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, side, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-lg sm:border sm:shadow-xs"
        >
          <div className="kgiu-int-opener-sheet flex flex-1 flex-col gap-8 p-6 sm:p-10">
            {children}
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Intermediate" onOpener />
          </div>
        </section>
      )
    }

    if (pageKind === 'chapter-test') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-lg sm:border sm:shadow-xs"
        >
          <div className="kgiu-int-test-outer flex flex-1 flex-col p-3 sm:p-6">
            <svg aria-hidden="true" viewBox="0 0 820 12" preserveAspectRatio="none" className="kgiu-int-deckle-edge block h-3 w-full">
              <path d="M0 12 L0 5 Q 40 2, 85 6 T 175 4 T 265 7 T 360 3 T 465 6 T 575 4 T 685 7 T 775 4 L820 6 L820 12 Z" fill="currentColor" />
            </svg>
            <div className="flex flex-1 flex-col gap-6 bg-[var(--eb-paper)] px-4 py-6 sm:px-8 sm:py-8">
              {children}
            </div>
            <svg aria-hidden="true" viewBox="0 0 820 12" preserveAspectRatio="none" className="kgiu-int-deckle-edge block h-3 w-full rotate-180">
              <path d="M0 12 L0 5 Q 40 2, 85 6 T 175 4 T 265 7 T 360 3 T 465 6 T 575 4 T 685 7 T 775 4 L820 6 L820 12 Z" fill="currentColor" />
            </svg>
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Intermediate" />
          </div>
        </section>
      )
    }

    return (
      <section
        data-object=""
        data-page-kind={pageKind}
        className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col gap-6 overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-6 sm:rounded-lg sm:border sm:px-8 sm:py-8 sm:shadow-xs"
      >
        <div className="flex flex-1 flex-col gap-6">{children}</div>
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Intermediate" />
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        {badge ? <OpenerBrushBlob badge={badge} /> : null}
        {audioCue}
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end sm:text-right">
        <h1 className="text-balance font-serif text-3xl font-extrabold leading-tight tracking-tight sm:text-[42px]">
          {renderInlineEmphasis(title)}
        </h1>
        {subtitle ? <p className="font-serif text-lg font-medium opacity-95 sm:text-xl">{renderInlineEmphasis(subtitle)}</p> : null}
        {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
      </div>
    </header>
  ),

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    const host = useHost()
    const showTr = Boolean(translation) && shouldShowKgiuHeadingTranslation(host.translationLang, { level, appearance })

    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="kgiu-int-plum-splatter inline-flex items-center">
              <KgiuBrushBanner title={title} variant="plum-brush" showSplatter />
            </span>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-more' || appearance === 'label-compare') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-int-slate-box inline-flex items-center px-4 py-1 text-xl font-extrabold tracking-tight">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-practice') {
      return (
        <div data-kgiu-heading="label-practice" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="kgiu-int-olive-splatter inline-flex items-center">
              <KgiuBrushBanner title={title} variant="olive-brush" showSplatter />
            </span>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-check') {
      const splitCheck = /^(\d+장)\s+(.+)$/.exec(title.trim())
      return (
        <div data-kgiu-heading="label-check" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              {splitCheck ? (
                <>
                  <span className="inline-flex size-16 items-center justify-center rounded-full border-2 border-[var(--kgiu-int-slate)] bg-[var(--eb-paper)] font-serif text-2xl font-extrabold text-[var(--eb-ink)]">
                    {splitCheck[1]}
                  </span>
                  <h3 className="kgiu-int-check-tab text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {renderInlineEmphasis(splitCheck[2]!)}
                  </h3>
                </>
              ) : (
                <h3 className="kgiu-int-check-tab text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {renderInlineEmphasis(title)}
                </h3>
              )}
            </div>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 className="kgiu-int-column-bar rounded px-3 py-2 text-center text-base font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          {translation ? <p className="kgiu-translation-line text-center text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-int-lesson-band flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {badge ? (
                <span className="kgiu-int-lesson-badge inline-flex size-12 shrink-0 items-center justify-center rounded-full font-sans text-2xl font-extrabold tabular-nums sm:size-14 sm:text-[28px]">
                  {renderInlineEmphasis(badge)}
                </span>
              ) : null}
              <h2 className="min-w-0 text-balance text-2xl font-extrabold leading-tight tracking-tight sm:text-[38px]">
                {renderInlineEmphasis(title)}
              </h2>
            </div>
            {audioCue}
          </div>
          {subtitle ? <p className="text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtitle)}</p> : null}
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    return kgiuSeriesCoreKit.SectionHeading({ title, subtitle, translation, badge, level, appearance, audioCue })
  },
}

export const kgiuIntermediateKit: EbookTemplateKit = defineEbookKit({
  coreKit: intermediateCoreKit,
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: intermediatePageLayout,
    question: createKgiuQuestionStrategy({ hideExerciseTranslationsByDefault: true }),
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
