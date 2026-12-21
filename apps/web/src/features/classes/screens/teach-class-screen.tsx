import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import type { ClassAssignment } from '../data/assignment-rpc'
import { ClassError, getClass, listClassMembers, renameClassWithIllustration, type TeachingClass } from '../data/class-rpc'
import { classMark } from '../domain/class-mark'
import { groupJoinCode, initialsOf } from '../domain/class-format'
import { dueOf } from '../domain/my-classes-page'
import { useClassAssignments } from '../hooks/use-my-assignments'
import type { AssignableExam } from '../ui/assign-exam-types'
import { TeachClassView, type TeachAssignmentRow } from '../ui/teach-class-view'

import { AssignExamFlow } from './assign-exam-flow'
import { ClassNameSheet } from './class-name-sheet'
import { InviteLinksFlow } from './invite-links-flow'
import { useTeachClassActions } from './use-teach-class-actions'

async function readClass(client: SupabaseClient, classId: string): Promise<TeachingClass | null> {
  try {
    return await getClass(client, classId)
  } catch (error: unknown) {
    if (error instanceof ClassError && (error.kind === 'not-allowed' || error.kind === 'no-class')) return null
    throw error
  }
}

function assignmentRow(item: ClassAssignment, now: Date): TeachAssignmentRow {
  const kind = item.status === 'revoked' ? 'revoked' : item.status === 'scheduled' ? 'scheduled' : item.status === 'closed' ? 'closed' : 'open'
  return { id: item.id, title: item.examTitle ?? '', kind, due: dueOf(item, now), done: item.doneCount, pending: item.pendingCount, left: Math.max(0, item.assignedCount - item.doneCount) }
}

export interface TeachClassScreenProps {
  classId: string
  readExams: () => Promise<AssignableExam[]>
}

export function TeachClassScreen({ classId, readExams }: TeachClassScreenProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const online = useOnlineStatus()
  const [now] = useState(() => new Date())
  const readKlass = useCallback((client: SupabaseClient) => readClass(client, classId), [classId])
  const klass = useServerRead(readKlass, 'the class')
  const readMembers = useCallback((client: SupabaseClient) => listClassMembers(client, classId), [classId])
  const members = useServerRead(readMembers, 'the class members')
  const assignments = useClassAssignments(classId)
  const [sheet, setSheet] = useState<'invite' | 'assign' | 'rename' | null>(null)

  const value = klass.state.status === 'ready' ? klass.state.value : null
  const actions = useTeachClassActions(classId, value, { klass: klass.reload, members: members.reload })
  const memberRows = useMemo(
    () =>
      members.state.status === 'ready'
        ? members.state.value.map((member) => ({ userId: member.userId, name: member.displayName ?? t('class.detail.noName'), initials: initialsOf(member.displayName), joinedOn: formatDate(member.joinedAt, { day: 'numeric', month: 'numeric' }) }))
        : [],
    [members.state, t, formatDate],
  )
  const assignmentRows = useMemo(() => (assignments.state.status === 'ready' ? assignments.state.value.map((item) => assignmentRow(item, now)) : []), [assignments.state, now])

  const status = klass.state.status === 'error' ? (online ? 'error' : 'offline') : klass.state.status === 'loading' ? 'loading' : value === null ? 'notFound' : 'ready'
  useFrameTitle(value?.name)
  const rename = async (name: string, illustrationKey: number | null) => {
    const client = getSupabaseClient()
    if (client === null) throw new Error('no client')
    try {
      await renameClassWithIllustration(client, classId, name, illustrationKey, value?.illustrationKey ?? null)
    } finally {
      klass.reload()
    }
  }

  return (
    <TeachClassView
      classId={classId}
      status={status}
      onRetry={klass.reload}
      name={value?.name ?? ''}
      mark={classMark(value?.name ?? '')}
      illustration={{ key: value?.illustrationKey ?? null, seed: classId }}
      studentCount={value?.studentCount ?? 0}
      code={groupJoinCode(value?.joinCode ?? '')}
      codeEnabled={value?.joinCodeEnabled ?? false}
      archived={value?.archivedAt !== null && value?.archivedAt !== undefined}
      canManage={value?.canManage ?? false}
      copied={actions.copied}
      onCopy={actions.copy}
      assignments={{ status: assignments.state.status, rows: assignmentRows, onRetry: assignments.reload }}
      members={{ status: members.state.status, rows: memberRows, onRetry: members.reload }}
      showList={value?.showStudentList ?? false}
      onShowListChange={actions.showList}
      onAssign={() => setSheet('assign')}
      onInvite={() => setSheet('invite')}
      onRename={() => setSheet('rename')}
      onToggleCode={actions.toggleCode}
      onUnarchive={actions.unarchive}
      confirm={actions.confirm}
      sheets={
        <>
          <InviteLinksFlow classId={classId} open={sheet === 'invite'} onOpenChange={(open) => setSheet(open ? 'invite' : null)} />
          <AssignExamFlow
            classId={classId}
            open={sheet === 'assign'}
            onOpenChange={(open) => setSheet(open ? 'assign' : null)}
            readExams={readExams}
            members={memberRows}
            onGiven={assignments.reload}
          />
          <ClassNameSheet open={sheet === 'rename'} onOpenChange={(open) => setSheet(open ? 'rename' : null)} mode="rename" initialName={value?.name ?? ''} initialIllustrationKey={value?.illustrationKey ?? null} classId={classId} onSave={rename} />
        </>
      }
    />
  )
}
