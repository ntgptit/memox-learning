import type { ReactNode } from 'react'

import { useKit } from '../kit/context.tsx'
import type { EbookExerciseBlock } from '../schema/index.ts'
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
import { WriteReplayButton } from './write-cues.tsx'

export type { ExerciseEmbed }

function ExerciseBlockBody({
  block,
  embed,
}: {
  block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>
  embed?: ExerciseEmbed
}): ReactNode {
  const session = useExerciseSession(block, embed)
  const { host, strategies, blockPrompt, blockPromptParts, anyOutdated } = session
  const replayTarget = block.kind === 'exercise-write' ? block.payload.replayOf?.blockId : undefined
  const blockMaterials =
    block.kind !== 'exercise-fill' && 'materialBlockIds' in block.payload ? block.payload.materialBlockIds : undefined

  return (
    <section className="flex flex-col gap-4">
      {!embed && (blockPrompt || block.payload.audioCue || replayTarget !== undefined || anyOutdated) ? (
        <strategies.question.BlockPrompt
          source={blockPromptParts.source}
          translated={blockPromptParts.translated}
          audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} ownerBlockId={block.blockId} /> : undefined}
          replayControl={replayTarget !== undefined ? <WriteReplayButton targetBlockId={replayTarget} /> : undefined}
          outdatedLabel={anyOutdated ? host.t('ebook.exercise.outdated') : undefined}
        />
      ) : null}

      {blockMaterials !== undefined && blockMaterials.length > 0 ? <ItemMaterials ids={blockMaterials} /> : null}

      {block.kind === 'exercise-fill' ? <ExerciseFillView block={block} session={session} /> : null}
      {block.kind === 'exercise-choice' ? <ExerciseChoiceView block={block} session={session} /> : null}
      {block.kind === 'exercise-match' ? <ExerciseMatchView block={block} session={session} /> : null}
      {block.kind === 'exercise-order' ? <ExerciseOrderView block={block} session={session} /> : null}
      {block.kind === 'exercise-write' ? <ExerciseWriteView block={block} embedLabel={embed?.label} session={session} /> : null}
      {block.kind === 'exercise-table' ? (
        <ExerciseTableView
          block={block}
          label={blockPrompt ?? host.t('ebook.exercise.tableLabel')}
          answersByItem={session.answersByItem}
          statusOf={session.statusOf}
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
          grade={session.grade}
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
  const Scope = strategies.question.ExerciseScope
  if (Scope && !embed) {
    return (
      <Scope blockId={block.blockId} blockKind={block.kind}>
        <ExerciseBlockBody block={block} embed={embed} />
      </Scope>
    )
  }
  return <ExerciseBlockBody block={block} embed={embed} />
}
