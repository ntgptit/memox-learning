import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { useStudyTime } from '@/features/stats'
import type { ReviewGameKind, ReviewMode } from '@/features/srs'
import { CardEditDialog, FillRightDialog, ForgetDialog, RecallHintDialog, SessionToolsBar, SessionView, useBusyHold, useGameOptionsState, useGameSpeech, useGuessExtras, useGuessOptions, useSessionKit, useRoundStreak, type LearningScope, type SessionCard, type StudyFillResolution } from '@/features/study'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { CardFontContext } from '@/shared/hooks/use-card-font'
import { useGoBack } from '@/shared/hooks/use-go-back'
import { useT } from '@/shared/hooks/use-t'

import type { ForgetGame } from '../domain/review-round'
import { CheckHintDialog } from '../ui/check-hint-dialog'
import { contentOf, progressOf } from './review-content'
import { useNewRoundFailedNotice } from './use-new-round-notice'
import { useReviewSession, type AskedQuestion } from './use-review-session'

export interface ReviewScreenProps {
  scope: LearningScope
  mode: ReviewMode
  game: ReviewGameKind | null
}

export function ReviewScreen({ scope, mode, game }: ReviewScreenProps) {
  const t = useT()
  const goBack = useGoBack()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const session = useReviewSession(database, ownerId, scope, mode, game)
  const extras = useGuessExtras(database, scope)
  const guessOptions = useGuessOptions(session.cards, extras)
  const speech = useGameSpeech()
  const streak = useRoundStreak(database, session.phase.kind === 'running' || session.phase.kind === 'complete')
  const { locale } = useIntl()
  const optionsState = useGameOptionsState(database)
  const gameOptions = optionsState.options
  const live = useMemo(() => ({ round: session.round, match: session.match, serial: session.serial }), [session.round, session.match, session.serial])
  const hold = useBusyHold(live)
  useNewRoundFailedNotice(session.newRoundFailed)
  useStudyTime('repeat', session.phase.kind === 'running' && database !== null && session.languages !== null ? { database, ownerId, ...session.languages } : null)

  const deckId = typeof scope === 'string' ? scope : null
  const back = deckId === null ? { to: '/decks' as const } : { to: '/decks/$deckId' as const, params: { deckId } }
  const modeName = t(`review.mode.${mode}`)
  const title = session.deckName === null ? modeName : t('review.sessionTitle', { mode: modeName, deck: session.deckName })
  const percent = progressOf(session)
  const running = session.phase.kind === 'running'
  const shownId = hold.shown.round?.current ?? null
  const shownCard = shownId === null ? undefined : session.cards.get(shownId)
  const anyCard = session.cards.values().next().value
  const kit = useSessionKit({
    database,
    ownerId,
    locale,
    game: running ? session.game : null,
    card: session.game === 'match' ? undefined : shownCard,
    languages: anyCard === undefined ? [] : [anyCard.front.lang, anyCard.back.lang],
    gameOptions,
    reloadGameOptions: optionsState.reload,
    onCardSaved: session.updateCard,
  })
  const [askRight, setAskRight] = useState(false)
  const [askForget, setAskForget] = useState<{ game: ForgetGame; asked: AskedQuestion } | null>(null)
  const forget = (forgotIn: ForgetGame, asked: AskedQuestion) => {
    session.forget(forgotIn, asked)
    if (!hold.holding || hold.shown.serial !== asked.serial) return
    speech.dropReading()
    hold.onBusyChange(false)
  }
  const flow = {
    onEdit: (card: SessionCard) => kit.edit.open(card),
    recallPaused: kit.menuDialogOpen || kit.hints.recall.shown || kit.edit.card !== null || session.checkHint !== null,
    resolveFill: (resolution: StudyFillResolution) => {
      if (resolution === 'typed_wrong_then_i_was_right' && kit.hints.fillRight.needed) return setAskRight(true)
      session.resolveFill(resolution)
    },
    forget: (forgotIn: ForgetGame, asked: AskedQuestion) => (kit.hints.forget.needed ? setAskForget({ game: forgotIn, asked }) : forget(forgotIn, asked)),
  }
  const checkAction = session.checkHint?.action ?? null

  return (
    <CardFontContext value={kit.cardFont}>
      <SessionView
        title={title}
        exitLabel={t('study.exit')}
        onExit={() => goBack(back)}
        end={kit.tools === null ? undefined : <SessionToolsBar {...kit.tools} />}
        progress={session.phase.kind === 'running' || session.phase.kind === 'complete' ? percent : null}
        progressLabel={t('study.progressBar')}
        saveFailed={session.saveFailed}
        speaking={speech.speaking}
        content={contentOf(session, mode, { t, back, speech, guessOptions, options: gameOptions, hold, mode, keyboardMode: kit.keyboardMode, streak, flow })}
      />
      <RecallHintDialog open={running && session.game === 'recall' && kit.hints.recall.shown} onClose={kit.hints.recall.dismiss} seconds={gameOptions.recallTimerSeconds} review />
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
        open={askForget !== null}
        onOpenChange={(open) => !open && setAskForget(null)}
        onConfirm={() => {
          kit.hints.forget.markSeen()
          if (askForget !== null) forget(askForget.game, askForget.asked)
          setAskForget(null)
        }}
      />
      <CardEditDialog card={kit.edit.card} onClose={kit.edit.close} onSave={kit.edit.save} />
      <CheckHintDialog
        open={session.checkHint !== null}
        actionLabel={checkAction === null ? null : t(`settings.srs.action.${checkAction as 'nothing'}`)}
        onLater={() => goBack(back)}
        onStart={session.startCheck}
      />
    </CardFontContext>
  )
}

