import { useMemo, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { useStudyTime } from '@/features/stats'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useBusyHold } from '../hooks/use-busy-hold'
import { useGameOptionsState } from '../hooks/use-game-options'
import { useGuessExtras } from '../hooks/use-guess-extras'
import { useRoundStreak, type RoundStreak } from '../hooks/use-round-streak'
import { useWakeLock } from '../hooks/use-wake-lock'
import { createWheelPager } from '../hooks/wheel-pager'
import { useGoBack } from '@/shared/hooks/use-go-back'
import { CardFontContext } from '@/shared/hooks/use-card-font'
import { useT } from '@/shared/hooks/use-t'
import type { KeyboardMode } from '@/shared/lib/keyboard-mode'

import { sessionLearningPercent } from '../domain/game-progress'
import { matchBlock, MATCH_BLOCK_SIZE } from '../domain/new-learning-session'
import type { SessionCard } from '../domain/session-card'
import { currentCardOf, currentStepProgress, type LearningScope } from '../domain/session-state'
import type { LearnSummary } from '../data/learn-summary'
import type { SessionContent, SessionGame } from '../ui/session-view'
import { SessionView } from '../ui/session-view'
import type { FillResolution } from '../domain/fill-answer'
import { CardEditDialog, FillRightDialog, ForgetDialog, RecallHintDialog } from '../ui/game-dialogs'
import { SessionElsewhereDialog, SessionResumeDialog } from '../ui/session-dialogs'
import { ReviewSwipeHint } from '../ui/review-swipe-hint'
import { SessionToolsBar } from '../ui/session-tools-bar'
import { useSessionKit } from './session-kit'
import { useLearnSession, type LearnSession, type ResumeChoice } from './use-learn-session'
import { fillChecks, useGameSpeech, useGuessOptions, useReviewPageReading } from './session-games'
import { learnCompleteContent, useFirstReviewMs, useLearnLeft } from './learn-complete'

export interface LearnScreenProps {
  scope: LearningScope
  resumeChoice?: ResumeChoice
}

