import { ClockIcon, PlayIcon, UsersIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  AppLink,
  BentoGrid,
  BentoGridItem,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  SectionHeading,
  SectionSurface,
  StagePageShell,
} from '@/shared/ui'

import type { ArenaEvent, ArenaJoinOptions, ArenaStandings, ArenaSubmitted } from '../data/exam-arena'
import type { ArenaCertificateData, ArenaPhase, ArenaStatus, PercentileSummary } from '../domain/exam-arena'
import { countdownParts } from '../domain/exam-clock'
import type { ArenaAction } from '../hooks/use-exam-arena'

import { ExamArenaCertificate } from './exam-arena-certificate'
import { ExamArenaStandings } from './exam-arena-standings'
import { BACK_LINK, BackLinkContent, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'

export interface ArenaEligibleAttempt {
  attemptId: string
  submittedAt: string
  totalScore: number | null
  maxScore: number | null
}

export interface ExamArenaViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  events: readonly ArenaEvent[]
  selectedEvent: ArenaEvent | null
  phase: ArenaPhase | null
  standingsStatus: 'idle' | 'loading' | 'error' | 'ready'
  standings: ArenaStandings | null
  summary: PercentileSummary | null
  certificate: ArenaCertificateData | null
  eligibleAttempts: readonly ArenaEligibleAttempt[]
  action: ArenaAction
  failed: boolean
  maxDisplayNameLength?: number
  onSelectEvent: (eventId: string) => void
  onJoin: (options?: ArenaJoinOptions) => Promise<boolean>
  onSubmitAttempt: (attemptId: string) => Promise<ArenaSubmitted | null>
  onRetry: () => void
}

const STATUS_BADGE: Readonly<Record<ArenaStatus, 'accent' | 'success' | 'secondary'>> = {
  scheduled: 'accent',
  live: 'success',
  closed: 'secondary',
}

function formatCountdown(t: ReturnType<typeof useT>, ms: number): string {
  const { days, clock } = countdownParts(ms)
  return days > 0 ? t('exam.arena.countdownDays', { days, clock }) : clock
}

