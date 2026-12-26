import type { ReactNode } from 'react'

import {
  BookGradeBadge,
  BookItemHint,
  BookRevealDisclosure,
  BookTranslationSource,
  BookWriteCounter,
  writeLengthState,
} from '../primitives/index.ts'
import { translationKey, type EbookExerciseBlock } from '../schema/index.ts'
import { useStudyGuide } from '../study-guide/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { BilingualPrompt, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'
import { ItemMaterials, sourceItemNumber } from './page-materials.tsx'
import { WriteCueChips } from './write-cues.tsx'

type WriteBlock = Extract<EbookExerciseBlock, { kind: 'exercise-write' }>

export function ExerciseWriteView({
  block,
  embedLabel,
  session,
}: {
  block: WriteBlock
  embedLabel?: string
  session: ExerciseSession
}): ReactNode {
  const {
    host,
    coreKit,
    strategies,
    mode,
    domIdPrefix,
    blockPrompt,
    answersByItem,
    statusOf,
    isRevealed,
    refOf,
    hintIdOf,
    itemPromptPartsOf,
    changeAnswer,
  } = session
  const { question, writeSurface } = strategies
  const surface = block.payload.surface ?? 'default'
  const studyGuide = useStudyGuide()
  const guideVisible = studyGuide.isBlockGuideVisible(block.blockId)

  return (
    <writeSurface.Container surface={surface} mode={mode}>
      {block.payload.items.map((item, idx) => {
        const answer = answersByItem[item.itemId]
        const val = answer?.kind === 'text' ? answer.value : ''
        const st = statusOf(item.itemId)
        const promptParts = itemPromptPartsOf(item.itemId, item.prompt)
        const promptText = promptParts.source ?? promptParts.translated
        const writeNumber = sourceItemNumber(item, idx + 1)
        const itemMedia = renderItemMedia(session, item, promptText ?? `#${String(writeNumber)}`, block.payload.mediaSize)
        const sourceId = item.translationSource !== undefined ? `${block.blockId}-${item.itemId}-source` : undefined
        const hintId = hintIdOf(item)
        const showingModelGrid =
          item.displayModelInGrid === true && item.sampleAnswer !== undefined && guideVisible && surface === 'notebook' && mode === 'crafted'
        const hasLimit = !showingModelGrid && (item.minChars !== undefined || item.maxChars !== undefined)
        const lengthId = hasLimit ? `${domIdPrefix}-${item.itemId}-length` : undefined
        const charCount = writeSurface.countChars(val)
        const lengthState = writeLengthState(charCount, item.minChars, item.maxChars)
        const limitValues = { count: charCount, min: item.minChars ?? 0, max: item.maxChars ?? 0 }
        const describedBy = [sourceId, hintId, lengthId].filter((id) => id !== undefined).join(' ') || undefined

        return (
          <question.ItemFrame
            key={item.itemId}
            itemId={item.itemId}
            sourceLabel={item.sourceLabel}
            continuedFrom={item.continuedFrom}
            number={item.continuedFrom === undefined ? <coreKit.ItemNumber value={writeNumber} /> : null}
            prompt={promptText !== undefined ? <BilingualPrompt {...promptParts} preserveLines className="text-pretty text-sm font-medium" /> : undefined}
            media={itemMedia}
            audioCue={item.audioCue ? <AudioTrigger cue={item.audioCue} /> : undefined}
            gradeBadge={st !== undefined ? <BookGradeBadge status={st} label={host.t(`ebook.grade.${st}`)} /> : undefined}
            cueChips={item.cueChips && item.cueChips.length > 0 ? <WriteCueChips id={`${domIdPrefix}-${item.itemId}`} chips={item.cueChips} /> : undefined}
            translationSource={
              item.translationSource !== undefined ? (
                <BookTranslationSource
                  id={sourceId}
                  missingLabel={host.t('ebook.exercise.translationSourceMissing')}
                  languageCode={item.translationSource.languageCode}
                  text={host.sourceTranslations?.[item.translationSource.languageCode]?.[translationKey.translationSource(block.blockId, item.itemId)]}
                />
              ) : undefined
            }
            hint={hintId !== undefined ? <BookItemHint id={hintId} text={item.hint} /> : undefined}
            materials={item.materialBlockIds !== undefined && item.materialBlockIds.length > 0 ? <ItemMaterials ids={item.materialBlockIds} /> : undefined}
            sourceCitation={item.sourceCitation}
          >
            <writeSurface.Input
              itemId={item.itemId}
              value={val}
              surface={surface}
              lines={item.lines ?? block.payload.lines}
              mode={mode}
              status={st}
              ariaLabel={embedLabel ? `${embedLabel} ${promptText || `#${String(idx + 1)}`}` : promptText || blockPrompt || `#${idx + 1}`}
              describedBy={describedBy}
              lang={block.payload.responseLanguage}
              minChars={item.minChars}
              maxChars={item.maxChars}
              sampleAnswer={item.sampleAnswer}
              displayModelInGrid={showingModelGrid}
              exampleGridLabel={item.exampleGridLabel}
              exampleGridText={item.exampleGridText}
              onChange={(nextVal) => changeAnswer(refOf(item.itemId), { kind: 'text', value: nextVal })}
            />
            {lengthId !== undefined ? (
              <BookWriteCounter
                id={lengthId}
                state={lengthState}
                counterText={host.t(
                  item.maxChars === undefined ? 'ebook.write.countMin' : item.minChars === undefined ? 'ebook.write.countMax' : 'ebook.write.countRange',
                  limitValues,
                )}
                stateText={host.t(
                  lengthState === 'over' ? 'ebook.write.lengthOver' : lengthState === 'under' ? 'ebook.write.lengthUnder' : 'ebook.write.lengthWithin',
                  limitValues,
                )}
              />
            ) : null}
            {item.sampleAnswer !== undefined && !showingModelGrid && isRevealed(item.itemId) ? (
              <BookRevealDisclosure
                itemId={item.itemId}
                sampleAnswer={item.sampleAnswer}
                showLabel={host.t('ebook.drill.showSample')}
                hideLabel={host.t('ebook.drill.hideSample')}
              />
            ) : null}
          </question.ItemFrame>
        )
      })}
    </writeSurface.Container>
  )
}
