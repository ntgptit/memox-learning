import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../../../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { retryThenRevealBehavior } from '../../../../core/strategies/exercise-behavior.ts'
import type { FrameRenderProps } from '../../../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuBrushBanner } from '../../../../series/korean-grammar-in-use/brush-label.tsx'
import { KgiuRunningFooter } from '../../../../series/korean-grammar-in-use/footer.tsx'
import {
  createKgiuPageLayout,
  KgiuFrameGroup,
  KgiuHeadingTranslation,
  KgiuLessonBand,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
} from '../../../../series/korean-grammar-in-use/kit.tsx'
import { createKgiuQuestionStrategy } from '../../../../series/korean-grammar-in-use/question-strategy.tsx'
import { kgiuItemPictures, kgiuTextPresentation, kgiuTranslations, kgiuWideTables } from '../../../../series/korean-grammar-in-use/text-presentation.tsx'

function OpenerBrushBlob({ badge }: { badge: string }): ReactNode {
  const numMatch = /^(\d+)(.*)$/.exec(badge.trim())
  return (
    <div className="kgiu-int-opener-blob relative inline-flex shrink-0 items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 180 180" className="absolute inset-0 size-full" fill="#faf7f9">
        <path d="M92 10c44-6 75 26 78 67 4 44-25 83-68 89-46 6-85-23-89-70-4-43 32-81 79-86Z" />
      </svg>
      <span className="kgiu-int-opener-blob-text relative z-10 inline-flex items-baseline leading-none">
        {numMatch ? (
          <>
            <span className="kgiu-int-opener-num font-extrabold tracking-tight">{numMatch[1]}</span>
            <span className="kgiu-int-opener-unit font-bold">{numMatch[2]}</span>
          </>
        ) : (
          <span className="kgiu-int-opener-num font-extrabold">{renderInlineEmphasis(badge)}</span>
        )}
      </span>
    </div>
  )
}

function IntermediateFrameGroup(props: FrameRenderProps): ReactNode {
  if (props.frame.kind === 'exercise') {
    return (
      <div className="kgiu-int-exercise-wrap -mx-4 flex flex-col sm:-mx-8">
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

const intermediatePageLayout = createKgiuPageLayout({
  id: 'kgiu-intermediate-layout',
  renderFrame: IntermediateFrameGroup,
  hideExerciseTranslationsByDefault: true,
  alignedCompareTable: true,
})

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
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Intermediate" hideEvenTitle />
          </div>
        </section>
      )
    }

    return (
      <section
        data-object=""
        data-page-kind={pageKind}
        className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 pt-6 pb-0 sm:rounded-lg sm:border sm:px-8 sm:pt-8 sm:shadow-xs"
      >
        <div className="kgiu-page-body flex flex-1 flex-col gap-6">{children}</div>
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Intermediate" />
      </section>
    )
  },

  ChapterHeader: ({ title, titleLang, subtitle, translation, badge, audioCue }) => {
    const host = useHost()
    return (
      <header className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          {badge ? <OpenerBrushBlob badge={badge} /> : null}
          {audioCue}
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end sm:text-right">
          <h1 {...explanationLangAttrs(titleLang)} className="kgiu-opener-title text-balance font-serif font-extrabold leading-tight tracking-tight">
            {renderInlineEmphasis(title)}
          </h1>
          {subtitle ? (
            <p lang="en" className="kgiu-opener-subtitle font-serif font-medium opacity-95">
              {renderInlineEmphasis(subtitle)}
            </p>
          ) : null}
          {translation ? (
            <p lang={host.translationLang} className="kgiu-opener-subtitle kgiu-translation-line text-pretty font-serif">
              {renderInlineEmphasis(translation)}
            </p>
          ) : null}
        </div>
      </header>
    )
  },

  SectionHeading: ({ title, titleLang, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <span className="kgiu-int-plum-splatter inline-flex min-w-0 items-center">
              <KgiuBrushBanner title={title} titleLang={titleLang} variant="plum-brush" showSplatter />
            </span>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-more' || appearance === 'label-compare') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <h3 {...explanationLangAttrs(titleLang)} className="kgiu-int-slate-box inline-flex items-center px-4 py-1 font-extrabold tracking-tight">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-practice') {
      return (
        <div data-kgiu-heading="label-practice" className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <span className="kgiu-int-olive-splatter inline-flex min-w-0 items-center">
              <KgiuBrushBanner title={title} titleLang={titleLang} variant="olive-brush" showSplatter />
            </span>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-check') {
      const splitCheck = /^(\d+장)\s+(.+)$/.exec(title.trim())
      return (
        <div data-kgiu-heading="label-check" className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <span className="kgiu-int-check-tab inline-flex min-w-0 items-center">
              <KgiuBrushBanner
                chapterBadge={splitCheck ? splitCheck[1] : undefined}
                title={splitCheck ? splitCheck[2]! : title}
                titleLang={titleLang}
                variant="slate-brush"
              />
            </span>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 {...explanationLangAttrs(titleLang)} className="kgiu-int-column-bar rounded px-3 py-2 text-center font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="kgiu-translation-line text-center text-pretty" />
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <KgiuLessonBand
          title={title}
          titleLang={titleLang}
          subtitle={subtitle}
          translation={translation}
          audioCue={audioCue}
          bandClassName="kgiu-int-lesson-band"
          badgeNode={
            badge ? (
              <span className="kgiu-int-lesson-badge inline-flex shrink-0 items-center justify-center rounded-full font-sans font-extrabold tabular-nums">
                {renderInlineEmphasis(badge)}
              </span>
            ) : undefined
          }
        />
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
    exerciseBehavior: retryThenRevealBehavior,
    audioTrigger: kgiuDiscAudioStrategy,
    text: kgiuTextPresentation,
    translations: kgiuTranslations,
    wideTables: kgiuWideTables,
    itemPictures: kgiuItemPictures,
  },
})
