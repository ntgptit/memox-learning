import { EyeIcon, EyeOffIcon, Volume2Icon } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCanSpeak } from '@/shared/hooks/use-can-speak'
import { useT } from '@/shared/hooks/use-t'
import { speak } from '@/shared/lib/speech'
import { cn } from '@/shared/lib/utils'
import { ClassTicket, CoverIllustration, ExamPaper, StudyCard, StudyCardDeck, StudyCardFooter, StudyCardHeader, StudyCardReading, StudyCardWord } from '@/shared/ui'

import type { HomeNext, HomeNextCard } from '../domain/home-plan'
import { isDueSoon } from '../domain/next-carousel'

const START_ILLUSTRATION = 15

function PreviewLine({ className }: { className: string }) {
  return <i data-slot="preview-line" aria-hidden="true" className={cn('block h-4 rounded-full bg-object-line', className)} />
}

const stopEvent = (event: SyntheticEvent) => {
  event.stopPropagation()
}

function HeroStudyCard({
  deckName,
  card,
  prompt,
  interactive,
  active,
}: {
  deckName: string
  card: HomeNextCard
  prompt: string
  interactive: boolean
  active: boolean
}) {
  const t = useT()
  const [peekingWord, setPeekingWord] = useState<string | null>(null)
  const [prevActive, setPrevActive] = useState(active)
  if (active !== prevActive) {
    setPrevActive(active)
    if (!active && peekingWord !== null) setPeekingWord(null)
  }
  const peeking = active && peekingWord === card.text
  const canSpeak = useCanSpeak(interactive ? card.lang : undefined)
  const hasMeaning = interactive && card.meaning != null && card.meaning.trim() !== ''
  const hasControls = interactive && (canSpeak || hasMeaning)
  return (
    <StudyCard
      size={interactive ? 'stage' : 'hero'}
      aria-hidden={hasControls ? undefined : true}
      className={interactive ? 'motion-hero-preview' : undefined}
    >
      <StudyCardHeader>
        {interactive ? <StudyCardDeck>{deckName}</StudyCardDeck> : <PreviewLine className="w-1/3" />}
        {hasControls ? (
          <div className="flex shrink-0 items-center gap-1">
            {canSpeak ? (
              <Button
                type="button"
                variant="quiet"
                size="icon-sm"
                aria-label={t('home.hero.speak')}
                onPointerDown={stopEvent}
                onClick={(event) => {
                  event.stopPropagation()
                  speak(card.text, card.lang)
                }}
                className="shrink-0 text-foreground hover:bg-secondary"
              >
                <Volume2Icon aria-hidden="true" className="size-4" />
              </Button>
            ) : null}
            {hasMeaning ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={peeking}
                onPointerDown={stopEvent}
                onClick={(event) => {
                  event.stopPropagation()
                  setPeekingWord((current) => (current === card.text ? null : card.text))
                }}
                className="shrink-0 text-link hover:bg-accent/60 hover:text-link aria-expanded:bg-accent aria-expanded:text-link"
              >
                {peeking ? <EyeOffIcon data-icon="inline-start" aria-hidden="true" /> : <EyeIcon data-icon="inline-start" aria-hidden="true" />}
                {t(peeking ? 'home.hero.peekHide' : 'home.hero.peekShow')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </StudyCardHeader>
      <StudyCardWord lang={card.lang}>{card.text}</StudyCardWord>
      {card.transcription === null || !interactive ? null : <StudyCardReading>{card.transcription}</StudyCardReading>}
      <StudyCardFooter>
        {peeking && hasMeaning ? (
          <span lang={card.meaningLang || undefined} className="line-clamp-2 text-object-foreground type-item">
            {card.meaning}
          </span>
        ) : interactive ? (
          <span className="truncate text-object-muted-foreground">{prompt}</span>
        ) : (
          <PreviewLine className="w-3/5" />
        )}
      </StudyCardFooter>
    </StudyCard>
  )
}

export function HomeNextObject({ next, interactive = false, active = true }: { next: HomeNext; interactive?: boolean; active?: boolean }) {
  const t = useT()
  const { formatDate, locale } = useIntl()
  const [now] = useState(() => new Date())
  const cardSize = interactive ? 'stage' : 'hero'
  switch (next.kind) {
    case 'review':
    case 'learn': {
      const prompt = t(next.kind === 'review' ? 'home.next.review.cardPrompt' : 'home.next.learn.cardPrompt')
      if (next.card === undefined) {
        return (
          <StudyCard size={cardSize} aria-hidden="true" className={interactive ? 'motion-hero-preview' : undefined}>
            <StudyCardHeader>
              <StudyCardDeck>{t(next.kind === 'review' ? 'home.next.review.card' : 'home.next.learn.card')}</StudyCardDeck>
            </StudyCardHeader>
            <StudyCardWord lang="vi">{String(next.count)}</StudyCardWord>
            <StudyCardFooter>{t(next.kind === 'review' ? 'home.next.review.prompt' : 'home.next.learn.prompt', { count: next.count })}</StudyCardFooter>
          </StudyCard>
        )
      }
      return <HeroStudyCard deckName={next.card.deckName} card={next.card} prompt={prompt} interactive={interactive} active={active} />
    }
    case 'resume':
      if (next.card !== undefined) {
        return (
          <HeroStudyCard
            deckName={next.session.deckName ?? t('deck.root.name')}
            card={next.card}
            prompt={t('home.next.resume.cardPrompt', { game: t(`study.step.${next.session.step as 'review'}`) })}
            interactive={interactive}
            active={active}
          />
        )
      }
      return (
        <StudyCard size={cardSize} aria-hidden="true" className={interactive ? 'motion-hero-preview' : undefined}>
          <StudyCardHeader>
            <StudyCardDeck>{next.session.deckName ?? t('deck.root.name')}</StudyCardDeck>
          </StudyCardHeader>
          <StudyCardWord lang="vi">{t('home.next.resume.progress', { percent: next.session.learningPercent })}</StudyCardWord>
          <StudyCardFooter>{t(`study.step.${next.session.step as 'review'}`)}</StudyCardFooter>
        </StudyCard>
      )
    case 'assignment': {
      const { assignment } = next
      return (
        <div aria-hidden="true" className="w-full max-w-md">
          <ClassTicket
            code={assignment.classMark ?? ''}
            name={assignment.className}
            meta={assignment.teacherName ?? ''}
            task={
              <>
                <span className="min-w-0 truncate">
                  {t('home.next.assignment.ticketLead')} <span className="text-object-foreground">{assignment.examTitle}</span>
                </span>
                <Badge variant={isDueSoon(assignment.dueAt, now) ? 'secondary' : 'outline'}>
                  {assignment.dueAt === null
                    ? t('home.next.assignment.anyTime')
                    : t('home.next.assignment.due', { date: formatDate(assignment.dueAt, { weekday: 'long', day: 'numeric', month: 'numeric' }) })}
                </Badge>
              </>
            }
          />
        </div>
      )
    }
    case 'exam': {
      const { attempt } = next
      return (
        <div aria-hidden="true">
          <ExamPaper
            size="md"
            format={attempt.skill === null ? t('home.next.exam.sheetAll') : t(`exam.skill.${attempt.skill}`)}
            heading={attempt.examTitle}
            lang={locale}
            label={t('home.next.exam.title', { title: attempt.examTitle })}
          />
        </div>
      )
    }
    case 'start':
      return (
        <div aria-hidden="true" className="flex justify-center">
          <CoverIllustration illustrationKey={START_ILLUSTRATION} seed="ST-C-HOME-NEXT-START" className="size-76" />
        </div>
      )
  }
}
