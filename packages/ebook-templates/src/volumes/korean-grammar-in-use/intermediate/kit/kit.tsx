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

function BrushStrokesAccent({ className }: { className?: string }): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 24" className={`size-6 shrink-0 ${className ?? ''}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M5 17 11 5" />
      <path d="M12 19 18 7" />
      <path d="M19 17 24 10" />
    </svg>
  )
}

function OpenerBrushBlob({ badge }: { badge: string }): ReactNode {
  return (
    <div className="relative inline-flex size-24 shrink-0 items-center justify-center sm:size-28">
      <svg aria-hidden="true" viewBox="0 0 120 120" className="absolute inset-0 size-full" fill="#f7f4f6">
        <path d="M62 8c28-3 49 16 51 44 2 29-17 55-46 58-30 3-57-15-59-46-2-28 22-53 54-56Z" />
      </svg>
      <span className="kgiu-int-opener-blob-text relative z-10 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {renderInlineEmphasis(badge)}
      </span>
    </div>
  )
}

const intermediateCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-2xl sm:border sm:shadow-xs"
        >
          <div className="kgiu-int-opener-sheet flex flex-1 flex-col gap-6 p-6 sm:p-8">
            {children}
            {pageLabel.length > 0 ? (
              <footer className="mt-auto flex items-center justify-between border-t border-white/25 pt-3 text-xs font-semibold">
                <span>{runningText ?? 'Korean Grammar in Use · Intermediate'}</span>
                <span className="tabular-nums">{pageLabel}</span>
              </footer>
            ) : null}
          </div>
        </section>
      )
    }

    if (pageKind === 'chapter-test') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-2xl sm:border sm:shadow-xs"
        >
          <div className="kgiu-int-test-outer flex flex-1 flex-col gap-4 p-3 sm:p-6">
            <div className="flex flex-1 flex-col gap-6 rounded-2xl bg-[var(--eb-paper)] px-4 py-6 sm:px-6 sm:py-6">
              {children}
            </div>
            {pageLabel.length > 0 ? (
              <footer className="flex items-center justify-between px-2 text-xs font-semibold text-[var(--eb-ink)]">
                <span>{runningText ?? 'Korean Grammar in Use · Intermediate'}</span>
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
            <span>{runningText ?? 'Korean Grammar in Use · Intermediate'}</span>
            <span className="font-bold tabular-nums">{pageLabel}</span>
          </footer>
        ) : null}
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="flex flex-col gap-4 border-b border-white/30 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {badge ? <OpenerBrushBlob badge={badge} /> : null}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:items-end sm:text-right">
          <h1 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">{renderInlineEmphasis(title)}</h1>
          {subtitle ? <p className="text-base font-medium opacity-95">{renderInlineEmphasis(subtitle)}</p> : null}
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
        {audioCue}
      </div>
    </header>
  ),

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'label-grammar' || appearance === 'label-talk') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="kgiu-int-brush-plum inline-flex items-center rounded-full px-4 py-1 text-2xl font-bold leading-tight">
                {renderInlineEmphasis(title)}
              </h3>
              <BrushStrokesAccent className="text-[var(--eb-ink-accent)]" />
            </div>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-more' || appearance === 'label-compare') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-int-slate-box inline-flex items-center rounded-lg px-4 py-1 text-xl font-bold leading-tight">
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
            <div className="flex items-center gap-2">
              <h3 className="kgiu-int-brush-olive inline-flex items-center rounded-full px-4 py-1 text-2xl font-bold leading-tight">
                {renderInlineEmphasis(title)}
              </h3>
              <BrushStrokesAccent className="text-[var(--kgiu-int-olive)]" />
            </div>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'label-check') {
      return (
        <div data-kgiu-heading="label-check" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="kgiu-int-check-tab inline-flex items-center gap-2 rounded-lg px-4 py-2 text-lg font-extrabold tracking-tight">
              <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#3b456b]">
                ✓
              </span>
              <span>{renderInlineEmphasis(title)}</span>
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
          <h4 className="kgiu-int-column-bar rounded-lg px-3 py-2 text-center text-sm font-bold tracking-tight">
            {renderInlineEmphasis(title)}
          </h4>
          {translation ? <p className="kgiu-translation-line text-center text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-int-lesson-band flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {badge ? (
                <span className="kgiu-int-lesson-badge inline-flex size-10 shrink-0 items-center justify-center rounded-full font-sans text-base font-extrabold tabular-nums">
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

export const kgiuIntermediateKit: EbookTemplateKit = defineEbookKit({
  coreKit: intermediateCoreKit,
  optionalCapabilities: kgiuSeriesOptionalCapabilities,
  strategies: {
    ...defaultStrategies,
    pageLayout: kgiuPageLayout,
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
