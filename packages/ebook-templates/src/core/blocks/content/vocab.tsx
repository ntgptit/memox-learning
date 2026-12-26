import type { ReactNode } from 'react'
import { stripInlineEmphasis } from '../../primitives/index.ts'
import { translationKey, type EbookContentBlock } from '../../schema/index.ts'
import { AudioTrigger } from '../audio-trigger.tsx'
import { EbookFlagSvg } from '../flags.tsx'
import { type ContentViewContext, SmallBlockTitle } from './shared.tsx'

function vocabGridClass(kind: 'vocab-grid' | 'vocab-strip' | 'glossary-box', columns?: number): string {
  if (kind === 'vocab-strip') return 'flex flex-wrap gap-2'
  if (kind === 'glossary-box') return 'grid auto-rows-fr grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
  if (columns === 1) return 'grid auto-rows-fr grid-cols-1 gap-3'
  if (columns === 3) return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
  if (columns === 4) return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
  return 'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2'
}

type VocabListBlock = Extract<EbookContentBlock, { kind: 'vocab-grid' | 'vocab-strip' | 'glossary-box' }>

export const renderVocabList = (ctx: ContentViewContext, block: VocabListBlock): ReactNode => {
  const { coreKit, host, mode } = ctx
  const columns = block.kind === 'vocab-grid' ? block.payload.columns : undefined
  const gridClass = vocabGridClass(block.kind, columns)
  const wrapperClass =
    block.kind === 'glossary-box' && mode === 'crafted'
      ? 'eb-glossary-surface flex flex-col gap-3 rounded-2xl p-4'
      : 'flex flex-col gap-3'
  return (
    <div data-vocab-kind={block.kind} className={wrapperClass}>
      <SmallBlockTitle blockId={block.blockId} title={block.payload.title} className="text-sm font-semibold" />
      <div data-vocab-cells="" className={gridClass}>
        {block.payload.entries.map((entry) => {
          const meaning = host.translations[translationKey.vocab(entry.vocabId)]
          const pronunciation = entry.pronunciation ? `[${entry.pronunciation}]` : undefined
          const subtext = [pronunciation, entry.romanization, meaning].filter(Boolean).join(' · ') || undefined
          const imgSrc = entry.assetId ? host.resolveMediaUrl(entry.assetId) : null
          const media = entry.flagCode ? (
            <EbookFlagSvg code={entry.flagCode} />
          ) : imgSrc ? (
            <img src={imgSrc} alt={stripInlineEmphasis(entry.term)} className="size-12 shrink-0 rounded-md object-cover" />
          ) : undefined
          return (
            <div key={entry.vocabId} className="flex h-full items-stretch justify-between gap-2">
              <div className="flex min-w-0 flex-1">
                <coreKit.VocabChip
                  term={entry.term}
                  subtext={subtext}
                  media={media}
                  saved={host.savedVocabKeys.has(entry.vocabId)}
                  onSelect={() =>
                    host.onOpenVocab({
                      vocabId: entry.vocabId,
                      term: entry.term,
                      romanization: entry.romanization,
                      meaning,
                      audioCue: entry.audioCue,
                    })
                  }
                />
              </div>
              {entry.audioCue ? (
                <span className="self-center">
                  <AudioTrigger cue={entry.audioCue} compactIconOnly />
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
