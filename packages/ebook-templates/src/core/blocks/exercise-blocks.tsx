import type { ReactNode } from 'react'

import { useHost, useKit } from '../kit/context.tsx'
import { exerciseBlockItems, translationKey, type EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ExerciseChoiceView } from './exercise-choice.tsx'
import { ExerciseFillView } from './exercise-fill.tsx'
import { ExerciseFooter } from './exercise-footer.tsx'
import { ExerciseMatchView } from './exercise-match.tsx'
import { ExerciseOrderView } from './exercise-order.tsx'
import { useExerciseSession, type ExerciseEmbed } from './exercise-session.tsx'
import { ExerciseTableView } from './exercise-table.tsx'
import { ExerciseWriteView } from './exercise-write.tsx'
import { ItemMaterials } from './page-materials.tsx'
import { resolveTranslation } from './translation-text.ts'
import { WriteReplayButton } from './write-cues.tsx'

export type { ExerciseEmbed }

function blockHasToggleableTranslations(
  block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>,
  host: ReturnType<typeof useHost>,
): boolean {
  const probeHost = { ...host, showTranslation: true }
  if (block.payload.prompt && resolveTranslation(probeHost, translationKey.prompt(block.blockId), block.payload.prompt)) {
    return true
  }
  if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (item.prompt && resolveTranslation(probeHost, translationKey.itemPrompt(block.blockId, item.itemId), item.prompt)) return true
      if (item.segments && resolveTranslation(probeHost, translationKey.item(item.itemId))) return true
      for (const line of item.lines ?? []) {
        const txt = line.segments.map((s) => (s.kind === 'text' ? s.text : '')).join('')
        if (resolveTranslation(probeHost, translationKey.line(line.lineId), txt || undefined)) return true
      }
    }
    for (const group of block.payload.groups ?? []) {
      if (group.prompt && resolveTranslation(probeHost, translationKey.groupPrompt(block.blockId, group.groupId), group.prompt)) return true
    }
  } else if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (item.prompt && resolveTranslation(probeHost, translationKey.itemPrompt(block.blockId, item.itemId), item.prompt)) return true
      for (const line of item.lines ?? []) {
        if (resolveTranslation(probeHost, translationKey.line(line.lineId), line.text)) return true
      }
      for (const opt of item.options) {
        if (resolveTranslation(probeHost, translationKey.item(opt.optionId), opt.label)) return true
      }
    }
  } else if (block.kind === 'exercise-write' || block.kind === 'exercise-order') {
    for (const item of exerciseBlockItems(block.payload)) {
      if (item.prompt && resolveTranslation(probeHost, translationKey.itemPrompt(block.blockId, item.itemId), item.prompt)) return true
    }
  } else if (block.kind === 'exercise-match') {
    for (const item of block.payload.leftItems) {
      if (resolveTranslation(probeHost, translationKey.item(item.itemId), item.label)) return true
    }
  }
  return false
}

function ExerciseBlockBody({
  block,
  embed,
}: {
  block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>
  embed?: ExerciseEmbed
}): ReactNode {
  const session = useExerciseSession(block, embed)
  const { host, capabilities, strategies, mode, blockPrompt, blockPromptParts, anyOutdated } = session
  const replayTarget = block.kind === 'exercise-write' ? block.payload.replayOf?.blockId : undefined
  const blockMaterials =
    block.kind !== 'exercise-fill' && 'materialBlockIds' in block.payload ? block.payload.materialBlockIds : undefined
  const CustomMatch = block.kind === 'exercise-match' && mode === 'crafted' ? capabilities.ExerciseMatch : undefined

  return (
    <section className="flex flex-col gap-4">
      {!embed && (blockPrompt || block.payload.audioCue || replayTarget !== undefined || anyOutdated) ? (
        <strategies.question.BlockPrompt
          source={blockPromptParts.source}
          translated={blockPromptParts.translated}
          continued={block.payload.continuedPrompt === true}
          audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} ownerBlockId={block.blockId} /> : undefined}
          replayControl={replayTarget !== undefined ? <WriteReplayButton targetBlockId={replayTarget} /> : undefined}
          outdatedLabel={anyOutdated ? host.t('ebook.exercise.outdated') : undefined}
        />
      ) : null}

      {block.kind === 'exercise-match' && block.payload.wordBank && block.payload.wordBank.length > 0 ? (
        <capabilities.WordBank words={block.payload.wordBank} />
      ) : null}

      {blockMaterials !== undefined && blockMaterials.length > 0 ? <ItemMaterials ids={blockMaterials} /> : null}

      {block.kind === 'exercise-fill' ? <ExerciseFillView block={block} session={session} /> : null}
      {block.kind === 'exercise-choice' ? <ExerciseChoiceView block={block} session={session} /> : null}
      {block.kind === 'exercise-match' ? (
        CustomMatch ? (
          <CustomMatch
            block={block}
            mode={mode}
            answersByItem={session.answersByItem}
            statusOf={session.statusOf}
            lockedOf={session.lockedOf}
            isAnswerRevealed={session.isAnswerRevealed}
            onMatch={(itemId, optionId) =>
              session.changeAnswer(session.refOf(itemId), { kind: 'match', optionId })
            }
          />
        ) : (
          <ExerciseMatchView block={block} session={session} />
        )
      ) : null}
      {block.kind === 'exercise-order' ? <ExerciseOrderView block={block} session={session} /> : null}
      {block.kind === 'exercise-write' ? <ExerciseWriteView block={block} embedLabel={embed?.label} session={session} /> : null}
      {block.kind === 'exercise-table' ? (
        <ExerciseTableView
          block={block}
          label={blockPrompt ?? host.t('ebook.exercise.tableLabel')}
          answersByItem={session.answersByItem}
          statusOf={session.statusOf}
          spacingNoteOf={session.spacingNoteOf}
          lockedOf={session.lockedOf}
          onAnswer={(itemId, value) => session.changeAnswer(session.refOf(itemId), value)}
        />
      ) : null}

      {embed ? null : (
        <ExerciseFooter
          showCheckButton={session.showCheckButton}
          pendingCheckableCount={session.pendingCheckableCount}
          anyChecked={session.anyChecked}
          canReset={session.canReset}
          resetCount={Math.max(session.answeredCount, session.checkedCount)}
          reset={session.reset}
          onCheck={() => host.onCheckBlock(session.blockRef)}
          onConfirmReset={session.handleResetConfirm}
          hasUnrevealedWrong={session.hasUnrevealedWrong}
          onRevealAnswers={session.revealWrongAnswers}
          statusAnnouncement={session.statusAnnouncement}
          grade={session.grade}
          scoreOverride={session.scoreOverride}
          unavailableMediaCount={session.unavailableMediaCount}
          showScore={block.kind !== 'exercise-write'}
        />
      )}
    </section>
  )
}

export function ExerciseBlockView({
  block,
  embed,
}: {
  block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>
  embed?: ExerciseEmbed
}): ReactNode {
  const { strategies } = useKit()
  const host = useHost()
  const Scope = strategies.question.ExerciseScope
  if (Scope && !embed) {
    return (
      <Scope
        blockId={block.blockId}
        blockKind={block.kind}
        hasTranslations={blockHasToggleableTranslations(block, host)}
      >
        <ExerciseBlockBody block={block} embed={embed} />
      </Scope>
    )
  }
  return <ExerciseBlockBody block={block} embed={embed} />
}
