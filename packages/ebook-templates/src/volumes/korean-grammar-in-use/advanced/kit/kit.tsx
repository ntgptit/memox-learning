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

function OpenerBrushRing({ badge }: { badge: string }): ReactNode {
  return (
    <div className="relative inline-flex size-24 shrink-0 items-center justify-center sm:size-28">
      <svg aria-hidden="true" viewBox="0 0 120 120" className="absolute inset-0 size-full">
        <circle cx="60" cy="60" r="52" fill="#f5f6fb" />
        <circle
          cx="60"
          cy="60"
          r="46"
          fill="none"
          stroke="#434778"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          opacity="0.35"
        />
      </svg>
      <span className="kgiu-adv-opener-ring-text relative z-10 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {renderInlineEmphasis(badge)}
      </span>
    </div>
  )
}

function BrushTailSvg({ className }: { className?: string }): ReactNode {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 16" className={`h-4 w-8 shrink-0 ${className ?? ''}`} fill="currentColor">
      <path d="M2 10c8-5 19-6 32-3-9 2-18 5-29 7-2 .4-4-2.5-3-4Z" />
    </svg>
  )
}

const advancedCoreKit: EbookCoreKit = {
  ...kgiuSeriesCoreKit,

  PageFrame: ({ pageLabel, pageKind, runningText, children }) => {
    if (pageKind === 'chapter-opener') {
      return (
        <section
          data-object=""
          data-page-kind={pageKind}
          className="relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-2xl sm:border sm:shadow-xs"
        >
          <div className="kgiu-adv-opener-sheet flex flex-1 flex-col gap-6 p-6 sm:p-8">
            {children}
            {pageLabel.length > 0 ? (
              <footer className="mt-auto flex items-center justify-between border-t border-white/25 pt-3 text-xs font-semibold">
                <span>{runningText ?? 'Korean Grammar in Use · Advanced'}</span>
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
          className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col overflow-hidden rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] sm:rounded-2xl sm:border sm:shadow-xs"
        >
          <div aria-hidden="true" className="kgiu-adv-test-header h-3 w-full" />
          <div className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
            {children}
            {pageLabel.length > 0 ? (
              <footer className="mt-auto flex items-center justify-between border-t border-[var(--eb-paper-edge)] pt-3 text-xs text-[var(--eb-ink-muted)]">
                <span>{runningText ?? 'Korean Grammar in Use · Advanced'}</span>
                <span className="font-bold tabular-nums">{pageLabel}</span>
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
            <span>{runningText ?? 'Korean Grammar in Use · Advanced'}</span>
            <span className="font-bold tabular-nums">{pageLabel}</span>
          </footer>
        ) : null}
      </section>
    )
  },

  ChapterHeader: ({ title, subtitle, translation, badge, audioCue }) => (
    <header className="flex flex-col gap-4 border-b border-white/30 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {badge ? <OpenerBrushRing badge={badge} /> : null}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:items-end sm:text-right">
          <h1 className="text-balance font-serif text-2xl font-extrabold tracking-tight sm:text-3xl">
            {renderInlineEmphasis(title)}
          </h1>
          {subtitle ? <p className="text-base font-medium opacity-95">{renderInlineEmphasis(subtitle)}</p> : null}
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
        {audioCue}
      </div>
    </header>
  ),

  SectionHeading: ({ title, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'label-grammar' || appearance === 'label-situation') {
      return (
        <div data-kgiu-heading={appearance} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="kgiu-adv-brush-wine inline-flex items-center rounded-lg px-4 py-1 text-2xl font-bold leading-tight">
                {renderInlineEmphasis(title)}
              </h3>
              <BrushTailSvg className="text-[var(--kgiu-adv-wine)]" />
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
            <h3 className="kgiu-adv-olive-tab inline-flex items-center rounded-lg px-4 py-1 text-xl font-bold leading-tight">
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
              <h3 className="kgiu-adv-brush-slate inline-flex items-center rounded-lg px-4 py-1 text-2xl font-bold leading-tight">
                {renderInlineEmphasis(title)}
              </h3>
              <BrushTailSvg className="text-[var(--kgiu-adv-slate)]" />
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
            <div className="flex items-center gap-2">
              <h3 className="kgiu-adv-brush-violet inline-flex items-center rounded-lg px-4 py-1 text-2xl font-bold leading-tight">
                {renderInlineEmphasis(title)}
              </h3>
              <BrushTailSvg className="text-[var(--kgiu-adv-violet)]" />
            </div>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (appearance === 'column') {
      return (
        <div data-kgiu-heading="column" className="flex flex-col gap-1">
          <h4 className="kgiu-adv-column-bar rounded-lg px-3 py-2 text-center text-sm font-bold tracking-tight">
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
              <h3 className="min-w-0 text-balance text-lg font-extrabold tracking-tight">
                {renderInlineEmphasis(title)}
              </h3>
            </div>
            {audioCue}
          </div>
          {translation ? <p className="kgiu-translation-line text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      )
    }

    if (level === 2 && (badge || !appearance)) {
      return (
        <div data-kgiu-heading="lesson" className="flex flex-col gap-1">
          <div className="kgiu-adv-lesson-band flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {badge ? (
                <span className="kgiu-adv-lesson-badge inline-flex size-10 shrink-0 items-center justify-center rounded-full font-sans text-base font-extrabold tabular-nums">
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

  NoteCallout: (props) => {
    if (props.tone === 'tip' && !props.appearance) {
      return (
        <aside
          data-kgiu-note="tip"
          data-note-source-empty={!props.body ? 'true' : undefined}
          className="kgiu-frame-note flex flex-col gap-2 rounded-2xl border p-4 text-sm"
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
    audioTrigger: kgiuDiscAudioStrategy,
  },
})
