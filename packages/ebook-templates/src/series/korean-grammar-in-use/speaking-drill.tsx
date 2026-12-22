import { useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../core/blocks/audio-trigger.tsx'
import { resolveTranslation } from '../../core/blocks/translation-text.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookRenderMode } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { translationKey, type EbookBlock } from '../../core/schema/index.ts'

type SpeakingDrillBlock = Extract<EbookBlock, { kind: 'speaking-drill' }>

export function KgiuSpeakingDrill({
  block,
}: {
  block: SpeakingDrillBlock
  mode: EbookRenderMode
}): ReactNode {
  const host = useHost()
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  const promptSource = block.payload.prompt
  const promptTr = resolveTranslation(host, translationKey.prompt(block.blockId), promptSource)
  const modelImgSrc = block.payload.modelAssetId ? host.resolveMediaUrl(block.payload.modelAssetId) : null
  const pairs = block.payload.cuePairs ?? []
  const activePair = selectedIdx !== null ? pairs[selectedIdx] : undefined
  const activeSampleLines = activePair?.sampleLines && activePair.sampleLines.length > 0 ? activePair.sampleLines : null
  const activeSampleAnswer = activeSampleLines === null ? activePair?.sampleAnswer : undefined

  return (
    <div data-kgiu-speaking-drill={block.blockId} className="flex flex-col gap-3">
      {promptSource || promptTr || block.payload.audioCue ? (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {promptSource ? <p className="text-pretty text-sm font-semibold">{renderInlineEmphasis(promptSource)}</p> : null}
            {promptTr ? (
              <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
                {renderInlineEmphasis(promptTr)}
              </p>
            ) : null}
          </div>
          {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} ownerBlockId={block.blockId} /> : null}
        </div>
      ) : null}

      <div className="kgiu-drill-model flex flex-col gap-3 rounded-2xl border border-[var(--eb-paper-edge)] bg-[var(--eb-paper)] p-4 sm:flex-row sm:items-start sm:gap-4">
        {block.payload.modelAssetId ? (
          modelImgSrc ? (
            <img
              src={modelImgSrc}
              alt={stripInlineEmphasis(block.payload.modelLabel ?? block.payload.modelLines[0]?.text) ?? ''}
              className="max-h-40 w-auto shrink-0 rounded-lg object-contain sm:w-36"
            />
          ) : (
            <div
              role="img"
              aria-label={stripInlineEmphasis(block.payload.modelLabel ?? block.payload.modelLines[0]?.text) ?? ''}
              className="kgiu-img-placeholder flex aspect-[4/3] w-full shrink-0 items-center justify-center rounded-lg border border-dashed p-3 text-center text-xs sm:w-36"
            >
              <span>{renderInlineEmphasis(block.payload.modelLabel ?? block.payload.modelLines[0]?.text ?? '')}</span>
            </div>
          )
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {activeSampleLines !== null ? (
            activeSampleLines.map((line, idx) => (
              <div key={`sample-${String(idx)}`} data-drill-active-sample="true" className="flex items-baseline gap-2 text-base leading-relaxed">
                {line.speaker ? (
                  <strong className="kgiu-speaker eb-accent-ink w-6 shrink-0 font-bold">{renderInlineEmphasis(line.speaker)}</strong>
                ) : null}
                <p className="min-w-0 flex-1 text-pretty">{renderInlineEmphasis(line.text)}</p>
              </div>
            ))
          ) : activeSampleAnswer ? (
            <p data-drill-active-sample="true" className="text-pretty text-base leading-relaxed">
              {renderInlineEmphasis(activeSampleAnswer)}
            </p>
          ) : (
            block.payload.modelLines.map((line) => {
              const tr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
              return (
                <div key={line.lineId} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-base leading-relaxed">
                    <div className="flex min-w-0 flex-1 items-baseline gap-2">
                      {line.speaker ? (
                        <strong className="kgiu-speaker eb-accent-ink w-6 shrink-0 font-bold">{renderInlineEmphasis(line.speaker)}</strong>
                      ) : null}
                      <p className="min-w-0 flex-1 text-pretty">{renderInlineEmphasis(line.text)}</p>
                    </div>
                    {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
                  </div>
                  {tr ? (
                    <p lang={host.translationLang} className="kgiu-translation-line text-pretty pl-8">
                      {renderInlineEmphasis(tr)}
                    </p>
                  ) : null}
                </div>
              )
            })
          )}
        </div>
      </div>

      {pairs.length > 0 ? (
        <div role="group" aria-label={stripInlineEmphasis(promptSource ?? block.payload.modelLines[0]?.text) ?? 'drill'} className="kgiu-drill-table flex flex-col overflow-hidden rounded-2xl border border-[var(--eb-paper-edge)]">
          {pairs.map((pair, idx) => {
            const isActive = selectedIdx === idx
            const hasSwap = Boolean((pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer)
            const singleSlot = pair.chips.length === 1
            const toggleRow = () => {
              if (!hasSwap) return
              setSelectedIdx((prev) => (prev === idx ? null : idx))
            }
            const content = singleSlot ? (
              <span className="kgiu-drill-cell-b block w-full px-4 py-3 text-left text-sm font-medium leading-snug">
                {renderInlineEmphasis(pair.chips[0]!)}
              </span>
            ) : (
              <span className="grid w-full grid-cols-1 sm:grid-cols-2">
                <span className="kgiu-drill-cell-a block px-4 py-3 text-left text-sm font-medium leading-snug">
                  {renderInlineEmphasis(pair.chips[0]!)}
                </span>
                <span className="kgiu-drill-cell-b block px-4 py-3 text-left text-sm font-medium leading-snug">
                  {pair.chips.slice(1).map((chip, cIdx) => (
                    <span key={cIdx} className={cIdx > 0 ? 'ml-2' : undefined}>
                      {renderInlineEmphasis(chip)}
                    </span>
                  ))}
                </span>
              </span>
            )
            return hasSwap ? (
              <button
                key={pair.itemId}
                type="button"
                data-slot="row"
                aria-pressed={isActive}
                onClick={toggleRow}
                className="kgiu-drill-row flex min-h-11 w-full cursor-pointer items-stretch border-b text-left transition-colors last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
              >
                {content}
              </button>
            ) : (
              <div
                key={pair.itemId}
                className="kgiu-drill-row flex min-h-11 w-full items-stretch border-b last:border-b-0"
              >
                {content}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
