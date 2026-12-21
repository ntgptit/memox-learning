import { useCallback, useEffect, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { CardFontButton, languageName, SessionView, useCardFontControls, type SessionCard, type SessionContent } from '@/features/study'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { CardFontContext } from '@/shared/hooks/use-card-font'
import { useGoBack } from '@/shared/hooks/use-go-back'
import { useT } from '@/shared/hooks/use-t'
import { speak } from '@/shared/lib/speech'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { loadRemainingCards, openAutoPlay, type OpenedAutoPlay } from '../data/auto-play-session'
import { useAutoPlay } from '../hooks/use-auto-play'
import { AutoPlayCard } from '../ui/auto-play-view'

const log = createLogger('auto-play-screen')

type Ready = Extract<OpenedAutoPlay, { kind: 'ready' }>
type Opening = { kind: 'loading' } | { kind: 'error' } | Exclude<OpenedAutoPlay, Ready> | Ready

export function AutoPlayScreen({ deckId }: { deckId: string }) {
  const t = useT()
  const goBack = useGoBack()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const [opened, setOpened] = useState<Opening>({ kind: 'loading' })
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (database === null || ownerId === '') return
    const request = { cancelled: false }
    openAutoPlay(database, { ownerId, deckId }).then(
      (result) => !request.cancelled && setOpened(result),
      (error: unknown) => {
        log.error('opening auto play failed', error)
        if (!request.cancelled) setOpened({ kind: 'error' })
      },
    )
    return () => {
      request.cancelled = true
    }
  }, [database, ownerId, deckId, run])

  const back = { to: '/decks/$deckId' as const, params: { deckId } }
  const deckName = opened.kind === 'ready' || opened.kind === 'empty' ? opened.deck.firstName : null
  const title = deckName === null ? t('autoplay.title') : t('autoplay.sessionTitle', { deck: deckName })
  const again = (ready: Ready) => {
    ready.clearPlayed().then(
      () => {
        setOpened({ kind: 'loading' })
        setRun((value) => value + 1)
      },
      (error: unknown) => log.error('clearing the played marks failed', error),
    )
  }

  if (opened.kind === 'ready' && database !== null && !opened.allPlayed) {
    return <Show key={run} opened={opened} database={database} ownerId={ownerId} title={title} onExit={() => goBack(back)} onAgain={() => again(opened)} />
  }
  const content: SessionContent =
    opened.kind === 'loading'
      ? { kind: 'loading' }
      : opened.kind === 'error'
        ? { kind: 'error', body: t('study.session.openFailed'), action: { label: t('study.elsewhere.back'), ...back } }
        : opened.kind === 'deckMissing'
          ? { kind: 'error', body: t('deck.detail.notFound'), action: { label: t('study.session.toDecks'), to: '/decks' } }
          : opened.kind === 'empty'
            ? { kind: 'empty', title: t('autoplay.emptyTitle'), body: t('autoplay.emptyBody', { deck: opened.deck.firstName }), emptyState: 'ST-C-AUTOPLAY-EMPTY', action: { label: t('autoplay.exit'), ...back } }
            : finishedContent(t, opened.cards.length + opened.remainingIds.length, () => again(opened), back)
  return <SessionView title={title} exitLabel={t('autoplay.exit')} onExit={() => goBack(back)} progress={null} content={content} />
}

function finishedContent(t: ReturnType<typeof useT>, count: number, onAgain: () => void, back: { to: '/decks/$deckId'; params: { deckId: string } }): SessionContent {
  return {
    kind: 'complete',
    complete: {
      title: t('autoplay.finished', { count }),
      primary: { label: t('autoplay.again'), onClick: onAgain },
      secondary: { label: t('autoplay.exit'), link: { label: t('autoplay.exit'), ...back } },
    },
  }
}

function Show({ opened, database, ownerId, title, onExit, onAgain }: { opened: Ready; database: SqlDatabase; ownerId: string; title: string; onExit: () => void; onAgain: () => void }) {
  const t = useT()
  const { locale } = useIntl()
  const font = useCardFontControls(database, ownerId)
  const [cards, setCards] = useState<readonly SessionCard[]>(opened.cards)
  const [complete, setComplete] = useState(opened.remainingIds.length === 0)
  const [paused, setPaused] = useState(false)
  const total = opened.cards.length + opened.remainingIds.length

  useEffect(() => {
    if (opened.remainingIds.length === 0) return
    const controller = new AbortController()
    void loadRemainingCards(database, opened.remainingIds, (batch) => setCards((current) => [...current, ...batch]), controller.signal).then(
      () => !controller.signal.aborted && setComplete(true),
      (error: unknown) => log.error('reading the next cards failed', error),
    )
    return () => controller.abort()
  }, [database, opened])

  const onShown = useCallback((card: SessionCard) => void opened.markPlayed(card.cardId).catch((error: unknown) => log.warn('marking a card played failed', error)), [opened])
  const onPassedLast = useCallback(() => void opened.clearPlayed().catch((error: unknown) => log.warn('clearing the played marks failed', error)), [opened])
  const view = useAutoPlay({ cards, total, complete, paused, pauseMs: opened.pauseMs, pauseBetweenCardsMs: opened.pauseBetweenCardsMs, repeat: opened.repeat, speak, startIndex: opened.startIndex, onShown, onPassedLast })
  const card = cards[view.index]

  const exit = () => {
    setPaused(true)
    onExit()
  }
  let content: SessionContent
  if (view.finished) content = finishedContent(t, total, onAgain, { to: '/decks/$deckId', params: { deckId: opened.deck.id } })
  else if (card === undefined) content = { kind: 'loading' }
  else
    content = {
      kind: 'custom',
      node: (
        <AutoPlayCard
            front={card.front}
            back={card.back}
            position={t('study.positionLabel', { current: view.index + 1, total })}
            paused={paused}
            stalled={view.stalled === undefined ? null : t('autoplay.stalled', { language: languageName(card.front.lang, locale) })}
            onToggle={() => setPaused((value) => !value)}
          />
      ),
    }
  const languages = card === undefined ? [] : [card.front.lang, card.back.lang]
  return (
    <CardFontContext value={font.modifierOf}>
      <SessionView
        title={title}
        exitLabel={t('autoplay.exit')}
        onExit={exit}
        end={<CardFontButton languages={languages} modifierOf={font.modifierOf} onChange={font.setModifier} disabled={!font.ready} />}
        progress={view.finished ? 100 : Math.floor((100 * (view.index + 1)) / Math.max(total, 1))}
        progressLabel={t('study.progressBar')}
        content={content}
      />
    </CardFontContext>
  )
}
