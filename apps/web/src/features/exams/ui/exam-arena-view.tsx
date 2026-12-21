import { ChevronLeftIcon, ClockIcon, PlayIcon, TrophyIcon, UsersIcon } from 'lucide-react'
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
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink } from '@/shared/ui'

import type { ArenaEvent, ArenaJoinOptions, ArenaStandings, ArenaSubmitted } from '../data/exam-arena'
import type { ArenaCertificateData, ArenaPhase, ArenaStatus, PercentileSummary } from '../domain/exam-arena'
import { countdownParts } from '../domain/exam-clock'
import type { ArenaAction } from '../hooks/use-exam-arena'

import { ExamArenaCertificate } from './exam-arena-certificate'
import { ExamArenaStandings } from './exam-arena-standings'
import { EXAM_BENTO_CARD, EXAM_PAGE_SHELL, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'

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
    <div data-launch-state={status} className={EXAM_PAGE_SHELL}>
      <div className={EXAM_STAGE_COLUMN}>
        <section aria-labelledby="exam-arena-title" data-part="band" className={EXAM_STAGE_BAND}>
          <div className="flex flex-col gap-3 px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-9">
            <div className="flex items-center gap-2">
              <AppLink to="/exams" aria-label={t('exam.backToExams')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
                <ChevronLeftIcon aria-hidden="true" />
              </AppLink>
              <h1 id="exam-arena-title" className="type-title text-foreground md:type-display">
                {t('exam.arena.title')}
              </h1>
            </div>
            <p className="max-w-2xl type-lead text-muted-foreground">{t('exam.arena.description')}</p>
          </div>
        </section>
      </div>

      <main className="mx-auto flex w-full max-w-312 flex-col gap-8 px-4 pt-6 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <ExamFramedRowsSkeleton count={4} label={t('common.loading')} />
        ) : status === 'error' ? (
          <ExamLoadError title="exam.arena.errorTitle" online={props.online} onRetry={props.onRetry} />
        ) : events.length === 0 ? (
          <div className={EXAM_BENTO_CARD}>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <TrophyIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.arena.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.arena.emptyBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                  {t('exam.backToExams')}
                </AppLink>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <>
            <section aria-labelledby="arena-events-heading" className="flex flex-col gap-3">
              <h2 id="arena-events-heading" className="type-heading text-foreground">
                {t('exam.arena.eventsHeading')}
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => {
                  const active = event.id === selectedEvent?.id
                  const eventStatus: ArenaStatus = active && phase !== null ? phase.status : event.status
                  return (
                    <Button
                      key={event.id}
                      type="button"
                      variant="outline"
                      aria-pressed={active}
                      onClick={() => props.onSelectEvent(event.id)}
                      className={cn(
                        'flex h-auto flex-col items-stretch gap-2 rounded-3xl border bg-surface-raised p-5 text-left whitespace-normal shadow-card-rest transition duration-200 hover:shadow-card-hover',
                        active ? 'border-primary ring-2 ring-ring/30' : 'border-border',
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <Badge variant={STATUS_BADGE[eventStatus]}>{t(`exam.arena.status.${eventStatus}`)}</Badge>
                        <span className="inline-flex items-center gap-1 type-meta text-muted-foreground tabular-nums">
                          <UsersIcon aria-hidden="true" className="size-4" />
                          {t('exam.arena.participants', { count: event.participantCount })}
                        </span>
                      </span>
                      <span className="type-item text-foreground">{event.title}</span>
                      <span className="type-meta text-muted-foreground">{event.examTitle}</span>
                    </Button>
                  )
                })}
              </div>
            </section>

            {selectedEvent === null ? null : (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-6 lg:col-span-5">
                  <section aria-labelledby="arena-join-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 id="arena-join-heading" className="type-heading text-foreground">
                        {t('exam.arena.joinTitle')}
                      </h2>
                      {countdownText === null ? null : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tint px-3 py-1 type-label text-foreground tabular-nums">
                          <ClockIcon aria-hidden="true" className="size-4" />
                          {countdownText}
                        </span>
                      )}
                    </div>
                    <p className="type-meta text-muted-foreground">{t('exam.arena.joinHint')}</p>

                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                      <span id={switchLabel} className="type-label text-foreground">
                        {t('exam.arena.publicSwitch')}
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

                    <ActionGroup>
                      <Button
                        size="lg"
                        disabled={action !== 'idle' || liveStatus === 'closed'}
                        onClick={() => void props.onJoin({ publicOptIn, displayName })}
                      >
                        {selectedEvent.myEntry === null ? t('exam.arena.joinCta') : t('exam.arena.updateDisplayCta')}
                      </Button>
                      {liveStatus === 'scheduled' ? (
                        <span className="inline-flex items-center gap-1.5 type-meta text-muted-foreground tabular-nums">
                          <ClockIcon aria-hidden="true" className="size-4" />
                          {countdownText ?? t('exam.arena.status.scheduled')}
                        </span>
                      ) : (
                        <AppLink to="/exams/$examId" params={{ examId: selectedEvent.examId }} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                          <PlayIcon data-icon="inline-start" aria-hidden="true" />
                          {t('exam.arena.takeExamCta')}
                        </AppLink>
                      )}
                    </ActionGroup>
                  </section>

                  {liveStatus === 'live' ? (
                    <section aria-labelledby="arena-submit-heading" className={cn(EXAM_BENTO_CARD, 'flex flex-col gap-4')}>
                      <h2 id="arena-submit-heading" className="type-heading text-foreground">
                        {t('exam.arena.submitTitle')}
                      </h2>
                      <p className="type-meta text-muted-foreground">{t('exam.arena.submitHint')}</p>
                      {selectedEvent.myEntry?.submittedAt !== null && selectedEvent.myEntry !== null ? (
                        <p className="type-label text-success">{t('exam.arena.submitDone')}</p>
                      ) : eligibleAttempts.length === 0 ? (
                        <p className="type-meta text-muted-foreground">{t('exam.arena.submitNoAttempts')}</p>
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
                    </section>
                  ) : null}
                </div>

                <div className="flex flex-col gap-6 lg:col-span-7">
                  <ExamArenaStandings standingsStatus={standingsStatus} standings={standings} summary={summary} online={props.online} onRetry={props.onRetry} />
                  {certificate === null ? null : <ExamArenaCertificate certificate={certificate} />}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
