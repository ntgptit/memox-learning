import type { ReactNode } from 'react'

import { explanationLangAttrs } from '../explanation/lang-attrs.ts'
import { useEbookRenderContext, useHost, useKit } from '../kit/context.tsx'
import {
  exerciseRevealOnCheckIds,
  exerciseSetPartAnswerableIds,
  exerciseSetPartBlocks,
  exerciseTableAnswerCells,
  gradeExerciseBlock,
  isExerciseFillAllGivenItem,
  isExerciseFillContextItem,
  translationKey,
  type EbookAnswerValue,
  type EbookExerciseSetBlock,
  type ExerciseSetPart,
} from '../schema/index.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { bilingualText } from './content-blocks.tsx'
import { ExerciseBlockView } from './exercise-blocks.tsx'
import { answerSignature, ExerciseFooter, isAnswered, isCheckableStatus, useResetConfirm } from './exercise-footer.tsx'
import { NumberedPrompt } from './numbered-prompt.tsx'
import { ItemMaterials, usePageMaterials } from './page-materials.tsx'

function answerableItemCount(part: ExerciseSetPart): number {
  switch (part.kind) {
    case 'exercise-match':
      return part.payload.leftItems.filter((item) => item.given !== true).length
    case 'exercise-table':
      return exerciseTableAnswerCells(part.payload.rows).length
    case 'exercise-fill':
      return part.payload.items.filter((item) => !isExerciseFillContextItem(item) && !isExerciseFillAllGivenItem(item)).length
    case 'exercise-choice':
      return part.payload.items.filter((item) => item.given !== true).length
    case 'exercise-order':
    case 'exercise-write':
      return part.payload.items.length
  }
}

