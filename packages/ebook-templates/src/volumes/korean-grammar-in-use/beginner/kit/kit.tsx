import type { ReactNode } from 'react'

import { explanationLangAttrs, printedLangAttrs } from '../../../../core/explanation/lang-attrs.ts'
import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { retryThenRevealBehavior } from '../../../../core/strategies/exercise-behavior.ts'
import type { FrameRenderProps } from '../../../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuIllustrationGallery } from '../../../../series/korean-grammar-in-use/blocks-shared.tsx'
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
import { BEGINNER_APPENDIX_HEADINGS } from './appendix-headings.tsx'

function BeginnerFrameGroup(props: FrameRenderProps): ReactNode {
  if (props.frame.kind === 'exercise') {
    return (
      <div className="kgiu-beg-exercise-wrap -mx-4 flex flex-col sm:-mx-8">
        <svg aria-hidden="true" viewBox="0 0 860 16" preserveAspectRatio="none" className="kgiu-beg-torn-edge block h-4 w-full">
          <path d="M0 16 L0 9 L35 5 L78 10 L130 4 L190 9 L260 5 L325 11 L395 4 L470 9 L545 5 L620 10 L695 4 L770 9 L830 5 L860 8 L860 16 Z" fill="currentColor" />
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

const beginnerPageLayout = createKgiuPageLayout({
  id: 'kgiu-beginner-layout',
  renderFrame: BeginnerFrameGroup,
  singleCompareWhiteCard: true,
})

function PushpinIcon(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="kgiu-beg-pin size-6 shrink-0" fill="currentColor">
      <circle cx="13" cy="7" r="5" />
      <path d="M11.5 11.5 7 21l2.2.8 4.8-9.3Z" />
    </svg>
  )
}

function SteppedDottedRule(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 420 18" preserveAspectRatio="none" className="kgiu-beg-step-rule h-4 min-w-12 flex-1">
      <path
        d="M2 5 L20 5 L20 14 L418 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="1.5 6"
      />
    </svg>
  )
}

const beginnerCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, side, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-lg sm:border sm:shadow-xs"
        >
          <div className="kgiu-beg-opener-sheet flex flex-1 flex-col gap-6 p-6 sm:p-10">
            {children}
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Beginning" onOpener hideEvenTitle />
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
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Beginning" hideEvenTitle />
      </section>
    )
  },

  ChapterHeader: ({ title, titleLang, badgeLang, subtitle, translation, badge, audioCue }) => {
    const host = useHost()
    const badgeParts = badge ? /^(\p{L}+)\s*(\d+\.?)$/u.exec(badge.trim()) : null
    return (
      <header data-opener-numbered={badge ? 'true' : 'false'} className="kgiu-beg-opener-card relative z-10 flex w-full flex-col gap-4 px-6 py-8 sm:w-[82%] sm:px-10 sm:py-10">
        {badge || audioCue ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          {badgeParts ? (
            <div lang={badgeLang ?? 'en'} className="flex items-baseline gap-2">
              <span className="kgiu-beg-unit-word font-bold opacity-90">{badgeParts[1]}</span>
              <span className="kgiu-beg-unit-num font-extrabold leading-none tracking-tight">
                {badgeParts[2]!.endsWith('.') ? badgeParts[2] : `${badgeParts[2]}.`}
              </span>
            </div>
          ) : badge ? (
            <span lang={badgeLang ?? 'en'} className="kgiu-beg-unit-num font-extrabold leading-none tracking-tight">
              {renderInlineEmphasis(badge)}
            </span>
          ) : null}
          {audioCue}
        </div>
        ) : null}
        {badge ? <hr className="kgiu-beg-opener-rule border-t-2 border-dotted" /> : null}
        <h1 lang={titleLang ?? 'en'} className="kgiu-opener-title text-balance font-extrabold leading-tight tracking-tight">
          {renderInlineEmphasis(title)}
        </h1>
        {subtitle ? (
          <p lang="en" className="kgiu-opener-subtitle font-medium opacity-95">
            {renderInlineEmphasis(subtitle)}
          </p>
        ) : null}
        {translation ? (
          <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </header>
    )
  },

  DialogueItem: ({ speaker, children, translation, translationLang, appearance }) => (
    <div data-kgiu-dialogue-item={appearance} className="kgiu-beg-conv-row flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2">
        <span className="kgiu-speaker eb-accent-ink font-sans font-extrabold">{renderInlineEmphasis(speaker)}</span>
        <div className="min-w-0 text-pretty leading-relaxed">{children}</div>
      </div>
      {translation ? (
        <div className="grid items-baseline gap-x-2 pl-8 sm:grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] sm:pl-0">
          <span aria-hidden="true" className="kgiu-speaker eb-accent-ink hidden font-sans font-extrabold sm:inline">
            {renderInlineEmphasis(speaker)}
          </span>
          <p lang={translationLang} className="kgiu-translation-line min-w-0 text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        </div>
      ) : null}
    </div>
  ),

  SectionHeading: ({ title, titleLang, badgeLang, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'question') {
      return kgiuSeriesCoreKit.SectionHeading({ title, titleLang, badgeLang, subtitle, translation, badge, level, appearance, audioCue })
    }
    const AppendixHeading = appearance === undefined ? undefined : BEGINNER_APPENDIX_HEADINGS[appearance]
    if (AppendixHeading !== undefined) {
      return <AppendixHeading title={title} titleLang={titleLang} badgeLang={badgeLang} translation={translation} badge={badge} level={level} appearance={appearance} audioCue={audioCue} />
    }
    const titleAttrs = printedLangAttrs(title, titleLang)

    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center gap-3">
            <h3 {...titleAttrs} className="kgiu-beg-label-plain shrink-0 font-extrabold tracking-tight">
              {renderInlineEmphasis(title)}
            </h3>
            <SteppedDottedRule />
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-more') {
      return (
        <div data-kgiu-heading="label-more" className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <h3 {...titleAttrs} className="kgiu-beg-more-pill inline-flex -rotate-2 items-center rounded-full px-6 py-1.5 font-bold leading-tight shadow-xs">
              <span>{renderInlineEmphasis(title)}</span>
            </h3>
            <div className="flex shrink-0 items-center gap-2">
              {audioCue}
              <PushpinIcon />
            </div>
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'label-compare') {
      return (
        <div data-kgiu-heading="label-compare" className="-mt-6 flex flex-col gap-1">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <h3 {...titleAttrs} className="kgiu-beg-compare-tab inline-flex items-center rounded-b-lg border border-t-0 px-4 py-1 font-extrabold tracking-tight">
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
            <h3 {...titleAttrs} className="kgiu-beg-practice-ribbon relative inline-flex -rotate-2 items-center px-7 py-2 font-bold leading-tight">
              <svg
                aria-hidden="true"
                viewBox="0 0 240 52"
                preserveAspectRatio="none"
                className="kgiu-beg-practice-torn pointer-events-none absolute inset-0 size-full"
              >
                <path
                  d="M4 6 L34 3 L66 7 L102 2 L144 6 L186 3 L236 7 L232 18 L238 30 L231 44 L192 48 L150 44 L108 49 L62 45 L24 49 L6 43 L2 28 L8 16 Z"
                  fill="currentColor"
                />
              </svg>
              <span className="kgiu-beg-practice-text relative z-10">{renderInlineEmphasis(title)}</span>
            </h3>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 {...explanationLangAttrs(titleLang)} className="kgiu-beg-column-bar px-4 py-2 text-center font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} className="kgiu-translation-line text-center text-pretty" />
        </div>
      )
    }

    if (level === 3 && badge) {
      return (
        <div data-kgiu-heading="sub-numbered" className="flex flex-col gap-1">
          <div className="flex flex-nowrap items-baseline justify-between gap-2">
            <h3 {...titleAttrs} className="kgiu-beg-sub-heading min-w-0 flex-1 text-pretty font-extrabold leading-snug tracking-tight">
              <span className="kgiu-beg-sub-num mr-2 tabular-nums">{renderInlineEmphasis(badge)}</span>
              {renderInlineEmphasis(title)}
            </h3>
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
          bandClassName="kgiu-beg-lesson-band"
          badgeNode={
            badge ? (
              <span className="kgiu-beg-lesson-badge inline-flex shrink-0 items-center justify-center rounded-full font-extrabold tabular-nums">
                {renderInlineEmphasis(badge)}
              </span>
            ) : undefined
          }
        />
      )
    }

    return kgiuSeriesCoreKit.SectionHeading({ title, titleLang, badgeLang, subtitle, translation, badge, level, appearance, audioCue })
  },
}

export const kgiuBeginnerKit: EbookTemplateKit = defineEbookKit({
  coreKit: beginnerCoreKit,
  optionalCapabilities: {
    ...kgiuSeriesOptionalCapabilities,
    IllustrationGallery: (props) => <KgiuIllustrationGallery {...props} captionAboveBilingual />,
  },
  strategies: {
    ...defaultStrategies,
    pageLayout: beginnerPageLayout,
    question: createKgiuQuestionStrategy({ hideExerciseTranslationsByDefault: true }),
    exerciseBehavior: retryThenRevealBehavior,
    audioTrigger: kgiuDiscAudioStrategy,
    text: kgiuTextPresentation,
    translations: kgiuTranslations,
    wideTables: kgiuWideTables,
    itemPictures: kgiuItemPictures,
  },
})
