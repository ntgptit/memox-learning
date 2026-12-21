import { useState } from 'react'

import { useClassNameForm } from '../hooks/use-class-name-form'
import { ClassNameDialog } from '../ui/class-name-dialog'

export interface ClassNameSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'rename'
  initialName: string
  initialIllustrationKey: number | null
  classId?: string
  onSave: (name: string, illustrationKey: number | null) => Promise<void>
}

export function ClassNameSheet({ open, onOpenChange, mode, initialName, initialIllustrationKey, classId, onSave }: ClassNameSheetProps) {
  const form = useClassNameForm({ open, initialName, initialIllustrationKey, onSubmit: onSave })
  const [pending, setPending] = useState(false)
  const submit = () => {
    if (pending) return
    setPending(true)
    void form
      .save()
      .then((saved) => {
        if (saved) onOpenChange(false)
      })
      .finally(() => setPending(false))
  }
  return <ClassNameDialog open={open} onOpenChange={onOpenChange} mode={mode} name={form.name} onNameChange={form.setName} illustration={{ value: form.illustrationKey, onChange: form.setIllustrationKey, ...(classId === undefined ? {} : { seed: classId }) }} error={form.error} pending={pending} onSubmit={submit} />
}