export function LearnScreen({ scope, resumeChoice }: LearnScreenProps) {
  const t = useT()
  const goBack = useGoBack()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const session = useLearnSession(database, ownerId, scope, { resumeChoice })
  const { locale } = useIntl()
  const optionsState = useGameOptionsState(database)
  const options = optionsState.options
  const extras = useGuessExtras(database, scope)
  const guessOptions = useGuessOptions(session.cards, extras)
  const speech = useGameSpeech()
  const live = useMemo(() => ({ state: session.state, serial: session.serial, review: session.review }), [session.state, session.serial, session.review])
  const hold = useBusyHold(live)
  const running = session.phase.kind === 'running'
  useWakeLock(running)
  useStudyTime('learn', running && database !== null && session.languages !== null ? { database, ownerId, ...session.languages } : null)

  const deckId = typeof scope === 'string' ? scope : null
  const back = deckId === null ? { to: '/decks' as const } : { to: '/decks/$deckId' as const, params: { deckId } }
  const exiting = useRef(false)
  const exit = () => {
    if (exiting.current) return
    exiting.current = true
    void session.flush().finally(() => goBack(back))
  }

  const title = session.deckName === null ? t('study.learn.titleRoot') : t('study.learn.title', { deck: session.deckName })
  const percent = session.finishing ? 100 : session.phase.kind === 'complete' ? 100 : session.state === null ? null : sessionLearningPercent(session.state)

  const shownState = hold.shown.state
  const shownCardId = shownState === null ? undefined : shownState.currentStep === 'review' ? hold.shown.review?.pages[hold.shown.review.page] : currentCardOf(shownState)
  const shownCard = shownCardId === undefined ? undefined : session.cards.get(shownCardId)
  const anyCard = session.cards.values().next().value
  const kit = useSessionKit({
    database,
    ownerId,
    locale,
    game: running && shownState !== null ? shownState.currentStep : null,
    card: shownCard,
    languages: anyCard === undefined ? [] : [anyCard.front.lang, anyCard.back.lang],
    gameOptions: options,
    reloadGameOptions: optionsState.reload,
    onCardSaved: session.updateCard,
  })
  const resume =
    session.phase.kind === 'running' && session.phase.resumed && session.state !== null
      ? { deckName: session.deckName ?? t('deck.root.name'), stepLabel: t(`study.step.${session.state.currentStep}`), learningPercent: sessionLearningPercent(session.state) }
      : null
  const [askRight, setAskRight] = useState(false)
  const [askForget, setAskForget] = useState(false)
  const resolveFill = (resolution: FillResolution) => {
    if (resolution === 'typed_wrong_then_i_was_right' && kit.hints.fillRight.needed) return setAskRight(true)
    session.resolveFill(resolution)
  }
  const forget = () => (kit.hints.forget.needed ? setAskForget(true) : session.forgetFill())
  const flow = {
    onEdit: (card: SessionCard) => kit.edit.open(card),
    recallPaused: kit.menuDialogOpen || kit.hints.recall.shown || kit.edit.card !== null || resume !== null || session.elsewhere !== null,
    resolveFill,
    forget,
  }
  const left = useLearnLeft(database, scope)
  const firstReviewMs = useFirstReviewMs(database)
  const streak = useRoundStreak(database, running || session.phase.kind === 'complete')
  const content = contentOf(session, hold, { t, back, guessOptions, speech, options, deckName: session.deckName, keyboardMode: kit.keyboardMode, flow, left, scope, firstReviewMs, streak })
  useReviewPageReading(content.kind === 'game' && content.game.game === 'review' && !flow.recallPaused ? content.game.card : null, speech.track)

  return (
    <CardFontContext value={kit.cardFont}>
      <SessionView
        end={kit.tools === null ? undefined : <SessionToolsBar {...kit.tools} />}
        title={title}
        exitLabel={t('study.exit')}
        onExit={exit}
        counter={percent === null ? undefined : t('study.progressPercent', { percent })}
        progress={session.phase.kind === 'running' || session.phase.kind === 'complete' ? percent : null}
        progressLabel={t('study.progressBar')}
        saveFailed={session.saveFailed}
        speaking={speech.speaking}
        content={content}
      />
      <ReviewSwipeHint open={running && shownState?.currentStep === 'review' && kit.swipeHint.shown} onDismiss={kit.swipeHint.dismiss} />
      <RecallHintDialog open={running && shownState?.currentStep === 'recall' && kit.hints.recall.shown} onClose={kit.hints.recall.dismiss} seconds={options.recallTimerSeconds} review={false} />
      <FillRightDialog
        open={askRight}
        onAccept={(never) => {
          if (never) kit.hints.fillRight.neverShow()
          setAskRight(false)
          session.resolveFill('typed_wrong_then_i_was_right')
        }}
        onCancel={(never) => {
          if (never) kit.hints.fillRight.neverShow()
          setAskRight(false)
        }}
      />
      <ForgetDialog
        open={askForget}
        onOpenChange={setAskForget}
        onConfirm={() => {
          kit.hints.forget.markSeen()
          setAskForget(false)
          session.forgetFill()
        }}
      />
      <CardEditDialog card={kit.edit.card} onClose={kit.edit.close} onSave={kit.edit.save} />
      <SessionResumeDialog summary={resume} onContinue={session.keepResumed} onRestart={session.restart} />
      <SessionElsewhereDialog change={session.elsewhere} onKeepHere={session.keepHere} onUseNew={session.reload} onExit={exit} />
    </CardFontContext>
  )
}

type Held = ReturnType<typeof useBusyHold<{ state: LearnSession['state']; serial: number; review: LearnSession['review'] }>>

interface ContentTools {
  t: ReturnType<typeof useT>
  back: { to: '/decks' } | { to: '/decks/$deckId'; params: { deckId: string } }
  guessOptions: ReturnType<typeof useGuessOptions>
  speech: ReturnType<typeof useGameSpeech>
  options: ReturnType<typeof useGameOptionsState>['options']
  deckName: string | null
  keyboardMode: KeyboardMode | null
  flow: { onEdit: (card: SessionCard) => void; recallPaused: boolean; resolveFill: (resolution: FillResolution) => void; forget: () => void }
  left: LearnSummary | null
  scope: LearningScope
  firstReviewMs: number | null
  streak: RoundStreak
}