export function ExerciseSetView({ block }: { block: EbookExerciseSetBlock }): ReactNode {
  const { coreKit, strategies } = useKit()
  const host = useHost()
  const { availableMediaAssetIds, availableTrackKeys, replayCues } = useEbookRenderContext()
  const materialBlocksById = usePageMaterials()

  const answersByItem: Record<string, EbookAnswerValue | undefined> = {}
  const checkedIds = new Set<string>()
  let anyOutdated = false
  for (const part of block.payload.parts) {
    for (const answerId of exerciseSetPartAnswerableIds(part)) {
      const state = host.answers[`${block.blockId}:${answerId}`]
      if (!state) continue
      if (state.outdated || state.exerciseVersion !== block.exerciseVersion) {
        anyOutdated = true
        continue
      }
      if (state.checked) checkedIds.add(answerId)
      answersByItem[answerId] = state.value
    }
  }

  const liveGrade = gradeExerciseBlock(block, answersByItem, { availableMediaAssetIds, availableTrackKeys, replayCues, materialBlocksById })
  const statusOf = (itemId: string) => liveGrade.items.find((item) => item.itemId === itemId)?.status
  const anyChecked = [...checkedIds].some((itemId) => statusOf(itemId) !== 'draft')
  const answeredCount = Object.values(answersByItem).filter(isAnswered).length
  const canReset = answeredCount > 0 || checkedIds.size > 0
  const reset = useResetConfirm(answerSignature(answersByItem), canReset)
  const revealIds = exerciseRevealOnCheckIds(block)
  const pendingCheckableCount = Object.entries(answersByItem).filter(
    ([itemId, value]) =>
      isAnswered(value) &&
      !checkedIds.has(itemId) &&
      statusOf(itemId) !== 'unavailable_media' &&
      (isCheckableStatus(statusOf(itemId)) || revealIds.has(itemId)),
  ).length
  const showCheckButton = revealIds.size > 0 || block.payload.parts.some(
    (part) =>
      part.kind !== 'exercise-write' &&
      (part.kind !== 'exercise-table' ||
        part.payload.rows.some((row) => row.cells.some((cell) => cell.kind === 'input' && (cell.acceptedAnswers?.length ?? 0) > 0))),
  )
  const blockRef = { blockId: block.blockId, exerciseVersion: block.exerciseVersion }

  const promptParts = bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
  const promptLabel = stripInlineEmphasis(promptParts.source ?? promptParts.translated ?? '')
  const pictureSrc = block.payload.assetId ? host.resolveMediaUrl(block.payload.assetId) : null
  const pictureAlt =
    stripInlineEmphasis((host.showTranslation ? host.translations[translationKey.alt(block.blockId)] : undefined) ?? block.payload.alt) ??
    host.t('ebook.exercise.setPicture')
  const partBlocks = exerciseSetPartBlocks(block)

  const handleResetConfirm = () => {
    reset.clearReset()
    if (host.onResetBlockImmediate) {
      host.onResetBlockImmediate(blockRef)
      return
    }
    host.onRequestResetBlock(blockRef)
  }

  return (
    <section data-exercise-set={block.blockId} className="flex flex-col gap-4">
      {promptParts.source || promptParts.translated || block.payload.audioCue || anyOutdated ? (
        <NumberedPrompt number={block.exerciseNumber}>
          <strategies.question.BlockPrompt
            source={promptParts.source}
            explanationLang={promptParts.explanationLang}
            translated={promptParts.translated}
            continued={block.payload.continuedPrompt === true}
            audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : undefined}
            outdatedLabel={anyOutdated ? host.t('ebook.exercise.outdated') : undefined}
          />
        </NumberedPrompt>
      ) : null}

      {block.payload.assetId ? (
        pictureSrc ? (
          <img
            data-exercise-set-picture=""
            src={pictureSrc}
            alt={pictureAlt}
            className="mx-auto max-h-80 w-auto max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="eb-image-placeholder h-24 w-full rounded-lg" aria-hidden="true" />
        )
      ) : null}

      <ItemMaterials ids={block.payload.materialBlockIds} />

      {block.payload.parts.map((part, partIdx) => {
        const partBlock = partBlocks[partIdx]
        if (partBlock === undefined) return null
        const number = partIdx + 1
        const labelId = `${block.blockId}~${part.partId}~label`
        const promptId = `${block.blockId}~${part.partId}~prompt`
        const partPromptParts =
          part.prompt === undefined ? undefined : bilingualText(host, part.prompt, translationKey.partPrompt(block.blockId, part.partId))
        return (
          <div key={part.partId} data-exercise-part={part.partId} data-part-look={part.appearance} role="group" aria-labelledby={partPromptParts?.source || partPromptParts?.translated ? `${labelId} ${promptId}` : labelId} className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2">
              <span id={labelId} className="shrink-0">
                <coreKit.ItemNumber value={number} />
              </span>
              {partPromptParts?.source || partPromptParts?.translated ? (
                <div id={promptId} className="flex min-w-0 flex-col gap-0.5">
                  {partPromptParts?.source ? <p {...explanationLangAttrs(partPromptParts?.explanationLang)} className="text-pretty text-sm font-medium">{renderInlineEmphasis(partPromptParts?.source)}</p> : null}
                  {partPromptParts?.translated ? (
                    <p
                      lang={host.translationLang}
                      className={partPromptParts?.source ? 'eb-muted-ink text-pretty text-sm' : 'text-pretty text-sm font-medium'}
                    >
                      {renderInlineEmphasis(partPromptParts?.translated)}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <ExerciseBlockView
              block={partBlock}
              embed={{
                partId: part.partId,
                label: `${promptLabel} (${String(number)})`.trim(),
                numbered: answerableItemCount(part) > 1,
                grade: liveGrade,
                onAnswer: reset.clearReset,
              }}
            />
          </div>
        )
      })}

      <ExerciseFooter
        showCheckButton={showCheckButton}
        pendingCheckableCount={pendingCheckableCount}
        anyChecked={anyChecked}
        canReset={canReset}
        resetCount={Math.max(answeredCount, checkedIds.size)}
        reset={reset}
        onCheck={() => host.onCheckBlock(blockRef)}
        onConfirmReset={handleResetConfirm}
        grade={anyChecked ? liveGrade : null}
        unavailableMediaCount={liveGrade.unavailableMediaCount}
        showScore
      />
    </section>
  )
}
