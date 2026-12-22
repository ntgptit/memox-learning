import type { ReactNode } from 'react'

import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { createStackedPageLayout, type FrameRenderProps } from '../../../../core/strategies/page-frames.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuRunningFooter } from '../../../../series/korean-grammar-in-use/footer.tsx'
import {
  KgiuFrameGroup,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
  shouldShowKgiuHeadingTranslation,
} from '../../../../series/korean-grammar-in-use/kit.tsx'
import { createKgiuQuestionStrategy } from '../../../../series/korean-grammar-in-use/question-strategy.tsx'

function BeginnerFrameGroup(props: FrameRenderProps): ReactNode {
  if (props.frame.kind === 'exercise') {
    return (
      <div className="-mx-4 flex flex-col sm:-mx-8">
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

const beginnerPageLayout = createStackedPageLayout({ renderFrame: BeginnerFrameGroup })

function PushpinIcon(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="kgiu-beg-pin size-6 shrink-0" fill="currentColor">
      <circle cx="13" cy="7" r="5" />
      <path d="M11.5 11.5 7 21l2.2.8 4.8-9.3Z" />
    </svg>
  )
}

function WavyDottedRule(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 12" preserveAspectRatio="none" className="kgiu-beg-wave h-3 min-w-12 flex-1">
      <path
        d="M2 6 Q 12 1, 22 6 T 42 6 T 62 6 T 82 6 T 102 6 T 122 6 T 142 6 T 162 6 T 182 6 T 202 6 T 222 6 T 242 6 T 262 6 T 282 6 T 302 6 T 322 6 T 342 6 T 362 6 T 382 6 T 398 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="1 7"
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
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Beginning" onOpener />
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
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Beginning" />
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => {
    const badgeParts = badge ? /^([A-Za-z]+)\s*(\d+\.?)$/.exec(badge.trim()) : null
    return (
      <header className="kgiu-beg-opener-card relative z-10 flex w-full flex-col gap-4 px-6 py-8 sm:w-[82%] sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          {badgeParts ? (
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold opacity-85 sm:text-2xl">{badgeParts[1]}</span>
              <span className="text-5xl font-extrabold leading-none tracking-tight sm:text-[64px]">
                {badgeParts[2]!.endsWith('.') ? badgeParts[2] : `${badgeParts[2]}.`}
              </span>
            </div>
          ) : badge ? (
            <span className="text-4xl font-extrabold leading-none tracking-tight sm:text-[56px]">
              {renderInlineEmphasis(badge)}
            </span>
          ) : null}
          {audioCue}
        </div>
        {badge ? <hr className="kgiu-beg-opener-rule border-t-2 border-dotted" /> : null}
        <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-[42px]">
          {renderInlineEmphasis(title)}
        </h1>
        {subtitle ? <p className="text-lg font-medium opacity-95">{renderInlineEmphasis(subtitle)}</p> : null}
        {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
      </header>
    )
  },

  DialogueItem: ({ speaker, children, translation, translationLang, appearance }) => (
    <div data-kgiu-dialogue-item={appearance} className="kgiu-beg-conv-row flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2">
        <strong className="kgiu-speaker eb-accent-ink font-sans font-extrabold">{renderInlineEmphasis(speaker)}</strong>
        <div className="min-w-0 text-pretty leading-relaxed">{children}</div>
      </div>
      {translation ? (
        <div className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2">
          <strong aria-hidden="true" className="hidden font-sans text-xs font-bold text-[var(--eb-ink-muted)] sm:inline">
            {renderInlineEmphasis(speaker)}
          </strong>
          <p lang={translationLang} className="kgiu-translation-line min-w-0 text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        </div>
      ) : null}
    </div>
  ),

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    const host = useHost()
    const showTr = Boolean(translation) && shouldShowKgiuHeadingTranslation(host.translationLang, { level, appearance })

    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h3 className="kgiu-beg-label-plain shrink-0 text-xl font-extrabold tracking-tight sm:text-[22px]">
              {renderInlineEmphasis(title)}
            </h3>
            <WavyDottedRule />
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-more') {
      return (
        <div data-kgiu-heading="label-more" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-beg-more-pill inline-flex -rotate-2 items-center rounded-full px-6 py-1 text-2xl font-bold leading-tight shadow-xs">
              <span>{renderInlineEmphasis(title)}</span>
            </h3>
            <div className="flex items-center gap-2">
              {audioCue}
              <PushpinIcon />
            </div>
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-compare') {
      return (
        <div data-kgiu-heading="label-compare" className="-mt-6 flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-beg-compare-tab inline-flex items-center rounded-b-lg border border-t-0 px-4 py-1 text-base font-extrabold tracking-tight">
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
            <h3 className="kgiu-beg-practice-ribbon inline-flex -rotate-2 items-center rounded px-6 py-1 text-3xl font-bold leading-tight shadow-xs">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 className="kgiu-beg-column-bar px-4 py-2 text-center text-lg font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          {translation ? <p className="kgiu-translation-line text-center text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-beg-lesson-band flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {badge ? (
                <span className="kgiu-beg-lesson-badge inline-flex size-12 shrink-0 items-center justify-center rounded-full text-2xl font-extrabold tabular-nums sm:size-14 sm:text-[28px]">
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

export const kgiuBeginnerKit: EbookTemplateKit = defineEbookKit({
  coreKit: beginnerCoreKit,
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: beginnerPageLayout,
    question: createKgiuQuestionStrategy({ hideExerciseTranslationsByDefault: false }),
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
