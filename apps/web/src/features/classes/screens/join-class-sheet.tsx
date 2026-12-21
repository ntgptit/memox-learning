import { useState } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import type { JoinedClass } from '../data/class-rpc'
import { useJoinClassForm } from '../hooks/use-join-class-form'
import { JoinClassDialog } from '../ui/join-class-dialog'

export interface JoinClassSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onJoined: (joined: JoinedClass) => void
}

export function JoinClassSheet({ open, onOpenChange, onJoined }: JoinClassSheetProps) {
  const t = useT()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const form = useJoinClassForm({
    open,
    onJoined: (joined) => {
      toast.add({ title: t(joined.alreadyMember ? 'class.join.already' : 'class.join.done', { name: joined.name }), type: 'success' })
      onJoined(joined)
    },
  })
  const submit = () => {
    if (pending) return
    setPending(true)
    void form
      .join()
      .then((joined) => {
        if (joined) onOpenChange(false)
      })
      .finally(() => setPending(false))
  }
  return (
    <JoinClassDialog
      open={open}
      onOpenChange={onOpenChange}
      code={form.code}
      onCodeChange={form.setCode}
      missing={form.missing}
      codeError={form.codeError}
      needsName={form.needsName}
      name={form.name}
      onNameChange={form.setName}
      nameError={form.nameError}
      formError={form.formError}
      loadingName={form.loadingName}
      pending={pending}
      onSubmit={submit}
    />
  )
}
