import { ClockIcon, RefreshCwIcon, Volume2Icon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ClassTicket, ExamPaper, StoryBook, StudyCard, StudyCardDeck, StudyCardFooter, StudyCardHeader, StudyCardReading, StudyCardWord } from '@/shared/ui'

import { AUTH_PILLARS } from './auth-pillar-icons'
import trainTicket from './assets/train-ticket.png'

const SAMPLE_CLASSMATES = ['H', 'T', 'N', 'Q'] as const

const PIN_PLACE = {
  vocab: 'left-89 top-122',
  exam: 'left-12 top-1',
  story: 'left-97 top-63.5',
  class: 'left-10 top-158.5',
} as const
const PIN_PART = { exam: 'pin', story: 'pin-2', vocab: 'pin-3', class: 'pin-4' } as const
const DESK = 'authbox/authl/deskbox/desk'

export function AuthDesk() {
  const t = useT()
  const { locale } = useIntl()
  return (
    <div data-part={DESK} aria-hidden="true" className="relative h-141.5 w-127.5 shrink-0">
      <div data-part={`${DESK}/stage`} className="absolute top-0 left-0 h-166 w-150 origin-top-left scale-85">
        <div data-part={`${DESK}/ep`} className="absolute top-9 left-4.5 -rotate-5">
          <ExamPaper
            size="md"
            format={t('auth.showcase.exam.mode')}
            heading={t('auth.showcase.exam.title')}
            lang={locale}
            label={t('auth.showcase.exam.label')}
          />
        </div>
        <div data-part={`${DESK}/bkw`} className="absolute top-2 left-103 rotate-6">
          <StoryBook title={t('auth.showcase.story.title')} titleLang="ko" level={t('auth.showcase.story.level')} image={trainTicket} imageStyle="inset" />
        </div>
        <div data-part={`${DESK}/fc`} className="absolute top-72.5 left-81.5 -rotate-3">
          <StudyCard size="small" stacked={false}>
            <StudyCardHeader>
              <StudyCardDeck>{t('auth.showcase.card.deck')}</StudyCardDeck>
              <span className="grid size-8.5 place-items-center rounded-full bg-accent text-accent-foreground">
                <Volume2Icon className="size-4.5" />
              </span>
            </StudyCardHeader>
            <StudyCardWord lang="ko">{t('auth.showcase.card.word')}</StudyCardWord>
            <StudyCardReading>{t('auth.showcase.card.pronunciation')}</StudyCardReading>
            <StudyCardFooter>
              <span className="truncate text-object-muted-foreground">{t('auth.showcase.card.prompt')}</span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-link type-label">
                <RefreshCwIcon aria-hidden="true" className="size-4" />
                {t('auth.showcase.card.flip')}
              </span>
            </StudyCardFooter>
          </StudyCard>
        </div>
        <div data-part={`${DESK}/tk`} className="absolute top-93 left-5.5 w-70 rotate-2">
          <ClassTicket
            code={t('auth.showcase.ticket.mark')}
            name={t('auth.showcase.ticket.name')}
            meta={t('auth.showcase.ticket.teacher')}
            ground="muted"
            people={
              <AvatarGroup>
                {SAMPLE_CLASSMATES.map((initial) => (
                  <Avatar key={initial}>
                    <AvatarFallback>{initial}</AvatarFallback>
                  </Avatar>
                ))}
                <AvatarGroupCount>{t('auth.showcase.ticket.more')}</AvatarGroupCount>
              </AvatarGroup>
            }
            task={
              <>
                <span>
                  {t('auth.showcase.ticket.lead')} <b className="text-object-foreground">{t('auth.showcase.ticket.assignment')}</b>
                </span>
                <Badge variant="secondary">
                  <ClockIcon data-icon="inline-start" />
                  {t('auth.showcase.ticket.due')}
                </Badge>
              </>
            }
          />
        </div>
        {AUTH_PILLARS.map((pillar) => (
          <Badge key={pillar.id} variant={pillar.id} data-part={`${DESK}/${PIN_PART[pillar.id]}`} className={cn('absolute', PIN_PLACE[pillar.id])}>
            <pillar.icon data-icon="inline-start" />
            {t(pillar.label)}
          </Badge>
        ))}
      </div>
    </div>
  )
}