export function ExamArenaView(props: ExamArenaViewProps) {
  const t = useT()
  const switchLabel = useId()
  const { status, events, selectedEvent, phase, standingsStatus, standings, summary, certificate, eligibleAttempts, action, failed } = props
  const [prevEventId, setPrevEventId] = useState<string | null>(selectedEvent?.id ?? null)
  const [publicOptIn, setPublicOptIn] = useState(selectedEvent?.myEntry?.publicOptIn ?? false)
  const [displayName, setDisplayName] = useState(selectedEvent?.myEntry?.displayName ?? '')
  const [attemptId, setAttemptId] = useState<string>(eligibleAttempts[0]?.attemptId ?? '')

  if (prevEventId !== (selectedEvent?.id ?? null)) {
    setPrevEventId(selectedEvent?.id ?? null)
    setPublicOptIn(selectedEvent?.myEntry?.publicOptIn ?? false)
    setDisplayName(selectedEvent?.myEntry?.displayName ?? '')
    setAttemptId('')
  }

  const effectiveAttemptId = eligibleAttempts.some((item) => item.attemptId === attemptId) ? attemptId : (eligibleAttempts[0]?.attemptId ?? '')
  const liveStatus: ArenaStatus = phase?.status ?? selectedEvent?.status ?? 'scheduled'
  const countdownText =
    phase === null
      ? null
      : phase.status === 'scheduled'
        ? t('exam.arena.startsIn', { time: formatCountdown(t, phase.msUntilStart) })
        : phase.status === 'live'
          ? t('exam.arena.endsIn', { time: formatCountdown(t, phase.msUntilEnd) })
          : t('exam.arena.ended')

  return (
    <StagePageShell
      launchState={status}
      ariaBusy={status === 'loading' || undefined}
      tone="exam"
      bandClassName="px-4 pt-3 pb-6 md:px-10 md:pt-7 md:pb-9"
      band={
        <section aria-labelledby="exam-arena-title" className="flex flex-col gap-3">
          <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
            <BackLinkContent label={t('exam.backToExams')} />
          </AppLink>
          <h1 id="exam-arena-title" className="text-balance type-title text-foreground md:type-display">
            {t('exam.arena.title')}
          </h1>
          <p className="max-w-2xl text-pretty type-lead text-muted-foreground">{glueLastWord(t('exam.arena.description'))}</p>
        </section>
      }
      bodyClassName="gap-8 pt-6 md:gap-10 md:pt-8"
    >
      {status === 'loading' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamRowsSkeleton rows={4} label={t('common.loading')} />
        </SectionSurface>
      ) : status === 'error' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamLoadError title="exam.arena.errorTitle" online={props.online} onRetry={props.onRetry} />
        </SectionSurface>
      ) : events.length === 0 ? (
        <SectionSurface className="p-6 md:p-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-HUB-EMPTY']} seed="ST-C-EXAM-ARENA-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.arena.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t('exam.arena.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                {t('exam.backToExams')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : (
        <>
          <section aria-labelledby="arena-events-heading" className="flex min-w-0 flex-col gap-4">
            <SectionHeading id="arena-events-heading" title={t('exam.arena.eventsHeading')} />
            <BentoGrid columns={3} className="md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const active = event.id === selectedEvent?.id
                const eventStatus: ArenaStatus = active && phase !== null ? phase.status : event.status
                return (
                  <BentoGridItem key={event.id}>
                    <Button
                      type="button"
                      variant="outline"
                      aria-pressed={active}
                      onClick={() => props.onSelectEvent(event.id)}
                      className={cn(
                        'flex h-full min-h-0 w-full flex-col items-stretch justify-between gap-2.5 rounded-3xl border bg-surface-raised p-5 text-left whitespace-normal shadow-card-rest transition duration-200 hover:shadow-card-hover',
                        active ? 'border-primary ring-2 ring-ring/30' : 'border-border',
                      )}
                    >
                      <span className="flex w-full flex-wrap items-center justify-between gap-2">
                        <Badge variant={STATUS_BADGE[eventStatus]}>{t(`exam.arena.status.${eventStatus}`)}</Badge>
                        <span className="inline-flex items-center gap-1 type-meta text-muted-foreground tabular-nums">
                          <UsersIcon aria-hidden="true" className="size-4" />
                          {t('exam.arena.participants', { count: event.participantCount })}
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-col gap-1">
                        <span data-free-name="" className="min-w-0 break-keep type-item text-foreground">{event.title}</span>
                        <span data-free-name="" className="min-w-0 break-keep type-meta text-muted-foreground">{event.examTitle}</span>
                      </span>
                    </Button>
                  </BentoGridItem>
                )
              })}
            </BentoGrid>
          </section>

          {selectedEvent === null ? null : (
            <div className="grid items-start gap-8 lg:grid-cols-12">
              <div className="@container flex min-w-0 flex-col gap-4 lg:col-span-5">
                <SectionSurface as="section" aria-labelledby="arena-join-heading" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5 md:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="arena-join-heading" className="type-item text-foreground md:type-heading">
                      {t('exam.arena.joinTitle')}
                    </h2>
                    {countdownText === null ? null : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tint px-3 py-1 type-label text-foreground tabular-nums">
                        <ClockIcon aria-hidden="true" className="size-4" />
                        {countdownText}
                      </span>
                    )}
                  </div>
                  <p className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.arena.joinHint'))}</p>

                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                    <span id={switchLabel} className="text-pretty type-label text-foreground">
                      {glueLastWord(t('exam.arena.publicSwitch'))}
                    </span>
                    <Switch aria-labelledby={switchLabel} checked={publicOptIn} onCheckedChange={setPublicOptIn} disabled={action !== 'idle'} />
                  </div>

                  {publicOptIn ? (
                    <Field>
                      <FieldLabel>{t('exam.arena.displayNameLabel')}</FieldLabel>
                      <Input
                        value={displayName}
                        maxLength={props.maxDisplayNameLength ?? 60}
                        placeholder={t('exam.arena.displayNamePlaceholder')}
                        onChange={(event) => setDisplayName(event.target.value)}
                        disabled={action !== 'idle'}
                      />
                    </Field>
                  ) : null}

                  {failed ? (
                    <Alert variant="destructive">
                      <AlertDescription>{t('exam.arena.actionError')}</AlertDescription>
                    </Alert>
                  ) : null}

                  {liveStatus === 'scheduled' ? (
                    <div className="flex flex-col gap-3">
                      <Button
                        size="lg"
                        disabled={action !== 'idle'}
                        onClick={() => void props.onJoin({ publicOptIn, displayName })}
                      >
                        {selectedEvent.myEntry === null ? t('exam.arena.joinCta') : t('exam.arena.updateDisplayCta')}
                      </Button>
                      <span className="inline-flex items-center gap-1.5 type-meta text-muted-foreground tabular-nums">
                        <ClockIcon aria-hidden="true" className="size-4 shrink-0" />
                        {countdownText ?? t('exam.arena.status.scheduled')}
                      </span>
                    </div>
                  ) : (
                    <ActionGroup>
                      <Button
                        size="lg"
                        disabled={action !== 'idle' || liveStatus === 'closed'}
                        onClick={() => void props.onJoin({ publicOptIn, displayName })}
                      >
                        {selectedEvent.myEntry === null ? t('exam.arena.joinCta') : t('exam.arena.updateDisplayCta')}
                      </Button>
                      <AppLink to="/exams/$examId" params={{ examId: selectedEvent.examId }} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                        <PlayIcon data-icon="inline-start" aria-hidden="true" />
                        {t('exam.arena.takeExamCta')}
                      </AppLink>
                    </ActionGroup>
                  )}
                </SectionSurface>

                {liveStatus === 'live' ? (
                  <SectionSurface as="section" aria-labelledby="arena-submit-heading" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5 md:p-6">
                    <h2 id="arena-submit-heading" className="type-item text-foreground md:type-heading">
                      {t('exam.arena.submitTitle')}
                    </h2>
                    <p className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.arena.submitHint'))}</p>
                    {selectedEvent.myEntry?.submittedAt !== null && selectedEvent.myEntry !== null ? (
                      <p className="text-pretty type-label text-success">{glueLastWord(t('exam.arena.submitDone'))}</p>
                    ) : eligibleAttempts.length === 0 ? (
                      <p className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.arena.submitNoAttempts'))}</p>
                    ) : (
                      <>
                        <Select value={effectiveAttemptId} onValueChange={(value) => value !== null && setAttemptId(value)}>
                          <SelectTrigger aria-label={t('exam.arena.submitSelectLabel')} className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {eligibleAttempts.map((item) => (
                              <SelectItem key={item.attemptId} value={item.attemptId}>
                                {item.submittedAt.slice(0, 10)} · {item.totalScore ?? 0}/{item.maxScore ?? 0}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          disabled={action !== 'idle' || effectiveAttemptId === ''}
                          onClick={() => void props.onSubmitAttempt(effectiveAttemptId)}
                        >
                          {t('exam.arena.submitCta')}
                        </Button>
                      </>
                    )}
                  </SectionSurface>
                ) : null}
              </div>

              <div className="@container flex min-w-0 flex-col gap-4 lg:col-span-7">
                <ExamArenaStandings standingsStatus={standingsStatus} standings={standings} summary={summary} online={props.online} onRetry={props.onRetry} />
                {certificate === null ? null : <ExamArenaCertificate certificate={certificate} />}
              </div>
            </div>
          )}
        </>
      )}
    </StagePageShell>
  )
}
