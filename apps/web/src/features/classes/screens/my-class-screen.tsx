import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { leaveClass, listClassRoster } from '../data/class-rpc'
import { classMark } from '../domain/class-mark'
import { assignmentSummaryOf, classAssignmentsOf, classmateStripOf } from '../domain/my-class-page'
import { dueOf } from '../domain/my-classes-page'
import { useMyAssignments } from '../hooks/use-my-assignments'
import { useMyClasses } from '../hooks/use-my-classes'
import { MyClassView, type ClassmatesState, type MyClassRowItem } from '../ui/my-class-view'

const NO_SUMMARY = { total: 0, todo: 0, next: null }

export function MyClassScreen({ classId, onLeft }: { classId: string; onLeft: () => void }) {
  const t = useT()
  const toast = useToast()
  const { formatDate } = useIntl()
  const online = useOnlineStatus()
  const classes = useMyClasses()
  const assignments = useMyAssignments()
  const [now] = useState(() => new Date())
  const [leaving, setLeaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const klass = classes.state.status === 'ready' ? (classes.state.value.find((item) => item.id === classId) ?? null) : undefined
  const showMates = klass?.showStudentList === true
  const readRoster = useCallback((client: SupabaseClient) => listClassRoster(client, classId), [classId])
  const roster = useServerRead(readRoster, 'the class roster', showMates)

  const { rows, summary } = useMemo(() => {
    if (assignments.state.status !== 'ready') return { rows: [] as MyClassRowItem[], summary: NO_SUMMARY }
    const ordered = classAssignmentsOf(classId, assignments.state.value)
    return {
      rows: ordered.map(({ item, end }) => ({
        id: item.id,
        examId: item.examId,
        title: item.examTitle ?? '',
        mode: item.mode,
        end,
        due: dueOf(item, now),
        attemptsLeft: item.attemptsLeft,
        score: item.score === null ? null : `${item.score.totalScore}/${item.score.maxScore}`,
        policy: item.gradingPolicy,
      })),
      summary: assignmentSummaryOf(ordered, now),
    }
  }, [assignments.state, classId, now])

  const mates: ClassmatesState = !showMates
    ? { status: 'hidden' }
    : roster.state.status === 'ready'
      ? { status: 'ready', strip: classmateStripOf(roster.state.value), names: roster.state.value.map((mate) => mate.displayName ?? '?') }
      : roster.state.status === 'error'
        ? { status: 'error', onRetry: roster.reload }
        : { status: 'loading' }

  const failed = classes.state.status === 'error' || assignments.state.status === 'error'
  const status = failed ? (online ? 'error' : 'offline') : klass === undefined || assignments.state.status !== 'ready' ? 'loading' : klass === null || klass.archivedAt !== null ? 'notFound' : 'ready'

  const leave = () => {
    const client = getSupabaseClient()
    if (client === null || leaving) return
    setLeaving(true)
    leaveClass(client, classId)
      .then(() => {
        setConfirm(false)
        toast.add({ title: t('class.mine.left'), type: 'success' })
        onLeft()
      })
      .catch(() => toast.add({ title: t('class.mine.leaveFailed'), type: 'error', priority: 'high' }))
      .finally(() => setLeaving(false))
  }

  const name = klass?.name ?? ''
  useFrameTitle(name)
  return (
    <MyClassView
      status={status}
      onRetry={() => {
        classes.reload()
        assignments.reload()
      }}
      name={name}
      mark={classMark(name)}
      illustration={{ key: klass?.illustrationKey ?? null, seed: classId }}
      teacher={klass?.teacherName ?? null}
      joinedOn={klass === null || klass === undefined ? '' : formatDate(klass.joinedAt, { day: 'numeric', month: 'numeric' })}
      rows={rows}
      summary={summary}
      mates={mates}
      leave={{ open: confirm, onOpenChange: setConfirm, onConfirm: leave, pending: leaving }}
    />
  )
}
