import type { ReactNode } from 'react'

import { useHost } from '../kit/context.tsx'
import type { EbookOptionalCapabilities } from '../kit/contract.ts'
import { stripInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookContentBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ContentBlockView } from './content-blocks.tsx'
import { EbookFlagSvg } from './flags.tsx'
import { usePageMaterials } from './page-materials-context.tsx'
import { resolveTranslation, titleTranslation } from './translation-text.ts'

type VocabBlock = Extract<EbookContentBlock, { kind: 'vocab-grid' | 'vocab-strip' | 'glossary-box' }>
type GrammarBlock = Extract<EbookContentBlock, { kind: 'grammar-box' }>
type ReadingBlock = Extract<EbookContentBlock, { kind: 'reading-passage' }>

/** A table of the page that another block draws inside itself. */
export function PageTable({ id, className }: { id: string; className?: string }): ReactNode {
  const table = usePageMaterials().get(id)
  if (table === undefined) return null
  return (
    <div data-block={table.blockId} data-block-kind={table.kind} data-appearance={table.appearance} data-material="" className={className}>
      <ContentBlockView block={table} />
    </div>
  )
}

/** Vocabulary drawn by the kit of the book instead of the word cards. */
export function VocabGridBlock({ block, columns, Draw }: { block: VocabBlock; columns?: number; Draw: NonNullable<EbookOptionalCapabilities['VocabGrid']> }): ReactNode {
  const host = useHost()
  const titleKey = translationKey.block(block.blockId)
  return (
    <Draw
      blockId={block.blockId}
      kind={block.kind}
      appearance={block.appearance}
      columns={columns}
      title={block.payload.title}
      titleLang={host.explanationLanguages?.get(titleKey)}
      titleTranslation={titleTranslation(host, titleKey, block.payload.title)}
      titleMeaning={host.translations[titleKey]}
      translationLang={host.translationLang}
      entries={block.payload.entries.map((entry) => {
        const meaning = host.translations[translationKey.vocab(entry.vocabId)]
        const src = entry.assetId ? host.resolveMediaUrl(entry.assetId) : null
        return {
          vocabId: entry.vocabId,
          term: entry.term,
          romanization: entry.romanization,
          pronunciation: entry.pronunciation,
          meaning,
          media: entry.flagCode ? <EbookFlagSvg code={entry.flagCode} /> : src ? <img src={src} alt={stripInlineEmphasis(entry.term)} className="size-12 shrink-0 object-cover" /> : undefined,
          audioCue: entry.audioCue ? <AudioTrigger cue={entry.audioCue} compactIconOnly /> : undefined,
          colSpan: entry.colSpan,
          startsRow: entry.startsRow,
          saved: host.savedVocabKeys.has(entry.vocabId),
          onSelect: () =>
            host.onOpenVocab({ vocabId: entry.vocabId, term: entry.term, romanization: entry.romanization, meaning, audioCue: entry.audioCue }),
        }
      })}
    />
  )
}

/** A grammar point drawn by the kit of the book. */
export function GrammarBoxBlock({ block, Draw }: { block: GrammarBlock; Draw: NonNullable<EbookOptionalCapabilities['GrammarBox']> }): ReactNode {
  const host = useHost()
  const { title, pattern, explanation, tableBlockId, examples, examplesOnNextPage } = block.payload
  const titleKey = translationKey.block(block.blockId)
  const explainKey = translationKey.explain(block.blockId)
  return (
    <Draw
      blockId={block.blockId}
      appearance={block.appearance}
      title={title.replace(/^[•·●]\s*/, '').trim() || title}
      titleLang={host.explanationLanguages?.get(titleKey)}
      titleTranslation={titleTranslation(host, titleKey, title)}
      pattern={pattern}
      explanation={explanation || undefined}
      explanationLang={host.explanationLanguages?.get(explainKey)}
      explanationTranslation={resolveTranslation(host, explainKey, explanation)}
      translationLang={host.translationLang}
      table={tableBlockId ? <PageTable id={tableBlockId} /> : undefined}
      examples={
        examplesOnNextPage
          ? []
          : examples.map((line) => ({
              lineId: line.lineId,
              speaker: line.speaker,
              text: line.text,
              explanationLang: host.explanationLanguages?.get(translationKey.line(line.lineId)),
              translation: resolveTranslation(host, translationKey.line(line.lineId), line.text),
              audioCue: line.audioCue ? <AudioTrigger cue={line.audioCue} /> : undefined,
              groupStart: line.groupStart,
            }))
      }
    />
  )
}

/** A text to read drawn by the kit of the book, on the paper the book prints it on. */
export function ReadingPassageBlock({ block, Draw }: { block: ReadingBlock; Draw: NonNullable<EbookOptionalCapabilities['ReadingPassage']> }): ReactNode {
  const host = useHost()
  const { title, audioCue, columns, paragraphs } = block.payload
  const titleKey = translationKey.block(block.blockId)
  return (
    <Draw
      blockId={block.blockId}
      appearance={block.appearance}
      title={title}
      titleLang={host.explanationLanguages?.get(titleKey)}
      titleTranslation={titleTranslation(host, titleKey, title)}
      translationLang={host.translationLang}
      audioCue={audioCue ? <AudioTrigger cue={audioCue} /> : undefined}
      columns={columns}
      paragraphs={paragraphs.map((para) => ({
        lineId: para.lineId,
        text: para.text,
        speaker: para.speaker,
        marker: para.marker,
        pictureSrc: para.avatarAssetId ? host.resolveMediaUrl(para.avatarAssetId) : undefined,
        pictureAlt: para.avatarAssetId ? stripInlineEmphasis(para.avatarAlt ?? para.speaker) : undefined,
        explanationLang: host.explanationLanguages?.get(translationKey.line(para.lineId)),
        translation: resolveTranslation(host, translationKey.line(para.lineId), para.text),
        audioCue: para.audioCue ? <AudioTrigger cue={para.audioCue} /> : undefined,
      }))}
    />
  )
}
