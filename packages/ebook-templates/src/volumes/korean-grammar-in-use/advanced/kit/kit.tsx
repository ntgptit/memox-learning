import type { ReactNode } from 'react'

import { defineEbookKit } from '../../../../core/kit/builder.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import { KgiuBrushBanner } from '../../../../series/korean-grammar-in-use/brush-label.tsx'
import { KgiuRunningFooter } from '../../../../series/korean-grammar-in-use/footer.tsx'
import {
  kgiuPageLayout,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
  shouldShowKgiuHeadingTranslation,
} from '../../../../series/korean-grammar-in-use/kit.tsx'
import { createKgiuQuestionStrategy } from '../../../../series/korean-grammar-in-use/question-strategy.tsx'

function OpenerBrushRing({ badge }: { badge: string }): ReactNode {
  const numMatch = /^(\d+)(.*)$/.exec(badge.trim())
  return (
    <div className="relative inline-flex size-36 shrink-0 items-center justify-center sm:size-44">
      <svg aria-hidden="true" viewBox="0 0 140 140" className="absolute inset-0 size-full">
        <circle cx="70" cy="70" r="62" fill="#f5f6fb" />
        <path
          d="M70 10c32-2 58 22 60 56 2 34-24 62-58 64-35 2-62-24-62-58 0-35 26-60 60-62Z"
          fill="none"
          stroke="#434778"
          strokeWidth="3.5"
          strokeDasharray="10 6 4 6"
          opacity="0.32"
        />
      </svg>
      <span className="kgiu-adv-opener-ring-text relative z-10 inline-flex items-baseline leading-none">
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

function LessonBrushCircle({ badge }: { badge: string }): ReactNode {
  return (
    <span className="relative inline-flex size-14 shrink-0 items-center justify-center sm:size-16">
      <svg aria-hidden="true" viewBox="0 0 64 64" className="kgiu-adv-circle-svg absolute inset-0 size-full">
        <path
          d="M33 4c16-1 28 11 28 27 0 17-12 29-29 29-16 0-28-11-28-27C4 16 17 5 33 4Z"
          fill="currentColor"
        />
      </svg>
      <span className="relative z-10 font-sans text-2xl font-extrabold tabular-nums text-white sm:text-[28px]">
        {renderInlineEmphasis(badge)}
      </span>
    </span>
  )
}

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
          <div aria-hidden="true" className="kgiu-adv-test-header h-3 w-full" />
          <div className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
            {children}
            <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Advanced" />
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
        <KgiuRunningFooter pageLabel={pageLabel} side={side} runningText={runningText} levelLabel="Advanced" />
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        {badge ? <OpenerBrushRing badge={badge} /> : null}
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

    if (appearance === 'label-grammar' || appearance === 'label-situation') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <KgiuBrushBanner title={title} variant="wine-brush" />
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
            <h3 className="kgiu-adv-olive-tab inline-flex -rotate-2 items-center px-4 py-1 text-xl font-extrabold tracking-tight shadow-2xs">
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
            <KgiuBrushBanner title={title} variant="slate-brush" />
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
                  <LessonBrushCircle badge={splitCheck[1]!} />
                  <KgiuBrushBanner title={splitCheck[2]!} variant="violet-brush" />
                </>
              ) : (
                <KgiuBrushBanner title={title} variant="violet-brush" />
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
          <h4 className="kgiu-adv-column-bar rounded px-3 py-2 text-center text-base font-extrabold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          {translation ? <p className="kgiu-translation-line text-center text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 3 && badge) {
      return (
        <div data-kgiu-heading="sub-numbered" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="kgiu-adv-sub-badge inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold tabular-nums">
                {renderInlineEmphasis(badge)}
              </span>
              <h3 className="min-w-0 text-balance text-xl font-extrabold tracking-tight">
                {renderInlineEmphasis(title)}
              </h3>
            </div>
            {audioCue}
          </div>
          {showTr && translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-adv-lesson-band flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {badge ? <LessonBrushCircle badge={badge} /> : null}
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

  NoteCallout: (props) => {
    if (props.tone === 'tip' && !props.appearance) {
      return (
        <aside
          data-kgiu-note="tip"
          data-note-source-empty={!props.body ? 'true' : undefined}
          className="kgiu-frame-note flex flex-col gap-2 rounded-lg border p-4"
        >
          <span className="kgiu-adv-tip-pill inline-flex self-start rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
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
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: kgiuPageLayout,
    question: createKgiuQuestionStrategy({ hideExerciseTranslationsByDefault: true }),
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
