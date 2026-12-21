import { renderInlineEmphasis, stripInlineEmphasis } from '../../primitives/book-inline-text.tsx'
import { readingStrategies } from '../../strategies/defaults.tsx'
import { defineEbookKit } from '../builder.ts'
import type { EbookCoreKit, EbookTemplateKit } from '../contract.ts'

export const FALLBACK_READING_MARKER_CLASS = 'ebook-reading-surface'

export const fallbackReadingCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, children }) => (
    <section data-object="" data-ebook-mode="reading" className="ebook-reading-surface mx-auto flex max-w-3xl break-keep flex-col gap-5 rounded-none border-0 border-b border-border bg-card px-3.5 py-4 text-foreground sm:gap-6 sm:rounded-2xl sm:border sm:p-6">
      {pageLabel.length > 0 ? <div className="text-right text-sm font-medium text-muted-foreground">{pageLabel}</div> : null}
      {children}
    </section>
  ),
  ChapterHeader: ({ title, subtitle, translation, badge }) => {
    const resolvedSub = subtitle ?? translation
    return (
      <header className="flex flex-col gap-1 border-b border-border pb-4">
        {badge ? <span className="text-sm font-semibold uppercase tracking-wide text-primary">{renderInlineEmphasis(badge)}</span> : null}
        <h1 className="text-2xl font-bold text-foreground">{renderInlineEmphasis(title)}</h1>
        {resolvedSub ? <p className="text-sm text-muted-foreground">{renderInlineEmphasis(resolvedSub)}</p> : null}
      </header>
    )
  },
  SectionHeading: ({ title, subtitle, translation, badge }) => {
    const resolvedSub = subtitle ?? translation
    return (
      <div className="flex flex-col gap-1 pt-2">
        {badge ? <span className="text-sm font-semibold text-primary">{renderInlineEmphasis(badge)}</span> : null}
        <h2 className="text-lg font-semibold text-foreground">{renderInlineEmphasis(title)}</h2>
        {resolvedSub ? <p className="text-sm text-muted-foreground">{renderInlineEmphasis(resolvedSub)}</p> : null}
      </div>
    )
  },
  ExampleFrame: ({ label, variant, children }) => (
    <div data-example-variant={variant && variant !== 'default' ? variant : undefined} className="rounded-xl border border-border bg-muted/40 p-4">
      {label ? <div className="mb-2 text-sm font-semibold text-muted-foreground">{renderInlineEmphasis(label)}</div> : null}
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  ),
  DialogueItem: ({ speaker, children, translation }) => (
    <div className="flex flex-col gap-1 border-l-2 border-border pl-3">
      <span className="text-sm font-semibold text-muted-foreground">{renderInlineEmphasis(speaker)}</span>
      <div className="text-base text-foreground">{children}</div>
      {translation ? <p className="text-sm text-muted-foreground">{renderInlineEmphasis(translation)}</p> : null}
    </div>
  ),
  VocabChip: ({ term, subtext, media, saved, onSelect }) => (
    <button
      type="button"
      onClick={onSelect}
      data-saved={saved ? '' : undefined}
      className="flex h-full w-full items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-left transition-colors hover:bg-muted"
    >
      {media ? <span className="shrink-0">{media}</span> : null}
      <span className="flex min-w-0 flex-col items-start">
        <span className="text-sm font-medium text-foreground">{renderInlineEmphasis(term)}</span>
        {subtext ? <span className="text-sm text-muted-foreground">{renderInlineEmphasis(subtext)}</span> : null}
      </span>
    </button>
  ),
  AnswerLine: ({ index, before, after, input, status }) => (
    <div data-grade-status={status} className="flex flex-wrap items-center gap-2 text-base text-foreground">
      {index !== undefined ? <span className="font-semibold text-muted-foreground">{index}.</span> : null}
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </div>
  ),
  ItemNumber: ({ value }) =>
    typeof value === 'number' ? (
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">{value}</span>
    ) : (
      <span className="inline-flex h-6 items-center text-base font-semibold text-foreground">{renderInlineEmphasis(value)}</span>
    ),
  NoteCallout: ({ tone, title, children }) => (
    <aside data-tone={tone} className="rounded-xl border border-border bg-muted/50 p-4 text-sm text-foreground">
      {title ? <div className="mb-1 font-semibold">{renderInlineEmphasis(title)}</div> : null}
      <div>{children}</div>
    </aside>
  ),
  IllustrationFrame: ({ src, alt, caption }) => (
    <figure className="flex flex-col gap-2">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} className="max-h-96 w-auto self-center rounded-xl object-contain" />
      ) : (
        <div role="img" aria-label={stripInlineEmphasis(alt)} className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
          {renderInlineEmphasis(alt)}
        </div>
      )}
      {caption ? <figcaption className="text-center text-sm text-muted-foreground">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

export const fallbackReadingKit: EbookTemplateKit = defineEbookKit({
  coreKit: fallbackReadingCoreKit,
  strategies: readingStrategies,
})
