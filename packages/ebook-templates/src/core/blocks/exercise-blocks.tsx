import type { ReactNode } from 'react'

import { useHost, useKit } from '../kit/context.tsx'
import type { EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { ExerciseChoiceView } from './exercise-choice.tsx'
import { ExerciseFillView } from './exercise-fill.tsx'
import { ExerciseFooter } from './exercise-footer.tsx'
import { ExerciseMatchView } from './exercise-match.tsx'
import { ExerciseOrderView } from './exercise-order.tsx'
import { useExerciseSession, type ExerciseEmbed } from './exercise-session.tsx'
import { ExerciseTableView } from './exercise-table.tsx'
import { hasShownTranslation } from './exercise-translations.ts'
import { ExerciseWriteView } from './exercise-write.tsx'
import { NumberedPrompt } from './numbered-prompt.tsx'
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
  const { host, capabilities, strategies, mode, blockPrompt, blockPromptParts, anyOutdated } = session
  const replayTarget = block.kind === 'exercise-write' ? block.payload.replayOf?.blockId : undefined
  const blockMaterials =
    block.kind !== 'exercise-fill' && 'materialBlockIds' in block.payload ? block.payload.materialBlockIds : undefined
  const CustomMatch = block.kind === 'exercise-match' && mode === 'crafted' ? capabilities.ExerciseMatch : undefined

  return (
    <section className="flex flex-col gap-4">
      {!embed && (blockPrompt || block.payload.audioCue || replayTarget !== undefined || anyOutdated) ? (
        <NumberedPrompt number={block.exerciseNumber}>
          <strategies.question.BlockPrompt
            source={blockPromptParts.source}
            explanationLang={blockPromptParts.explanationLang}
            translated={blockPromptParts.translated}
            continued={block.payload.continuedPrompt === true}
            audioCue={block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} ownerBlockId={block.blockId} /> : undefined}
            replayControl={replayTarget !== undefined ? <WriteReplayButton targetBlockId={replayTarget} /> : undefined}
            outdatedLabel={anyOutdated ? host.t('ebook.exercise.outdated') : undefined}
          />
        </NumberedPrompt>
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

function printsHeader(block: Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>): boolean {
  return Boolean(block.payload.prompt) || block.payload.audioCue !== undefined || (block.kind === 'exercise-write' && block.payload.replayOf !== undefined)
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
        hasTranslations={hasShownTranslation(block, host)}
        header={printsHeader(block) ? 'prompt' : 'none'}
      >
        <ExerciseBlockBody block={block} embed={embed} />
      </Scope>
    )
  }
  return <ExerciseBlockBody block={block} embed={embed} />
}
