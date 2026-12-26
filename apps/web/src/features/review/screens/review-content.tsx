import { applyReviewAnswer, SRS_LEARNED_POSITION, SRS_NEW_POSITION, srsBoxMaturity, type ReviewMode, type SrsBoxPosition } from '@/features/srs'
import { fillChecks, summarizeBoxMoves, type BoxMove, type RoundStreak, type SessionCard, type SessionContent, type StudyFillResolution, type useGameSpeech, type useGuessOptions } from '@/features/study'
import type { useT } from '@/shared/hooks/use-t'
import type { KeyboardMode } from '@/shared/lib/keyboard-mode'

import { roundProgress, roundScore, type ForgetGame } from '../domain/review-round'
import { ReviewGamePicker } from '../ui/review-game-picker'
import { REVIEW_MATCH_BLOCK, type AskedQuestion, type ReviewSession } from './use-review-session'

export type Held = { shown: Pick<ReviewSession, 'round' | 'match' | 'serial'>; holding: boolean; onBusyChange: (busy: boolean) => void }

export type ReviewTools = {
  t: ReturnType<typeof useT>
  back: { to: '/decks' } | { to: '/decks/$deckId'; params: { deckId: string } }
  speech: ReturnType<typeof useGameSpeech>
  guessOptions: ReturnType<typeof useGuessOptions>
  options: Parameters<typeof fillChecks>[1]
  hold: Held
  mode: ReviewMode
  keyboardMode: KeyboardMode | null
  streak: RoundStreak
  flow: { onEdit: (card: SessionCard) => void; recallPaused: boolean; resolveFill: (resolution: StudyFillResolution) => void; forget: (game: ForgetGame, asked: AskedQuestion) => void }
}

export function progressOf(session: ReviewSession): number {
  if (session.phase.kind === 'complete') return 100
  const total = session.queue.length
  if (total === 0) return 0
  if (session.match !== null) return Math.floor((100 * Object.keys(session.match.scored).length) / total)
  if (session.round === null) return 0
  const answered = Object.keys(session.round.firstOutcome).length
  return Math.floor((100 * (answered - session.round.replayQueue.length - (session.round.current !== null && session.round.everWrong.has(session.round.current) ? 1 : 0))) / total)
}

export function contentOf(session: ReviewSession, mode: ReviewMode, tools: ReviewTools): SessionContent {
  const { t, back } = tools
  const { phase } = session
  switch (phase.kind) {
    case 'loading':
      return { kind: 'loading' }
    case 'missing':
      return { kind: 'error', body: t('deck.detail.notFound'), action: { label: t('study.session.toDecks'), to: '/decks' } }
    case 'error':
      return { kind: 'error', body: t('study.session.openFailed'), action: { label: t('study.elsewhere.back'), ...back } }
    case 'nothing':
      return {
        kind: 'empty',
        title: mode === 'repeat' ? t('review.nothingTitle') : t('review.nothingTitleOther'),
        body: mode === 'repeat' ? t('review.nothingBody', { deck: session.deckName ?? '' }) : t(`review.nothing.${mode}`, { deck: session.deckName ?? '' }),
        emptyState: 'ST-C-REVIEW-EMPTY',
        action: { label: t('review.newRound'), onClick: session.newRound },
      }
    case 'pick':
      return { kind: 'custom', node: <ReviewGamePicker count={session.queue.length} lastGame={session.lastGame} onStart={session.pick} /> }
    case 'complete':
      return tools.hold.holding ? gameContent(session, tools) : completeContent(session, phase.minutes, tools)
    case 'running':
      return gameContent(session, tools)
  }
}

function completeContent(session: ReviewSession, minutes: number, tools: ReviewTools): SessionContent {
  const { t, back } = tools
  const outcomes = session.match !== null ? session.match.scored : (session.round?.firstOutcome ?? {})
  const score = session.match !== null ? { remembered: Object.values(outcomes).filter((value) => value === 'correct').length, forgot: Object.values(outcomes).filter((value) => value === 'wrong').length } : roundScore(session.round!)
  const forgotten = Object.entries(outcomes).flatMap(([id, outcome]) => {
    const card = session.cards.get(id)
    return outcome === 'wrong' && card !== undefined ? [{ id, front: card.front, back: card.back }] : []
  })
  const moves = Object.keys(outcomes).map((id) => {
    const from = session.startPositions.get(id) ?? SRS_NEW_POSITION
    return { id, from, to: session.boxPositions.get(id) ?? from }
  })
  return {
    kind: 'complete',
    complete: {
      title: t('review.done.title', { count: score.remembered + score.forgot }),
      body: movesSummary(moves, t),
      mood: { streakDays: tools.streak.days, minutes, week: tools.streak.week },
      clean: score.remembered > 0 && score.forgot === 0 && !session.forgotCard,
      moves,
      attention: forgotten,
      primary: { label: t('review.newRound'), onClick: session.newRound },
      secondary: { label: t('study.complete.done'), link: { label: t('study.complete.done'), ...back } },
    },
  }
}

