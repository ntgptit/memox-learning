import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookCoreKit, EbookOptionalCapabilities } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import {
  KgiuHeadingTranslation,
  KgiuIllustrationGallery,
  KgiuImagePlaceholder,
  KgiuLessonBand,
  shouldShowKgiuHeadingTranslation,
} from './blocks-shared.tsx'
import { renderBreakableSlashes } from './breakable-slashes.tsx'
import { wordBankColumns } from './cue-table-helpers.tsx'
import { KgiuCueTable } from './cue-table.tsx'
import { KgiuExerciseMatch } from './match-exercise.tsx'
import { KgiuDialogueBlock, KgiuExampleBox, KgiuLabeledDiagram } from './media-blocks.tsx'
import { KgiuMissingPicture } from './missing-picture.tsx'
import { KgiuNoteMarker } from './note-marker.tsx'
import { KgiuFrameGroup } from './page-layout-helpers.tsx'
import { createKgiuPageLayout, kgiuPageLayout } from './page-layout.tsx'
import { KgiuSpeakingDrill } from './speaking-drill.tsx'

export {
  createKgiuPageLayout,
  KgiuFrameGroup,
  KgiuHeadingTranslation,
  KgiuImagePlaceholder,
  KgiuLessonBand,
  kgiuPageLayout,
  shouldShowKgiuHeadingTranslation,
}

