import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'

const NOTE_MAX_LENGTH = 1000

export interface ExamNoteDialogProps {
  number: number | null
  initial: string
  onOpenChange: (open: boolean) => void
  onSave: (note: string) => Promise<void>
}

function NoteForm({ number, initial, onSave, onDone }: { number: number; initial: string; onSave: (note: string) => Promise<void>; onDone: () => void }) {
  const t = useT()
  const [note, setNote] = useState(initial)
  const [pending, setPending] = useState(false)
  const save = () => {
    setPending(true)
    onSave(note)
      .then(onDone, () => undefined)
      .finally(() => setPending(false))
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('exam.note.title', { number })}</DialogTitle>
        <DialogDescription>{t('exam.note.description')}</DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="exam-note">{t('exam.note.label')}</FieldLabel>
        <Textarea id="exam-note" value={note} maxLength={NOTE_MAX_LENGTH} onChange={(event) => setNote(event.target.value)} disabled={pending} autoFocus />
        <FieldDescription>{t('exam.note.count', { count: note.length, max: NOTE_MAX_LENGTH })}</FieldDescription>
      </Field>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
        <Button onClick={save} disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : null}
          {t('exam.note.save')}
        </Button>
      </DialogFooter>
    </>
  )
}

export function ExamNoteDialog({ number, initial, onOpenChange, onSave }: ExamNoteDialogProps) {
  const t = useT()
  return (
    <Dialog open={number !== null} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        {number === null ? null : <NoteForm key={number} number={number} initial={initial} onSave={onSave} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
