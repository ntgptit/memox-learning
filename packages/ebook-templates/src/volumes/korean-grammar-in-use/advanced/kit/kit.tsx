import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../../../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { retryThenRevealBehavior } from '../../../../core/strategies/exercise-behavior.ts'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuBrushBanner } from '../../../../series/korean-grammar-in-use/brush-label.tsx'
import { KgiuRunningFooter } from '../../../../series/korean-grammar-in-use/footer.tsx'
import {
  createKgiuPageLayout,
  KgiuHeadingTranslation,
  KgiuLessonBand,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
} from '../../../../series/korean-grammar-in-use/kit.tsx'
import { createKgiuExerciseMatch } from '../../../../series/korean-grammar-in-use/match-exercise.tsx'
import { KGIU_JAMO_MATCH_BADGES } from '../../../../series/korean-grammar-in-use/match-helpers.tsx'
import { createKgiuQuestionStrategy } from '../../../../series/korean-grammar-in-use/question-strategy.tsx'
import { kgiuItemPictures, kgiuTextPresentation, kgiuTranslations, kgiuWideTables } from '../../../../series/korean-grammar-in-use/text-presentation.tsx'

function OpenerBrushRing({ badge }: { badge: string }): ReactNode {
  const numMatch = /^(\d+)(.*)$/.exec(badge.trim())
  return (
    <div className="kgiu-adv-opener-ring relative inline-flex shrink-0 items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 240 240" className="absolute inset-0 size-full">
        <path
          d="M122 14c58-4 102 36 106 98 4 62-38 112-102 114-64 3-112-38-114-100-2-60 46-108 110-112Z"
          fill="#f6f7fc"
        />
        <path
          d="M124 22c52-3 94 34 96 88 2 56-36 100-92 104-58 4-102-32-106-88-3-54 44-100 102-104Z"
          fill="none"
          stroke="#5f6294"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.22"
        />
        <path
          d="M188 44c22 18 34 48 30 82 M42 184c-18-22-24-54-16-86"
          fill="none"
          stroke="#ffffff"
          strokeWidth="7"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
      <span className="kgiu-adv-opener-ring-text relative z-10 inline-flex items-baseline leading-none">
        {numMatch ? (
          <>
            <span className="kgiu-adv-opener-num font-extrabold tracking-tight">{numMatch[1]}</span>
            <span className="kgiu-adv-opener-unit font-bold">{numMatch[2]}</span>
          </>
        ) : (
          <span className="kgiu-adv-opener-num font-extrabold">{renderInlineEmphasis(badge)}</span>
        )}
      </span>
    </div>
  )
}

function LessonBrushCircle({ badge }: { badge: string }): ReactNode {
  return (
    <span className="kgiu-adv-lesson-circle relative inline-flex shrink-0 items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 96 96" className="kgiu-adv-circle-svg absolute inset-0 size-full">
        <path
          d="M50 5c24-2 42 16 42 40 0 26-18 44-44 44-24 0-42-16-42-40C6 24 26 7 50 5Z"
          fill="currentColor"
        />
      </svg>
      <span className="kgiu-adv-circle-num relative z-10 font-sans font-extrabold tabular-nums text-white">
        {renderInlineEmphasis(badge)}
      </span>
    </span>
  )
}

const advancedPageLayout = createKgiuPageLayout({
  id: 'kgiu-advanced-layout',
  hideExerciseTranslationsByDefault: true,
  alignedCompareTable: true,
})

const advancedCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, side, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-lg sm:border sm:shadow-xs"
        >
          <div className="kgiu-adv-opener-sheet flex flex-1 flex-col gap-8 p-6 sm:p-10">
            {children}
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Advanced" onOpener />
          </div>
        </section>
      )
    }

    if (pageKind === 'chapter-test') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-lg sm:border sm:shadow-xs"
        >
          <div aria-hidden="true" className="kgiu-adv-test-header h-4 w-full" />
          <div className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
            {children}
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Advanced" />
          </div>
          <div aria-hidden="true" className="kgiu-adv-test-header h-4 w-full" />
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
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Advanced" />
      </section>
    )
  },

  ChapterHeader: ({ title, titleLang, subtitle, translation, badge, audioCue }) => {
    const host = useHost()
    return (
      <header className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          {badge ? <OpenerBrushRing badge={badge} /> : null}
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
    if (appearance === 'label-grammar' || appearance === 'label-situation') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <KgiuBrushBanner title={title} titleLang={titleLang} variant="wine-brush" />
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-more' || appearance === 'label-compare') {
      return (
        <div data-kgiu-heading={appearance} className="kgiu-adv-note-heading flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <h3 {...explanationLangAttrs(titleLang)} className="kgiu-adv-olive-tab inline-flex -rotate-2 items-center px-4 py-1 font-extrabold tracking-tight shadow-2xs">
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
            <KgiuBrushBanner title={title} titleLang={titleLang} variant="slate-brush" />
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
            <KgiuBrushBanner
              chapterBadge={splitCheck ? splitCheck[1] : undefined}
              title={splitCheck ? splitCheck[2]! : title}
              titleLang={titleLang}
              variant="violet-brush"
            />
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 {...explanationLangAttrs(titleLang)} className="kgiu-adv-column-bar rounded px-3 py-2 text-center font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="kgiu-translation-line text-center text-pretty" />
        </div>
      )
    }

    if (level === 3 && badge) {
      return (
        <div data-kgiu-heading="sub-numbered" className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="kgiu-adv-sub-badge inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold tabular-nums">
                {renderInlineEmphasis(badge)}
              </span>
              <h3 {...explanationLangAttrs(titleLang)} className="min-w-0 text-balance text-xl font-extrabold tracking-tight">
                {renderInlineEmphasis(title)}
              </h3>
            </div>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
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
          bandClassName="kgiu-adv-lesson-band"
          badgeNode={badge ? <LessonBrushCircle badge={badge} /> : undefined}
        />
      )
    }

    return kgiuSeriesCoreKit.SectionHeading({ title, subtitle, translation, badge, level, appearance, audioCue })
  },

  NoteCallout: (props) => {
    if (props.tone === 'tip' && !props.appearance) {
      return (
        <aside
          data-kgiu-note="tip"
          data-note-source-empty={!props.body ? 'true' : undefined}
          className="kgiu-frame-note flex flex-col gap-2 rounded-lg border p-4"
        >
          <span lang={props.titleLang ?? 'en'} className="kgiu-adv-tip-pill inline-flex self-start rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
            {props.title ? renderInlineEmphasis(props.title) : 'Tip'}
          </span>
          <div className="text-pretty leading-relaxed">{props.children}</div>
        </aside>
      )
    }
    return kgiuSeriesCoreKit.NoteCallout(props)
  },
}

export const kgiuAdvancedKit: EbookTemplateKit = defineEbookKit({
  coreKit: advancedCoreKit,
  optionalCapabilities: {
    ...kgiuSeriesOptionalCapabilities,
    ExerciseMatch: createKgiuExerciseMatch({ rightBadges: KGIU_JAMO_MATCH_BADGES }),
  },
  strategies: {
    ...defaultStrategies,
    pageLayout: advancedPageLayout,
    question: createKgiuQuestionStrategy({ hideExerciseTranslationsByDefault: true }),
    exerciseBehavior: retryThenRevealBehavior,
    audioTrigger: kgiuDiscAudioStrategy,
    text: kgiuTextPresentation,
    translations: kgiuTranslations,
    wideTables: kgiuWideTables,
    itemPictures: kgiuItemPictures,
  },
})
