import type { CSSProperties, ReactNode } from 'react'

import { AudioTrigger } from '../../../../core/blocks/audio-trigger.tsx'
import { PageTable } from '../../../../core/blocks/kit-drawn-blocks.tsx'
import { NumberedPrompt } from '../../../../core/blocks/numbered-prompt.tsx'
import { resolveTranslation } from '../../../../core/blocks/translation-text.ts'
import { useHost } from '../../../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { BookRevealDisclosure } from '../../../../core/primitives/book-reveal-disclosure.tsx'
import { translationKey, type EbookBlock } from '../../../../core/schema/index.ts'
import { DialogueLine } from './lines.tsx'
import { SketchModel, SketchPairs } from './sketches.tsx'
import { AskedModel, AskedPairs, isAsked } from './talks.tsx'

type Drill = Extract<EbookBlock, { kind: 'speaking-drill' }>
type Pair = NonNullable<Drill['payload']['cuePairs']>[number]

function CuePair({ pair, number }: { pair: Pair; number: number }): ReactNode {
  const host = useHost()
  const src = pair.assetId ? host.resolveMediaUrl(pair.assetId) : null
  const meaning = resolveTranslation(host, translationKey.item(pair.itemId), pair.chips.join(' '))
  return (
    <li className="b4-cue">
      <span className="b4-item-number">({number})</span>
      {src ? <img src={src} alt={stripInlineEmphasis(pair.chips[0]) ?? ''} loading="lazy" className="b4-cue-picture" /> : null}
      <div className="b4-cue-text">
        {pair.chips.map((chip) => (
          <p key={chip}>{renderInlineEmphasis(chip)}</p>
        ))}
        {(pair.struckChips ?? []).map((chip) => (
          <p key={chip}>
            <s>{renderInlineEmphasis(chip)}</s>
          </p>
        ))}
        {meaning ? <p lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(meaning)}</p> : null}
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
    </li>
  )
}

/** Below a table of cues only the printed answers are left: one small button for each number. */
function PrintedAnswers({ pairs }: { pairs: readonly Pair[] }): ReactNode {
  const host = useHost()
  const answered = pairs.map((pair, idx) => ({ pair, number: idx + 1 })).filter(({ pair }) => (pair.sampleLines && pair.sampleLines.length > 0) || pair.sampleAnswer)
  if (answered.length === 0) return null
  return (
    <ol className="b4-answers">
      {answered.map(({ pair, number }) => (
        <li key={pair.itemId}>
          <span className="b4-item-number">({number})</span>
          <BookRevealDisclosure
            itemId={pair.itemId}
            sampleLines={pair.sampleLines}
            sampleAnswer={pair.sampleAnswer}
            showLabel={host.t('ebook.drill.showSample')}
            hideLabel={host.t('ebook.drill.hideSample')}
          />
        </li>
      ))}
    </ol>
  )
}

/** The white frame with the picture, the cue table of the model and its dialogue; the cues of the learner stand below it. */
export const SpeakingDrill: NonNullable<EbookOptionalCapabilities['SpeakingDrill']> = ({ block }) => {
  const host = useHost()
  const { prompt, audioCue, modelLabel, modelAssetId, modelAlt, modelTableBlockId, modelLines, cueTableBlockId, cuePairs } = block.payload
  const src = modelAssetId ? host.resolveMediaUrl(modelAssetId) : null
  const promptMeaning = resolveTranslation(host, translationKey.prompt(block.blockId), prompt)
  if (block.appearance === 'answers') return <PrintedAnswers pairs={cuePairs ?? []} />
  const beside = /^beside-(\d+)$/u.exec(block.appearance ?? '')?.[1]
  const lines = modelLines.map((line) => (
    <DialogueLine
      key={line.lineId}
      speaker={line.speaker}
      text={line.text}
      explanationLang={host.explanationLanguages?.get(translationKey.line(line.lineId))}
      translation={resolveTranslation(host, translationKey.line(line.lineId), line.text)}
      translationLang={host.translationLang}
      audioCue={line.audioCue ? <AudioTrigger cue={line.audioCue} compactIconOnly /> : undefined}
    />
  ))
  return (
    <section data-b4-look={beside ? 'beside' : block.appearance} style={beside ? ({ '--b4-beside': beside } as CSSProperties) : undefined} className="b4-drill">
      {prompt || audioCue ? (
        <NumberedPrompt number={block.exerciseNumber}>
          <div className="b4-prompt">
            {prompt ? <h3 className="b4-instruction">{renderInlineEmphasis(prompt)}</h3> : null}
            {audioCue ? <AudioTrigger cue={audioCue} /> : null}
            {promptMeaning ? <p lang={host.translationLang} className="b4-tr">{renderInlineEmphasis(promptMeaning)}</p> : null}
          </div>
        </NumberedPrompt>
      ) : null}
      {block.appearance === 'sketch' ? <SketchModel modelLabel={modelLabel} src={src} alt={stripInlineEmphasis(modelAlt ?? prompt) ?? ''} lines={lines} /> : isAsked(block.appearance) ? <AskedModel look={block.appearance} modelLabel={modelLabel} src={src} alt={stripInlineEmphasis(modelAlt ?? prompt) ?? ''} lines={modelLines} /> : block.appearance === 'box' ? (
        <div className="b4-box b4-model">
          {modelLabel ? <span className="b4-box-label">{renderInlineEmphasis(modelLabel)}</span> : null}
          <div className="b4-box-body">{lines}</div>
        </div>
      ) : (
      <div className="b4-scene">
        {src || modelTableBlockId || modelLabel ? (
          <div className="b4-scene-top">
            {modelLabel ? <span className="b4-box-label">{renderInlineEmphasis(modelLabel)}</span> : null}
            {src ? <img src={src} alt={stripInlineEmphasis(modelAlt ?? modelLabel ?? prompt) ?? ''} loading="lazy" className="b4-scene-picture" /> : null}
            {modelTableBlockId ? <PageTable id={modelTableBlockId} className="b4-scene-table" /> : null}
          </div>
        ) : null}
        <div className="b4-scene-lines">
          {lines}
        </div>
      </div>
      )}
      {cueTableBlockId ? <PageTable id={cueTableBlockId} /> : null}
      {cueTableBlockId && cuePairs ? <PrintedAnswers pairs={cuePairs} /> : null}
      {block.appearance === 'sketch' ? <SketchPairs pairs={cuePairs ?? []} /> : isAsked(block.appearance) ? <AskedPairs look={block.appearance} pairs={cuePairs ?? []} /> : !cueTableBlockId && cuePairs && cuePairs.length > 0 ? (
        <ol className="b4-cues">
          {cuePairs.map((pair, idx) => (
            <CuePair key={pair.itemId} pair={pair} number={idx + 1} />
          ))}
        </ol>
      ) : null}
    </section>
  )
}
