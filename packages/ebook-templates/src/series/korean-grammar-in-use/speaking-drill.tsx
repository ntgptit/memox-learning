import { createContext, useContext, useState, type ReactNode } from 'react'

import { AudioTrigger } from '../../core/blocks/audio-trigger.tsx'
import { resolveTranslation } from '../../core/blocks/translation-text.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookRenderMode } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { translationKey, type EbookBlock } from '../../core/schema/index.ts'

type SpeakingDrillBlock = Extract<EbookBlock, { kind: 'speaking-drill' }>
type GlossaryBoxBlock = Extract<EbookBlock, { kind: 'glossary-box' }>

export const KgiuDrillTipContext = createContext<ReadonlyMap<string, GlossaryBoxBlock>>(new Map())

function normalizeLinesForMatch(lines: ReadonlyArray<{ speaker?: string; text: string }>): string {
  return lines
    .map((line) => `${(line.speaker ?? '').trim()}:${stripInlineEmphasis(line.text).replace(/\s+/g, '')}`)
    .join('|')
}

export function KgiuTipBubble({ block }: { block: GlossaryBoxBlock }): ReactNode {
  const host = useHost()
  const entries = block.payload.entries
  const twoCols = entries.length >= 4
  const tipTitle = block.payload.title ?? 'Tip'
  return (
    <aside
      data-kgiu-tip-bubble={block.blockId}
      className="kgiu-tip-bubble relative mt-3 w-fit max-w-full rounded-xl border px-3.5 pt-4 pb-2"
    >
      <h4
        lang="en"
        className="kgiu-tip-badge absolute -top-3 left-3 inline-flex items-center rounded-full px-2.5 py-0.5 font-sans text-xs font-extrabold leading-none"
      >
        {renderInlineEmphasis(tipTitle)}
      </h4>
      <div className={twoCols ? 'grid grid-cols-1 gap-x-5 gap-y-0.5 sm:grid-cols-2' : 'flex flex-col gap-0.5'}>
        {entries.map((entry) => {
          const meaning = host.translations[translationKey.vocab(entry.vocabId)]
          const saved = host.savedVocabKeys.has(entry.vocabId)
          return (
            <button
              key={entry.vocabId}
              type="button"
              data-slot="row"
              aria-pressed={saved}
              onClick={() =>
                host.onOpenVocab({
                  vocabId: entry.vocabId,
                  term: entry.term,
                  romanization: entry.romanization,
                  meaning,
                  audioCue: entry.audioCue,
                })
              }
              className="kgiu-tip-entry flex w-full cursor-pointer items-baseline gap-2 rounded px-1.5 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <strong className="shrink-0 font-sans font-bold text-[var(--eb-ink)]">
                {renderInlineEmphasis(entry.term)}
              </strong>
              {meaning ? (
                <span
                  lang={host.translationLang}
                  className="kgiu-tip-meaning min-w-0 flex-1 text-pretty font-sans text-[var(--eb-ink-muted)]"
                >
                  {renderInlineEmphasis(meaning)}
                </span>
              ) : null}
              {saved ? <span className="eb-accent-ink shrink-0 text-xs font-bold">✓</span> : null}
            </button>
          )
        })}
      </div>
    </aside>
  )
}

