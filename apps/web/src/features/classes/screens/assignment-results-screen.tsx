import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { listAssignmentResults, type AssignmentResults, type LearnerResult } from '../data/assignment-rpc'
import { ClassError, getClass, listClassMembers } from '../data/class-rpc'
import { assignmentInsightsOf } from '../domain/assignment-insights'
import { initialsOf } from '../domain/class-format'
import { dueOf } from '../domain/my-classes-page'
import { AssignmentResultsView, type ResultFilter, type ResultRow } from '../ui/assignment-results-view'
import { DecideAttemptSheet } from '../ui/decide-attempt-sheet'
import { EditTargetsSheet } from '../ui/edit-targets-sheet'

import { useAssignmentActions } from './use-assignment-actions'

async function readResults(client: SupabaseClient, assignmentId: string): Promise<AssignmentResults | null> {
  try {
    return await listAssignmentResults(client, assignmentId)
  } catch (error: unknown) {
    if (error instanceof ClassError && (error.kind === 'not-allowed' || error.kind === 'no-class')) return null
    throw error
  }
}

const score = (value: { totalScore: number; maxScore: number } | null) => (value === null ? null : `${value.totalScore} / ${value.maxScore}`)

function rowOf(learner: LearnerResult, unnamed: string): ResultRow {
  return {
    userId: learner.userId,
    name: learner.displayName ?? unnamed,
    initials: initialsOf(learner.displayName),
    inClass: learner.inClass,
    status: learner.status,
    attempts: learner.attempts.length,
    pendingCount: learner.pendingCount,
    submittedAt: learner.attempts.find((attempt) => attempt.id === learner.score?.attemptId)?.submittedAt ?? null,
    late: learner.score?.late ?? false,
    score: score(learner.score),
  }
}

const waiting = (learner: LearnerResult) => learner.attempts.findLast((attempt) => attempt.outcome === 'pending_verification') ?? null

export function AssignmentResultsScreen({ classId, assignmentId }: { classId: string; assignmentId: string }) {
  const t = useT()
  const online = useOnlineStatus()
  const [now] = useState(() => new Date())
  const read = useCallback((client: SupabaseClient) => readResults(client, assignmentId), [assignmentId])
  const results = useServerRead(read, 'the assignment results')
  const readKlass = useCallback((client: SupabaseClient) => getClass(client, classId), [classId])
  const klass = useServerRead(readKlass, 'the class')
  const [targetsOpen, setTargetsOpen] = useState(false)
  const readMembers = useCallback((client: SupabaseClient) => listClassMembers(client, classId), [classId])
  const members = useServerRead(readMembers, 'the class members', targetsOpen)
  const [filter, setFilter] = useState<ResultFilter>('all')
  const [deciding, setDeciding] = useState<string | null>(null)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const actions = useAssignmentActions(assignmentId, results.reload)

  const value = results.state.status === 'ready' ? results.state.value : null
  const learners = useMemo(() => value?.learners ?? [], [value])
  const stats = useMemo(
    () => ({
      done: learners.filter((learner) => learner.status === 'done').length,
      pending: learners.filter((learner) => learner.pendingCount > 0).length,
      notStarted: learners.filter((learner) => learner.status === 'not_started').length,
      total: learners.length,
    }),
    [learners],
  )
  const insights = useMemo(
    () =>
      assignmentInsightsOf(
        stats.done,
        stats.total,
        learners
          .filter((learner) => learner.score !== null)
          .map((learner) => ({ total: learner.score!.totalScore, max: learner.score!.maxScore })),
      ),
    [learners, stats.done, stats.total],
  )
  const rows = useMemo(
    () =>
      learners
        .filter((learner) => (filter === 'all' ? true : filter === 'pending' ? learner.pendingCount > 0 : learner.status === filter))
        .map((learner) => rowOf(learner, t('class.detail.noName'))),
    [learners, filter, t],
  )
  const decidingLearner = learners.find((learner) => learner.userId === deciding) ?? null
  const attempt = decidingLearner === null ? null : waiting(decidingLearner)

  const status = results.state.status === 'error' ? (online ? 'error' : 'offline') : results.state.status === 'loading' ? 'loading' : value === null ? 'notFound' : 'ready'
  const openTargets = () => {
    const assignment = value?.assignment
    setChosen(new Set(assignment?.scope === 'targets' ? assignment.targetUserIds : learners.filter((learner) => learner.inClass).map((learner) => learner.userId)))
    actions.clearTargetsError()
    setTargetsOpen(true)
  }

  return (
    <AssignmentResultsView
      status={status}
      onRetry={results.reload}
      classId={classId}
      className={klass.state.status === 'ready' ? klass.state.value.name : t('class.teach.title')}
      title={value?.assignment.examTitle ?? ''}
      mode={value?.assignment.mode ?? 'practice'}
      due={value === null ? { kind: 'none' } : dueOf(value.assignment, now)}
      policy={value?.assignment.gradingPolicy ?? 'highest'}
      revoked={value?.assignment.status === 'revoked'}
      stats={stats}
      insights={insights}
      filter={filter}
      onFilterChange={setFilter}
      rows={rows}
      onDecide={setDeciding}
      onPolicy={actions.policy}
      onTargets={openTargets}
      revoke={{ open: revokeOpen, onOpenChange: setRevokeOpen, onConfirm: () => void actions.revoke().then((done) => done && setRevokeOpen(false)), pending: actions.revoking }}
      sheets={
        <>
          <DecideAttemptSheet
            open={attempt !== null}
            onOpenChange={(open) => !open && setDeciding(null)}
            name={decidingLearner?.displayName ?? ''}
            note={attempt?.note ?? null}
            receivedAt={attempt?.receivedAt ?? null}
            score={attempt === null || attempt.totalScore === null || attempt.maxScore === null ? null : `${attempt.totalScore} / ${attempt.maxScore}`}
            pending={actions.deciding}
            onDecide={(decision) => attempt !== null && void actions.decide(attempt.id, decision).then((done) => done && setDeciding(null))}
          />
          <EditTargetsSheet
            open={targetsOpen}
            onOpenChange={setTargetsOpen}
            status={members.state.status}
            onRetry={members.reload}
            members={members.state.status === 'ready' ? members.state.value.map((member) => ({ userId: member.userId, name: member.displayName ?? t('class.detail.noName') })) : []}
            chosen={chosen}
            onChosenChange={setChosen}
            error={actions.targetsError}
            pending={actions.savingTargets}
            onSave={() => void actions.saveTargets([...chosen]).then((done) => done && setTargetsOpen(false))}
          />
        </>
      }
    />
  )
}