export const kgiuSeriesCoreKit: EbookCoreKit = {
  PageFrame: ({ pageLabel, pageKind, runningText, children }) => (
    <section
      data-object=""
      data-page-kind={pageKind}
      className="kgiu-page relative mx-auto flex w-full max-w-215 break-keep flex-col gap-6 rounded-none border-0 border-b border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-6 sm:rounded-lg sm:border sm:px-8 sm:py-8 sm:shadow-xs"
    >
      <div className="flex flex-col gap-6">{children}</div>
      {pageLabel.length > 0 ? (
        <footer className="mt-2 flex items-center justify-between pt-3 text-xs text-[var(--eb-ink-muted)]">
          <span>{runningText ?? ''}</span>
          <span className="font-semibold tabular-nums">{pageLabel}</span>
        </footer>
      ) : null}
    </section>
  ),
  ChapterHeader: ({ title, titleLang, badgeLang, subtitle, translation, badge, audioCue }) => {
    const host = useHost()
    return (
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-3">
            {badge ? <span {...explanationLangAttrs(badgeLang)} className="kgiu-chapter-badge rounded-full px-3 py-1 text-sm font-extrabold">{renderInlineEmphasis(badge)}</span> : null}
            <h1 {...explanationLangAttrs(titleLang)} className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">{renderInlineEmphasis(title)}</h1>
          </div>
          {audioCue}
        </div>
        {subtitle ? <p className="text-base opacity-90">{renderInlineEmphasis(subtitle)}</p> : null}
        {translation ? (
          <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </header>
    )
  },
  SectionHeading: ({ title, titleLang, badgeLang, subtitle, translation, badge, level = 2, appearance, audioCue }) => {
    if (appearance === 'question') {
      return (
        <div data-kgiu-heading="question" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 {...explanationLangAttrs(titleLang)} className="kgiu-question-heading text-pretty font-bold tracking-tight">{renderInlineEmphasis(title)}</h3>
            {audioCue}
          </div>
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
      )
    }
    const Tag = level === 1 ? 'h1' : level === 3 ? 'h3' : 'h2'
    return (
      <div data-kgiu-heading={appearance ?? `level-${String(level)}`} className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            {badge ? <span {...explanationLangAttrs(badgeLang)} className="kgiu-heading-badge inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-bold">{renderInlineEmphasis(badge)}</span> : null}
            <Tag {...explanationLangAttrs(titleLang)} className="text-balance text-xl font-bold tracking-tight">{renderInlineEmphasis(title)}</Tag>
          </div>
          {subtitle ? <p className="text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(subtitle)}</p> : null}
          <KgiuHeadingTranslation translation={translation} level={level} appearance={appearance} />
        </div>
        {audioCue}
      </div>
    )
  },
  ExampleFrame: ({ label, variant, appearance, children }) => {
    const cleanLabel = label?.replace(/\s*·\s*Example\s*$/i, '')
    if (appearance === 'prose' || appearance === 'word-forms') {
      return <div data-kgiu-example={appearance} className="flex flex-col gap-2">{children}</div>
    }
    if (appearance === 'warmup') {
      return <div data-kgiu-example="warmup" className="kgiu-warmup-box flex flex-col gap-4">{children}</div>
    }
    if (appearance === 'formula') {
      return (
        <div data-kgiu-example="formula" className="kgiu-formula-box flex flex-col gap-2 rounded-lg border px-4 py-3 font-medium">
          {cleanLabel ? <span className="text-xs font-bold uppercase tracking-wide text-[var(--eb-ink-muted)]">{renderInlineEmphasis(cleanLabel)}</span> : null}
          {children}
        </div>
      )
    }
    if (variant === 'bogi') {
      return (
        <div data-kgiu-example="bogi" className="kgiu-bogi-box flex flex-col gap-2 rounded-lg border px-4 py-3">
          {cleanLabel ? (
            <span className="kgiu-bogi-pill inline-flex self-start rounded px-3 py-1 text-xs font-bold leading-none">
              {renderInlineEmphasis(cleanLabel)}
            </span>
          ) : null}
          <div className="flex flex-col gap-2">{children}</div>
        </div>
      )
    }
    return (
      <div data-kgiu-example={appearance ?? variant ?? 'default'} className="flex flex-col gap-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)]/80 px-4 py-3">
        {cleanLabel ? <span className="text-xs font-bold text-[var(--eb-ink-muted)]">{renderInlineEmphasis(cleanLabel)}</span> : null}
        {children}
      </div>
    )
  },
  DialogueItem: ({ speaker, children, translation, translationLang, appearance }) => (
    <div data-kgiu-dialogue-item={appearance} className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1">
      <span className="kgiu-speaker">{renderInlineEmphasis(speaker)}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-pretty leading-relaxed">{children}</div>
        {translation ? (
          <p lang={translationLang} className="kgiu-translation-line text-pretty">
            {renderInlineEmphasis(translation)}
          </p>
        ) : null}
      </div>
    </div>
  ),
  VocabChip: ({ term, termLang, subtext, media, saved, onSelect }) => {
    const host = useHost()
    return (
      <button
        type="button"
        data-slot="row"
        onClick={onSelect}
        aria-pressed={saved}
        className="kgiu-vocab-row flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          {media}
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
            <strong {...explanationLangAttrs(termLang)} className="shrink-0 font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(term)}</strong>
            {subtext ? (
              <span lang={host.translationLang} className="min-w-0 flex-[1_1_min-content] text-pretty font-sans text-[var(--eb-ink-muted)] [overflow-wrap:break-word]">
                {renderBreakableSlashes(subtext)}
              </span>
            ) : null}
          </span>
        </span>
        {saved ? <span className="eb-accent-ink shrink-0 text-xs font-bold">✓</span> : null}
      </button>
    )
  },
  AnswerLine: ({ before, after, input }) => (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-1 gap-y-1 leading-relaxed">
      {before ? <span>{renderInlineEmphasis(before)}</span> : null}
      {input}
      {after ? <span>{renderInlineEmphasis(after)}</span> : null}
    </span>
  ),
  ItemNumber: ({ value, sourceLabel }) => {
    const display = sourceLabel !== undefined ? sourceLabel : typeof value === 'number' ? `(${String(value)})` : String(value)
    return <span className="kgiu-item-num inline-flex shrink-0 items-baseline tabular-nums">{renderInlineEmphasis(display)}</span>
  },
  NoteCallout: ({ tone, title, titleLang, titleTranslation, translationLang, body, appearance, marker, level, children }) => {
    const indent = level === 2 ? 'pl-4' : level === 3 ? 'pl-8' : ''
    const sourceEmpty = !body ? 'true' : undefined
    const titleTr = titleTranslation ? <p lang={translationLang} className="kgiu-translation-line text-pretty">{renderInlineEmphasis(titleTranslation)}</p> : null
    if (appearance === 'prose') {
      return (
        <div
          data-kgiu-note="prose"
          data-note-marker={marker ? 'true' : undefined}
          data-note-level={level}
          data-note-source-empty={sourceEmpty}
          className={`flex items-baseline gap-3 leading-relaxed text-[var(--eb-ink)] ${indent}`}
        >
          {marker ? <KgiuNoteMarker marker={marker} /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {title ? <p {...explanationLangAttrs(titleLang)} data-note-title="" className="font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(title)}</p> : null}
            {titleTr}
            <div data-note-body-stack="" className="min-w-0">{children}</div>
          </div>
        </div>
      )
    }
    if (appearance === 'reference') {
      return (
        <div data-kgiu-note="reference" data-note-source-empty={sourceEmpty} className="kgiu-note-reference flex items-start gap-2 py-1 font-medium">
          <span data-kgiu-ref-icon="" aria-hidden="true" className="shrink-0">☞</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {title ? <p {...explanationLangAttrs(titleLang)} data-note-title="" className="font-bold">{renderInlineEmphasis(title)}</p> : null}
            {titleTr}
            <div data-note-body-stack="" className="min-w-0">{children}</div>
          </div>
        </div>
      )
    }
    if (appearance === 'erratum') {
      return (
        <div data-kgiu-note="erratum" data-note-source-empty={sourceEmpty} className="kgiu-note-erratum flex flex-col gap-1 rounded-lg border px-4 py-2 text-xs leading-relaxed">
          {title ? <p {...explanationLangAttrs(titleLang)} data-note-title="" className="font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(title)}</p> : null}
          {titleTr}
          <div data-note-body-stack="" className="min-w-0">{children}</div>
        </div>
      )
    }
    return (
      <aside data-kgiu-note={appearance ?? tone} data-note-source-empty={sourceEmpty} className="kgiu-frame-note flex flex-col gap-2 rounded-lg border p-4">
        {title ? <h4 {...explanationLangAttrs(titleLang)} className="font-bold text-[var(--eb-ink)]">{renderInlineEmphasis(title)}</h4> : null}
        <div data-note-body-stack="" className="text-pretty leading-relaxed">{children}</div>
      </aside>
    )
  },
  IllustrationFrame: ({ src, alt, caption, assetId }) => (
    <figure className="kgiu-illustration-fig flex flex-col items-center gap-2">
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} decoding="async" data-media-slot={assetId} className="kgiu-illustration-img max-h-96 w-auto max-w-full rounded-lg object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} assetId={assetId} />
      )}
      {caption ? <figcaption className="text-center text-pretty text-sm text-[var(--eb-ink-muted)]">{renderInlineEmphasis(caption)}</figcaption> : null}
    </figure>
  ),
}

export const kgiuSeriesOptionalCapabilities: EbookOptionalCapabilities = {
  CueTable: (props) => <KgiuCueTable {...props} />,
  DialogueBlock: (props) => <KgiuDialogueBlock {...props} />,
  ExampleBox: (props) => <KgiuExampleBox {...props} />,
  LabeledDiagram: (props) => <KgiuLabeledDiagram {...props} />,
  SpeakingDrill: (props) => <KgiuSpeakingDrill {...props} />,
  ExerciseMatch: (props) => <KgiuExerciseMatch {...props} />,
  IllustrationGallery: (props) => <KgiuIllustrationGallery {...props} />,
  MissingPicture: (props) => <KgiuMissingPicture {...props} />,
  WordBank: ({ words }) => (
    <div data-word-bank="" data-word-columns={wordBankColumns(words)} className="kgiu-word-bank flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] px-4 py-2.5">
      <span className="kgiu-word-bank-badge shrink-0 rounded px-2 py-0.5 font-sans text-xs font-bold leading-none">보기</span>
      <div data-words="" className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-1.5 font-medium">
        {words.map((word) => (
          <span key={word} data-word="" className="text-[var(--eb-ink)]">{renderInlineEmphasis(word)}</span>
        ))}
      </div>
    </div>
  ),
  LabeledDiagramOverlay: ({ src, alt, appearance, assetId, children }) => (
    <div
      data-appearance={appearance}
      className={`kgiu-diagram-frame relative mx-auto w-full overflow-hidden rounded-lg border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] ${
        appearance === 'numbers' ? 'max-w-2xl' : 'max-w-md'
      }`}
    >
      {src ? (
        <img src={src} alt={stripInlineEmphasis(alt)} decoding="async" data-media-slot={assetId} className="block h-auto w-full object-contain" />
      ) : (
        <KgiuImagePlaceholder alt={alt} aspect="4 / 3" assetId={assetId} />
      )}
      {children}
    </div>
  ),
}
