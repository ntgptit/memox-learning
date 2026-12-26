import type { ReactNode } from 'react'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { renderInlineEmphasis } from '../primitives/index.ts'
import { assertNever, translationKey, type EbookContentBlock } from '../schema/index.ts'
import { PrintedRun } from '../explanation/printed-run.tsx'
import { useAsideContinuation } from '../strategies/aside-context.tsx'
import { useStudyGuide } from '../study-guide/index.ts'
import { ArtifactCardView } from './artifact-card-view.tsx'
import { AudioTrigger } from './audio-trigger.tsx'
import { ChartBlockView } from './chart-block.tsx'
import { usePageMaterials } from './page-materials-context.tsx'
import { SpeakingDrillView } from './speaking-drill-view.tsx'
import { bilingualText, explanationAttrs, resolveTranslation } from './translation-text.ts'
import { BilingualLine, joinBilingualCaption, type ContentView, type ContentViews, BlockTitleTranslation } from './content/shared.tsx'
import { renderSectionHeading, renderPageNote, renderDivider } from './content/heading-and-note.tsx'
import { renderVocabList } from './content/vocab.tsx'
import { renderDialogue } from './content/dialogue.tsx'
import { renderReadingPassage } from './content/reading-passage.tsx'
import { renderExampleBox } from './content/example-box.tsx'
import { renderCueTable, renderHangeulStrokeTable } from './content/tables.tsx'
import { renderIllustration, renderIllustrationGallery, renderLabeledDiagram } from './content/media.tsx'
import { renderCustomBlock } from './content/custom.tsx'

export { bilingualText, resolveTranslation }
export { BilingualLine, joinBilingualCaption }

function GrammarTable({ id }: { id: string }): ReactNode {
  const table = usePageMaterials().get(id)
  if (table === undefined) return null
  return (
    <div data-block={table.blockId} data-block-kind={table.kind} data-appearance={table.appearance} data-material="" className="sm:ml-5">
      <ContentBlockView block={table} />
    </div>
  )
}

const renderGrammarBox: ContentView<'grammar-box'> = (ctx, block) => {
  const { host, tr } = ctx
  const explainSource = block.payload.explanation
  const explainTranslated = resolveTranslation(host, translationKey.explain(block.blockId), explainSource)
  const rawTitle = block.payload.title.replace(/^[•·●]\s*/, '').trim()
  return (
    <section data-grammar-box={block.blockId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span aria-hidden="true" className="eb-grammar-dot size-2.5 shrink-0 rounded-full" />
        <h3 {...explanationAttrs(host, translationKey.block(block.blockId))} className="eb-accent-ink text-lg font-extrabold tracking-tight">
          {renderInlineEmphasis(rawTitle || block.payload.title)}
        </h3>
        {block.payload.pattern ? (
          <span className="eb-grammar-pattern inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-semibold">
            {renderInlineEmphasis(block.payload.pattern)}
          </span>
        ) : null}
      </div>
      <BlockTitleTranslation blockId={block.blockId} title={block.payload.title} className="-mt-2 sm:pl-5" />
      {explainSource ? (
        <p {...explanationAttrs(host, translationKey.explain(block.blockId))} className="max-w-prose text-pretty text-sm leading-relaxed text-[var(--eb-ink)] sm:pl-5">
          {renderInlineEmphasis(explainSource)}
        </p>
      ) : null}
      {explainTranslated ? (
        <p lang={host.translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm leading-relaxed sm:pl-5">
          {renderInlineEmphasis(explainTranslated)}
        </p>
      ) : null}
      {block.payload.tableBlockId ? <GrammarTable id={block.payload.tableBlockId} /> : null}
      {block.payload.examples.length > 0 && !block.payload.examplesOnNextPage ? (
        <div className="eb-soft-panel flex flex-col gap-2 rounded-xl px-4 py-3.5 sm:ml-5 sm:px-5 sm:py-4">
          {block.payload.examples.map((ex) => {
            const translated = tr(translationKey.line(ex.lineId), ex.text)
            return (
              <div
                key={ex.lineId}
                className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-baseline sm:gap-x-6"
              >
                <span className="text-base font-medium leading-relaxed text-[var(--eb-ink)]">
                  {ex.speaker ? <strong className="mr-2 font-semibold">{renderInlineEmphasis(ex.speaker)}:</strong> : null}
                  <PrintedRun explanationLang={host.explanationLanguages?.get(translationKey.line(ex.lineId))}>{renderInlineEmphasis(ex.text)}</PrintedRun>
                </span>
                <div className="flex items-center gap-2">
                  {translated ? (
                    <span lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                      {renderInlineEmphasis(translated)}
                    </span>
                  ) : null}
                  {ex.audioCue ? <AudioTrigger cue={ex.audioCue} /> : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}

const renderSpeakingDrill: ContentView<'speaking-drill'> = (ctx, block) => {
  const { capabilities, mode } = ctx
  if (capabilities.SpeakingDrill !== undefined) {
    return <capabilities.SpeakingDrill block={block} mode={mode} />
  }
  return <SpeakingDrillView block={block} />
}

const renderArtifactCard: ContentView<'artifact-card'> = (_ctx, block) => {
  return <ArtifactCardView block={block} />
}

const renderChart: ContentView<'chart'> = (_ctx, block) => {
  return <ChartBlockView block={block} />
}

const CONTENT_VIEWS = {
  'section-heading': renderSectionHeading,
  'page-note': renderPageNote,
  divider: renderDivider,
  'vocab-grid': renderVocabList,
  'vocab-strip': renderVocabList,
  'glossary-box': renderVocabList,
  dialogue: renderDialogue,
  'reading-passage': renderReadingPassage,
  'grammar-box': renderGrammarBox,
  'example-box': renderExampleBox,
  'cue-table': renderCueTable,
  'hangeul-stroke-table': renderHangeulStrokeTable,
  illustration: renderIllustration,
  'illustration-gallery': renderIllustrationGallery,
  'labeled-diagram': renderLabeledDiagram,
  'speaking-drill': renderSpeakingDrill,
  'artifact-card': renderArtifactCard,
  chart: renderChart,
  custom: renderCustomBlock,
} satisfies ContentViews

function viewOf<K extends EbookContentBlock['kind']>(kind: K): ContentView<K> | undefined {
  return (CONTENT_VIEWS as Partial<ContentViews>)[kind]
}

export function ContentBlockView({ block }: { block: EbookContentBlock }): ReactNode {
  const { coreKit, capabilities, strategies } = useKit()
  const host = useHost()
  const { mode, templateKey, customBlockRenderers } = useEbookRenderContext()
  const aside = useAsideContinuation()
  const studyGuide = useStudyGuide()
  const showTr = host.showTranslation
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)
  const view = viewOf(block.kind)
  if (view === undefined) return assertNever(block as never, 'content block kind')
  return view({ coreKit, capabilities, strategies, host, mode, templateKey, customBlockRenderers, aside, studyGuide, showTr, tr }, block)
}
