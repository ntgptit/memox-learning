import type { ReactNode } from 'react'

import { PrintedRun } from '../explanation/printed-run.tsx'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import { BookRevealDisclosure, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import { translationKey, type EbookBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { BilingualLine, bilingualText } from './content-blocks.tsx'
import { EbookFlagSvg } from './flags.tsx'
import { PageTable } from './kit-drawn-blocks.tsx'
import { NumberedPrompt } from './numbered-prompt.tsx'
import { resolveTranslation } from './translation-text.ts'

type SpeakingDrillBlock = Extract<EbookBlock, { kind: 'speaking-drill' }>

export function SpeakingDrillView({ block }: { block: SpeakingDrillBlock }): ReactNode {
  const { coreKit } = useKit()
  const host = useHost()
  const { mode } = useEbookRenderContext()
  const tr = (key: string, source?: string) => resolveTranslation(host, key, source)

  const prompt = bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
  const modelLabel = block.payload.modelLabel ?? host.t('ebook.example.defaultLabel')
  const modelImgSrc = block.payload.modelAssetId ? host.resolveMediaUrl(block.payload.modelAssetId) : null
  const variant = block.payload.variant ?? 'default'

  return (
    <div data-speaking-variant={variant} className="flex flex-col gap-4">
      {prompt.source || prompt.translated || block.payload.audioCue ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <NumberedPrompt number={block.exerciseNumber}>
            <BilingualLine
              source={prompt.source}
              explanationLang={prompt.explanationLang}
              translated={prompt.translated}
              translationLang={host.translationLang}
              sourceClassName="max-w-prose text-pretty text-sm font-semibold"
            />
          </NumberedPrompt>
          {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
        </div>
      ) : null}

      <coreKit.ExampleFrame label={modelLabel}>
        {modelImgSrc ? (
          <img src={modelImgSrc} alt={stripInlineEmphasis(block.payload.modelAlt ?? modelLabel)} className="max-h-56 w-auto self-start rounded-xl object-contain" />
        ) : null}
        {block.payload.modelTableBlockId ? <PageTable id={block.payload.modelTableBlockId} /> : null}
        {block.payload.modelLines.map((line) => {
          const translated = tr(translationKey.line(line.lineId), line.text)
          return (
            <div key={line.lineId} className="flex flex-col gap-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="text-pretty">
                  {line.speaker ? <strong className="eb-accent-ink mr-2 font-bold">{renderInlineEmphasis(line.speaker)}:</strong> : null}
                  <PrintedRun explanationLang={host.explanationLanguages?.get(translationKey.line(line.lineId))}>{renderInlineEmphasis(line.text)}</PrintedRun>
                </p>
                {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
              </div>
              {translated ? (
                <span lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                  {renderInlineEmphasis(translated)}
                </span>
              ) : null}
            </div>
          )
        })}
      </coreKit.ExampleFrame>

      {block.payload.cueTableBlockId ? <PageTable id={block.payload.cueTableBlockId} /> : null}

      {block.payload.cuePairs && block.payload.cuePairs.length > 0 ? (
        <div
          className={
            variant === 'cue-table'
              ? 'eb-soft-panel grid grid-cols-1 gap-2 rounded-2xl border p-3 sm:grid-cols-2'
              : 'grid grid-cols-1 gap-3 sm:grid-cols-2'
          }
        >
          {block.payload.cuePairs.map((pair, idx) => {
            const cueTranslation = tr(translationKey.item(pair.itemId), pair.chips.join(' '))
            const pairImgSrc = pair.assetId ? host.resolveMediaUrl(pair.assetId) : null
            const cardClass =
              variant === 'memo-card' && mode === 'crafted'
                ? 'eb-memo-card flex flex-col gap-3 rounded-xl border p-4'
                : variant === 'cue-table'
                  ? 'eb-chip-surface flex flex-col gap-3 rounded-lg border p-3'
                  : 'eb-memo-card flex flex-col gap-3 rounded-xl border p-4'
            return (
              <div key={pair.itemId} className={cardClass}>
                <div className="flex flex-wrap items-center gap-2">
                  <coreKit.ItemNumber value={idx + 1} />
                  {pair.flagCode ? <EbookFlagSvg code={pair.flagCode} /> : null}
                  {pairImgSrc ? (
                    <img src={pairImgSrc} alt={stripInlineEmphasis(pair.chips[0]) ?? ''} className="size-10 shrink-0 rounded-md object-cover" />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {pair.chips.map((chip, chipIdx) => (
                      <span
                        key={`c-${chipIdx}`}
                        className="eb-chip-surface rounded-md border px-2.5 py-1 text-sm font-medium"
                      >
                        {renderInlineEmphasis(chip)}
                      </span>
                    ))}
                    {(pair.struckChips ?? []).map((chip, chipIdx) => (
                      <span
                        key={`s-${chipIdx}`}
                        className="eb-chip-struck rounded-md border px-2.5 py-1 text-sm line-through"
                      >
                        {renderInlineEmphasis(chip)}
                      </span>
                    ))}
                  </div>
                </div>
                {cueTranslation ? (
                  <p lang={host.translationLang} className="eb-muted-ink text-pretty text-sm">
                    {renderInlineEmphasis(cueTranslation)}
                  </p>
                ) : null}
                {(pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer ? (
                  <BookRevealDisclosure
                    itemId={pair.itemId}
                    sampleLines={pair.sampleLines}
                    sampleAnswer={pair.sampleAnswer}
                    showLabel={host.t('ebook.drill.showSample')}
                    hideLabel={host.t('ebook.drill.hideSample')}
                  />
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