export function KgiuSpeakingDrill({
  block,
}: {
  block: SpeakingDrillBlock
  mode: EbookRenderMode
}): ReactNode {
  const host = useHost()
  const tipMap = useContext(KgiuDrillTipContext)
  const pairedTip = tipMap.get(block.blockId)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  const promptSource = block.payload.prompt
  const promptTr = resolveTranslation(host, translationKey.prompt(block.blockId), promptSource)
  const modelImgSrc = block.payload.modelAssetId ? host.resolveMediaUrl(block.payload.modelAssetId) : null
  const modelMeta = block.payload.modelAssetId ? host.resolveMediaMeta?.(block.payload.modelAssetId) : undefined
  const modelAltText = modelMeta?.alt ?? ''
  const modelAspect =
    modelMeta?.width && modelMeta?.height
      ? `${String(modelMeta.width)} / ${String(modelMeta.height)}`
      : '4 / 3'

  const pairs = block.payload.cuePairs ?? []
  const activePair = selectedIdx !== null ? pairs[selectedIdx] : undefined
  const modelNorm = normalizeLinesForMatch(block.payload.modelLines)
  const rawSampleLines =
    activePair?.sampleLines && activePair.sampleLines.length > 0 ? activePair.sampleLines : null
  const activeMatchesModel =
    rawSampleLines !== null && normalizeLinesForMatch(rawSampleLines) === modelNorm
  const activeSampleLines = activeMatchesModel ? null : rawSampleLines
  const activeSampleAnswer =
    activeMatchesModel || activeSampleLines !== null ? undefined : activePair?.sampleAnswer

  const isCompactSideTip = pairedTip !== undefined && !block.payload.modelAssetId && pairedTip.payload.entries.length <= 3

  let colAWeight = 42
  const twoColPairs = pairs.filter((pair) => pair.chips.length > 1)
  if (twoColPairs.length > 0) {
    const avgA =
      twoColPairs.reduce((sum, pair) => sum + stripInlineEmphasis(pair.chips[0] ?? '').length, 0) / twoColPairs.length
    const avgB =
      twoColPairs.reduce((sum, pair) => sum + stripInlineEmphasis(pair.chips.slice(1).join(' ')).length, 0) /
      twoColPairs.length
    const rawShare = avgA + avgB > 0 ? avgA / (avgA + avgB) : 0.4
    const weighted = Math.round((0.25 + 0.5 * rawShare) * 100)
    colAWeight = Math.max(32, Math.min(54, weighted))
  }
  const colSplitStyle = { '--kgiu-drill-col-a': `${String(colAWeight)}%` } as React.CSSProperties

  return (
    <div data-kgiu-speaking-drill={block.blockId} className="flex flex-col gap-5">
      {promptSource || promptTr || block.payload.audioCue ? (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {promptSource ? <p className="text-pretty font-semibold">{renderInlineEmphasis(promptSource)}</p> : null}
            {promptTr ? (
              <p lang={host.translationLang} className="kgiu-translation-line text-pretty">
                {renderInlineEmphasis(promptTr)}
              </p>
            ) : null}
          </div>
          {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} ownerBlockId={block.blockId} /> : null}
        </div>
      ) : null}

      <div className="kgiu-drill-model flex flex-col gap-3 sm:flex-row sm:items-start">
        {block.payload.modelLabel ? (
          <span data-kgiu-drill-num="" className="kgiu-drill-num shrink-0 font-sans text-xl font-extrabold tabular-nums">
            {renderInlineEmphasis(block.payload.modelLabel)}
          </span>
        ) : null}

        {block.payload.modelAssetId ? (
          modelImgSrc ? (
            <img
              src={modelImgSrc}
              alt={stripInlineEmphasis(modelAltText)}
              decoding="async"
              data-media-slot={block.payload.modelAssetId}
              className="w-full shrink-0 rounded-lg object-contain sm:w-[30%]"
            />
          ) : (
            <div
              role="img"
              aria-label={stripInlineEmphasis(modelAltText) || block.payload.modelAssetId}
              lang={host.showTranslation && modelAltText ? host.translationLang : undefined}
              data-media-slot={block.payload.modelAssetId}
              style={{ aspectRatio: modelAspect }}
              className="kgiu-img-placeholder flex w-full shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-center text-xs sm:w-[30%]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-8 shrink-0 opacity-50"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L7 17" />
              </svg>
              {modelAltText ? <span data-slot="placeholder-label">{renderInlineEmphasis(modelAltText)}</span> : null}
            </div>
          )
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex min-w-0 flex-col gap-1.5">
            {activeSampleLines !== null ? (
              activeSampleLines.map((line, idx) => (
                <div key={`sample-${String(idx)}`} data-drill-active-sample="true" className="grid grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2.5 leading-relaxed">
                  {line.speaker ? (
                    <span className="kgiu-speaker">{renderInlineEmphasis(line.speaker)}</span>
                  ) : null}
                  <p className="col-start-2 min-w-0 text-pretty">{renderInlineEmphasis(line.text)}</p>
                </div>
              ))
            ) : activeSampleAnswer ? (
              <p data-drill-active-sample="true" className="text-pretty leading-relaxed">
                {renderInlineEmphasis(activeSampleAnswer)}
              </p>
            ) : (
              block.payload.modelLines.map((line) => {
                const tr = resolveTranslation(host, translationKey.line(line.lineId), line.text)
                return (
                  <div key={line.lineId} className="flex flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-2 leading-relaxed">
                      <div className="grid min-w-0 flex-1 grid-cols-[minmax(1.5rem,auto)_minmax(0,1fr)] items-baseline gap-x-2.5">
                        {line.speaker ? (
                          <span className="kgiu-speaker">{renderInlineEmphasis(line.speaker)}</span>
                        ) : null}
                        <p className="col-start-2 min-w-0 text-pretty">{renderInlineEmphasis(line.text)}</p>
                      </div>
                      {line.audioCue ? <AudioTrigger cue={line.audioCue} /> : null}
                    </div>
                    {tr ? (
                      <p lang={host.translationLang} className="kgiu-translation-line text-pretty pl-7">
                        {renderInlineEmphasis(tr)}
                      </p>
                    ) : null}
                  </div>
                )
              })
            )}
          </div>
          {pairedTip && !isCompactSideTip ? <KgiuTipBubble block={pairedTip} /> : null}
        </div>

        {pairedTip && isCompactSideTip ? (
          <div className="shrink-0">
            <KgiuTipBubble block={pairedTip} />
          </div>
        ) : null}
      </div>

      {pairs.length > 0 ? (
        <div
          role="group"
          aria-label={stripInlineEmphasis(promptSource ?? block.payload.modelLines[0]?.text) || host.t('ebook.drill.label')}
          style={colSplitStyle}
          className="kgiu-drill-table flex flex-col overflow-hidden"
        >
          {pairs.map((pair, idx) => {
            const isActive = selectedIdx === idx
            const hasSwap = Boolean((pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer)
            const singleSlot = pair.chips.length === 1
            const toggleRow = () => {
              if (!hasSwap) return
              setSelectedIdx((prev) => (prev === idx ? null : idx))
            }
            const content = singleSlot ? (
              <span className="kgiu-drill-cell-b block w-full px-3.5 py-1.5 text-left font-medium leading-snug">
                {renderInlineEmphasis(pair.chips[0]!)}
              </span>
            ) : (
              <span className="kgiu-drill-two-col grid w-full grid-cols-1">
                <span className="kgiu-drill-cell-a block px-3.5 py-1.5 text-left font-medium leading-snug">
                  {renderInlineEmphasis(pair.chips[0]!)}
                </span>
                <span className="kgiu-drill-cell-b block px-3.5 py-1.5 text-left font-medium leading-snug">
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
                className="kgiu-drill-row flex w-full cursor-pointer items-stretch text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
              >
                {content}
              </button>
            ) : (
              <div key={pair.itemId} className="kgiu-drill-row flex w-full items-stretch">
                {content}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