function gameContent(session: ReviewSession, tools: ReviewTools): SessionContent {
  const { t, speech, hold, flow } = tools
  const deckName = session.deckName
  const { round, match, serial } = hold.shown
  if (session.game === 'match' && match !== null) {
    const { blockIndex } = match
    const ids = session.queue.slice(blockIndex * REVIEW_MATCH_BLOCK, (blockIndex + 1) * REVIEW_MATCH_BLOCK)
    const block = ids.flatMap((id) => {
      const card = session.cards.get(id)
      return card === undefined ? [] : [card]
    })
    const blocks = Math.ceil(session.queue.length / REVIEW_MATCH_BLOCK)
    return {
      kind: 'game',
      key: `match:${blockIndex}`,
      game: {
        game: 'match',
        block,
        matched: match.block.matched,
        progress: (paired) => t('study.match.progress', { block: blockIndex + 1, blocks, matched: paired, total: block.length }),
        onPair: session.pairMatch,
        onRight: (card, done) => speech.readAndGo(card, done),
        onBusyChange: hold.onBusyChange,
      },
    }
  }
  const card = round?.current === null || round === null ? undefined : session.cards.get(round.current)
  if (round === null || card === undefined) return { kind: 'loading' }
  const { shown, total } = roundProgress(round)
  const position = t('study.positionLabel', { current: shown, total })
  const boxPosition = session.boxPositions.get(card.cardId) ?? SRS_NEW_POSITION
  const maturity = { index: srsBoxMaturity(boxPosition).index, label: boxLabel(session, card.cardId, t) }
  const key = `${session.game}:${serial}`
  const asked = { cardId: card.cardId, serial }
  const onSpeak = () => speech.speakWord(card)
  switch (session.game) {
    case 'guess':
      return {
        kind: 'game',
        key,
        game: { game: 'guess', card, deckName, position, maturity, options: tools.guessOptions(key, card), onPick: session.pickGuess, onRight: (done) => speech.readAndGo(card, done), onBusyChange: hold.onBusyChange, onSpeak, onEdit: () => flow.onEdit(card), onForget: () => flow.forget('guess', asked) },
      }
    case 'fill':
      return {
        kind: 'game',
        key,
        game: {
          game: 'fill',
          card,
          deckName,
          position,
          maturity,
          label: t('study.fill.label'),
          ...fillChecks(card, tools.options),
          onResolve: flow.resolveFill,
          onRight: (done) => speech.readAndGo(card, done),
          onBusyChange: hold.onBusyChange,
          keyboardMode: tools.keyboardMode,
          onShown: () => speech.readShown(card),
          onForget: () => flow.forget('fill', asked),
          onSpeak,
          onEdit: () => flow.onEdit(card),
        },
      }
    default:
      return {
        kind: 'game',
        key,
        game: { game: 'recall', card, deckName, position, maturity, timerSeconds: tools.options.recallTimerSeconds, onAnswer: session.answerRecall, onRevealed: () => speech.readShown(card), onSpeak, onEdit: () => flow.onEdit(card), paused: flow.recallPaused, onForget: () => flow.forget('recall', asked), gradeHints: gradeHints(session, tools.mode, card.cardId, t) },
      }
  }
}

function movesSummary(moves: readonly BoxMove[], t: ReviewTools['t']): string {
  const summary = summarizeBoxMoves(moves)
  const parts = [
    summary.up > 0 ? t('review.done.movedUp', { count: summary.up }) : null,
    summary.learned > 0 ? t('review.done.nowLearned', { count: summary.learned }) : null,
    summary.toFirst > 0 ? t('review.done.toFirst', { count: summary.toFirst }) : null,
    summary.down > 0 ? t('review.done.movedDown', { count: summary.down }) : null,
    summary.toNew > 0 ? t('review.done.toNew', { count: summary.toNew }) : null,
    summary.same > 0 ? t('review.done.stayed', { count: summary.same }) : null,
  ].filter((part) => part !== null)
  return parts.length === 0 ? t('review.doneNote') : parts.join(' · ')
}

function gradeHints(session: ReviewSession, mode: ReviewMode, cardId: string, t: ReviewTools['t']): { forgot: string; remembered: string } | undefined {
  if (mode !== 'repeat' || session.wrongAnswerAction === null) return undefined
  const input = { boxPosition: session.boxPositions.get(cardId) ?? SRS_NEW_POSITION, attemptCount: 0, successCount: 0, wrongAnswerAction: session.wrongAnswerAction }
  const label = (box: SrsBoxPosition) => (box === SRS_LEARNED_POSITION ? t('review.grade.learned') : box === SRS_NEW_POSITION ? t('review.grade.new') : t('review.grade.toBox', { box }))
  const now = new Date()
  return { forgot: label(applyReviewAnswer(input, 'wrong', now).boxPosition), remembered: label(applyReviewAnswer(input, 'correct', now).boxPosition) }
}

function boxLabel(session: ReviewSession, cardId: string, t: ReviewTools['t']): string {
  const position = session.boxPositions.get(cardId) ?? 0
  const percent = session.boxPercents.get(position) ?? 0
  if (position === SRS_LEARNED_POSITION) return t('review.box.learned', { percent })
  const total = [...session.boxPercents.keys()].filter((box) => box > 0 && box < SRS_LEARNED_POSITION).length
  return t('review.box.label', { percent, box: position, total })
}