function contentOf(session: LearnSession, hold: Held, tools: ContentTools): SessionContent {
  const { t, back } = tools
  const { phase } = session
  switch (phase.kind) {
    case 'loading':
      return { kind: 'loading' }
    case 'elsewhere':
      return {
        kind: 'elsewhere',
        title: t(phase.lost ? 'study.elsewhere.lost.title' : 'study.elsewhere.busy.title'),
        body: t(phase.lost ? 'study.elsewhere.lost.body' : 'study.elsewhere.busy.body'),
        actionLabel: t('study.elsewhere.useHere'),
        onTakeOver: session.takeOver,
        back: { label: t('study.elsewhere.back'), ...back },
      }
    case 'missing':
      return { kind: 'error', body: t('deck.detail.notFound'), action: { label: t('study.session.toDecks'), to: '/decks' } }
    case 'error':
      return { kind: 'error', body: t('study.session.openFailed'), action: { label: t('study.elsewhere.back'), ...back } }
    case 'nothing':
      return {
        kind: 'empty',
        title: t('study.session.nothingTitle'),
        body: phase.deckName === null ? t('study.session.nothingBodyRoot') : t('study.session.nothingBody', { deck: phase.deckName }),
        emptyState: 'ST-C-LEARN-EMPTY',
        action: { label: t('study.complete.done'), ...back },
      }
    case 'complete':
      return learnCompleteContent({ t, learned: phase.learned, minutes: phase.minutes, left: tools.left, scope: tools.scope, back, onContinue: session.continueLearning, firstReviewMs: tools.firstReviewMs, round: { state: session.state, cards: session.cards, streak: tools.streak, clean: phase.clean } })
    case 'running':
      return gameContent(session, hold, tools)
  }
}

function gameContent(session: LearnSession, hold: Held, tools: ContentTools): SessionContent {
  const { t, speech, deckName, flow } = tools
  const { state, serial, review } = hold.shown
  if (state === null) return { kind: 'loading' }
  const cardId = currentCardOf(state)
  const card = cardId === undefined ? undefined : session.cards.get(cardId)
  const progress = currentStepProgress(state)
  const position = t('study.positionLabel', { current: Math.min(progress.done + 1, progress.total), total: progress.total })
  const step = state.currentStep

  if (step === 'match') {
    const blockIds = matchBlock(state)
    const blockStart = Math.floor(state.position / MATCH_BLOCK_SIZE)
    const blocks = Math.ceil(state.queue.length / MATCH_BLOCK_SIZE)
    const block = blockIds.flatMap((id) => {
      const blockCard = session.cards.get(id)
      return blockCard === undefined ? [] : [blockCard]
    })
    const matched = new Set(Object.entries(state.results.match ?? {}).filter(([, outcome]) => outcome === 'correct').map(([id]) => id))
    const game: SessionGame = {
      game: 'match',
      block,
      matched,
      progress: (paired) => t('study.match.progress', { block: blockStart + 1, blocks, matched: paired, total: block.length }),
      onPair: session.pairMatch,
      onRight: (pairCard, done) => speech.readAndGo(pairCard, done),
      onBusyChange: hold.onBusyChange,
    }
    return { kind: 'game', key: `match:${blockStart}`, game }
  }
  if (card === undefined) return { kind: 'loading' }
  const key = `${step}:${serial}`
  const onSpeak = () => speech.speakWord(card)

  switch (step) {
    case 'review': {
      const pages = review?.pages ?? []
      const page = review?.page ?? 0
      const pageCard = session.cards.get(pages[page] ?? '') ?? card
      return {
        kind: 'game',
        key: `review:${pageCard.cardId}`,
        game: {
          game: 'review',
          card: pageCard,
          deckName,
          position: t('study.learn.position', { current: Math.min(page + 1, pages.length), total: pages.length }),
          canGoBack: page > 0,
          onBack: () => session.moveReview(-1),
          onNext: () => session.moveReview(1),
          onSpeak: () => speech.speakWord(pageCard),
          onEdit: () => flow.onEdit(pageCard),
          wheelPager: createWheelPager,
          note: state.steps.length > 1 ? t('study.learn.nextGames', { count: state.queue.length }) : undefined,
        },
      }
    }
    case 'guess':
      return {
        kind: 'game',
        key,
        game: {
          game: 'guess',
          card,
          deckName,
          position,
          options: tools.guessOptions(key, card),
          onPick: session.pickGuess,
          onRight: (done) => speech.readAndGo(card, done),
          onBusyChange: hold.onBusyChange,
          onSpeak,
          onEdit: () => flow.onEdit(card),
        },
      }
    case 'recall':
      return {
        kind: 'game',
        key,
        game: { game: 'recall', card, deckName, position, timerSeconds: tools.options.recallTimerSeconds, onAnswer: session.answerRecall, onRevealed: () => speech.readShown(card), onSpeak, onEdit: () => flow.onEdit(card), paused: flow.recallPaused },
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
          label: t('study.fill.label'),
          ...fillChecks(card, tools.options),
          onResolve: flow.resolveFill,
          onRight: (done) => speech.readAndGo(card, done),
          onBusyChange: hold.onBusyChange,
          keyboardMode: tools.keyboardMode,
          onShown: () => speech.readShown(card),
          onForget: flow.forget,
          onSpeak,
          onEdit: () => flow.onEdit(card),
        },
      }
  }
}
