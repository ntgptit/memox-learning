import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useClipboard } from '@/shared/hooks/use-clipboard'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { ClassError, removeClassMember, rotateJoinCode, setClassArchived, setJoinCodeEnabled, setShowStudentList, type TeachingClass } from '../data/class-rpc'
import type { TeachConfirm } from '../ui/teach-class-view'

export function useTeachClassActions(classId: string, klass: TeachingClass | null, reload: { klass: () => void; members: () => void }) {
  const t = useT()
  const toast = useToast()
  const clipboard = useClipboard()
  const [confirm, setConfirm] = useState<TeachConfirm | null>(null)
  const [pending, setPending] = useState(false)

  const failed = (error: unknown) => {
    const kind = error instanceof ClassError ? error.kind : 'unknown'
    toast.add({ title: t(kind === 'archived' ? 'class.save.archived' : kind === 'not-allowed' ? 'class.save.notAllowed' : 'class.save.failed'), type: 'error', priority: 'high' })
  }

  const run = (change: (client: NonNullable<ReturnType<typeof getSupabaseClient>>) => Promise<unknown>, done?: string, after: () => void = reload.klass) => {
    const client = getSupabaseClient()
    if (client === null || pending) return Promise.resolve()
    setPending(true)
    return change(client)
      .then(() => {
        if (done !== undefined) toast.add({ title: done, type: 'success' })
        after()
      }, failed)
      .finally(() => setPending(false))
  }

  const copy = async () => {
    if (klass === null) return
    const done = await clipboard.copy(klass.joinCode)
    if (!done) toast.add({ title: t('class.detail.copyFailed'), type: 'error' })
  }

  const confirmNow = () => {
    if (confirm === null) return
    const close = () => setConfirm(null)
    if (confirm.kind === 'rotate') void run((client) => rotateJoinCode(client, classId), t('class.rotate.done')).then(close)
    else if (confirm.kind === 'archive') void run((client) => setClassArchived(client, classId, true)).then(close)
    else void run((client) => removeClassMember(client, classId, confirm.userId), t('class.member.removed'), reload.members).then(close)
  }

  return {
    copied: clipboard.isCopied,
    copy: () => void copy(),
    showList: (show: boolean) => void run((client) => setShowStudentList(client, classId, show), t(show ? 'class.detail.listShown' : 'class.detail.listHidden')),
    toggleCode: () => void run((client) => setJoinCodeEnabled(client, classId, !(klass?.joinCodeEnabled ?? true))),
    unarchive: () => void run((client) => setClassArchived(client, classId, false)),
    confirm: { value: confirm, onChange: setConfirm, onConfirm: confirmNow, pending },
  }
}
