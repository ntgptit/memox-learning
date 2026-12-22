import type { ReactNode } from 'react'

import { defineEbookKit } from '../../../../core/kit/builder.ts'
import type { EbookCoreKit, EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { defaultStrategies } from '../../../../core/strategies/defaults.tsx'
import { kgiuDiscAudioStrategy } from '../../../../series/korean-grammar-in-use/audio-disc.tsx'
import {
  kgiuPageLayout,
  kgiuSeriesCoreKit,
  kgiuSeriesOptionalCapabilities,
} from '../../../../series/korean-grammar-in-use/kit.tsx'

function PushpinIcon(): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="kgiu-beg-pin size-4 shrink-0" fill="currentColor">
      <circle cx="10" cy="6" r="4.5" />
      <path d="M9 10h2l-.6 7.5a.4.4 0 0 1-.8 0L9 10Z" />
    </svg>
  )
}

const beginnerCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-2xl sm:border sm:shadow-xs"
        >
          <div className="kgiu-beg-opener-sheet flex flex-1 flex-col gap-6 border-4 p-4 sm:p-8">
            {children}
            {pageLabel.length > 0 ? (
              <footer className="mt-auto flex items-center justify-between pt-2 text-xs font-semibold">
                <span>{runningText ?? 'Korean Grammar in Use · Beginning'}</span>
                <span className="tabular-nums">{pageLabel}</span>
              </footer>
            ) : null}
          </div>
        </section>
      )
    }

    return (
      <section
        data-object=""
        data-page-kind={pageKind}
        className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col gap-6 rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-6 sm:rounded-2xl sm:border sm:px-8 sm:py-8 sm:shadow-xs"
      >
        <div className="flex flex-col gap-6">{children}</div>
        {pageLabel.length > 0 ? (
          <footer className="mt-auto flex items-center justify-between border-t border-[var(--eb-paper-edge)] pt-3 text-xs text-[var(--eb-ink-muted)]">
            <span>{runningText ?? 'Korean Grammar in Use · Beginning'}</span>
            <span className="font-bold tabular-nums">{pageLabel}</span>
          </footer>
        ) : null}
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="kgiu-beg-opener-card flex flex-col gap-2 rounded-2xl px-6 py-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {badge ? (
          <span className="text-lg font-extrabold tracking-tight sm:text-xl">{renderInlineEmphasis(badge)}</span>
        ) : null}
        {audioCue}
      </div>
      {badge ? <hr className="kgiu-beg-opener-rule border-t border-dotted" /> : null}
      <h1 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">{renderInlineEmphasis(title)}</h1>
      {subtitle ? <p className="text-base font-medium opacity-95">{renderInlineEmphasis(subtitle)}</p> : null}
      {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
    </header>
  ),

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h3 className="kgiu-beg-label-plain shrink-0 text-base font-extrabold tracking-tight sm:text-lg">
              {renderInlineEmphasis(title)}
            </h3>
            <span aria-hidden="true" className="kgiu-beg-label-rule h-0 flex-1 border-t-2 border-dotted" />
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-more') {
      return (
        <div data-kgiu-heading="label-more" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="kgiu-beg-more-pill inline-flex items-center gap-2 rounded-full px-4 py-1 text-xl font-bold leading-tight shadow-2xs">
              <PushpinIcon />
              <span>{renderInlineEmphasis(title)}</span>
            </h3>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-compare') {
      return (
        <div data-kgiu-heading="label-compare" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-beg-compare-tab inline-flex items-center rounded-lg border px-4 py-1 text-base font-extrabold tracking-tight">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-practice') {
      return (
        <div data-kgiu-heading="label-practice" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-beg-practice-ribbon inline-flex items-center rounded-lg px-4 py-1 text-2xl font-bold leading-tight shadow-2xs">
              {renderInlineEmphasis(title)}
            </h3>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 className="kgiu-beg-column-bar rounded-lg px-3 py-2 text-center text-sm font-bold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          {translation ? <p className="kgiu-translation-line text-center text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-beg-lesson-band flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {badge ? (
                <span className="kgiu-beg-lesson-badge inline-flex size-10 shrink-0 items-center justify-center rounded-full text-base font-extrabold tabular-nums">
                  {renderInlineEmphasis(badge)}
                </span>
              ) : null}
              <h2 className="min-w-0 text-balance text-xl font-extrabold tracking-tight sm:text-2xl">
                {renderInlineEmphasis(title)}
              </h2>
            </div>
            {audioCue}
          </div>
          {subtitle ? <p className="text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtitle)}</p> : null}
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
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
    pageLayout: kgiuPageLayout,
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
