import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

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
      <ResponsiveOverlayHeader>
        <ResponsiveOverlayTitle>{t('exam.note.title', { number })}</ResponsiveOverlayTitle>
        <ResponsiveOverlayDescription>{t('exam.note.description')}</ResponsiveOverlayDescription>
      </ResponsiveOverlayHeader>
      <ResponsiveOverlayBody>
        <Field>
          <FieldLabel htmlFor="exam-note">{t('exam.note.label')}</FieldLabel>
          <Textarea id="exam-note" value={note} maxLength={NOTE_MAX_LENGTH} onChange={(event) => setNote(event.target.value)} disabled={pending} autoFocus />
          <FieldDescription>{t('exam.note.count', { count: note.length, max: NOTE_MAX_LENGTH })}</FieldDescription>
        </Field>
      </ResponsiveOverlayBody>
      <ResponsiveOverlayFooter>
        <ActionGroup className="sm:justify-end">
          <ResponsiveOverlayClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
          <Button onClick={save} disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('exam.note.save')}
          </Button>
        </ActionGroup>
      </ResponsiveOverlayFooter>
    </>
  )
}

export function ExamNoteDialog({ number, initial, onOpenChange, onSave }: ExamNoteDialogProps) {
  const t = useT()
  return (
    <ResponsiveOverlay open={number !== null} onOpenChange={onOpenChange}>
      <ResponsiveOverlayContent closeLabel={t('common.close')}>
        {number === null ? null : <NoteForm key={number} number={number} initial={initial} onSave={onSave} onDone={() => onOpenChange(false)} />}
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
