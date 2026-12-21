import type { ReactNode } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import type { EmptyStateWithIllustration } from '@/shared/ui'

import { FillGame, type FillGameProps } from './fill-game'
import { GuessGame, type GuessGameProps } from './guess-game'
import { MatchGame, type MatchGameProps } from './match-game'
import { RecallGame, type RecallGameProps } from './recall-game'
import { ReviewStep, type ReviewStepProps } from './review-step'
import { SessionBentoCard } from './session-blocks'
import { SessionComplete, type SessionCompleteProps } from './session-complete'
import { SessionFrame, type SessionFrameProps } from './session-frame'
import { SessionEmpty, SessionError, SessionLoading, type SessionStateAction, type SessionStateLink } from './session-states'
import { SpeakingContext } from './use-speaking'

export type SessionGame =
  | ({ game: 'review' } & ReviewStepProps)
  | ({ game: 'match' } & MatchGameProps)
  | ({ game: 'guess' } & GuessGameProps)
  | ({ game: 'recall' } & RecallGameProps)
  | ({ game: 'fill' } & FillGameProps)

export type SessionContent =
  | { kind: 'loading' }
  | { kind: 'elsewhere'; title: string; body: string; actionLabel: string; onTakeOver: () => void; back: SessionStateLink }
  | { kind: 'empty'; title: string; body: string; emptyState?: EmptyStateWithIllustration; action: SessionStateAction }
  | { kind: 'error'; body: string; action: SessionStateLink }
  | { kind: 'complete'; complete: SessionCompleteProps }
  | { kind: 'game'; key: string; game: SessionGame }
  | { kind: 'custom'; node: ReactNode }

export interface SessionViewProps extends Omit<SessionFrameProps, 'children'> {
  content: SessionContent
  saveFailed?: boolean
  speaking?: boolean
}

function Game({ game }: { game: SessionGame }) {
  switch (game.game) {
    case 'review':
      return <ReviewStep {...game} />
    case 'match':
      return <MatchGame {...game} />
    case 'guess':
      return <GuessGame {...game} />
    case 'recall':
      return <RecallGame {...game} />
    case 'fill':
      return <FillGame {...game} />
  }
}

function Content({ content }: { content: SessionContent }) {
  switch (content.kind) {
    case 'loading':
      return <SessionLoading />
    case 'elsewhere':
      return (
        <SessionBentoCard className="flex w-full max-w-155 flex-col items-center gap-5 text-center md:p-8">
          <div className="flex flex-col gap-2">
            <h2 className="type-heading text-foreground">{content.title}</h2>
            <p className="text-muted-foreground type-body">{content.body}</p>
          </div>
          <Button size="lg" onClick={content.onTakeOver}>
            {content.actionLabel}
          </Button>
        </SessionBentoCard>
      )
    case 'empty':
      return <SessionEmpty {...content} />
    case 'error':
      return <SessionError body={content.body} action={content.action} />
    case 'complete':
      return <SessionComplete {...content.complete} />
    case 'game':
      return <Game key={content.key} game={content.game} />
    case 'custom':
      return content.node
  }
}

export function SessionView({ content, saveFailed = false, speaking = false, ...frame }: SessionViewProps) {
  const t = useT()
  return (
    <SessionFrame {...frame}>
      {saveFailed ? (
        <Alert variant="destructive" className="max-w-155">
          <AlertDescription>{t('study.session.saveFailed')}</AlertDescription>
        </Alert>
      ) : null}
      <SpeakingContext value={speaking}>
        <Content content={content} />
      </SpeakingContext>
    </SessionFrame>
  )
}
