import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'

import { cardProblems, type CardDraft } from '../domain/curated-deck'

type Side = 'first' | 'second'

function CardSide({ side, draft, problem, disabled, onChange }: { side: Side; draft: CardDraft; problem: boolean; disabled: boolean; onChange: (draft: CardDraft) => void }) {
  const t = useT()
  const ids = { text: useId(), transcription: useId(), example: useId(), note: useId() }
  const key = <F extends 'Text' | 'Transcription' | 'Example' | 'Note'>(field: F) => `${side}${field}` as const
  return (
    <FieldSet data-disabled={disabled || undefined} className="min-w-0">
      <FieldLegend>{t(side === 'first' ? 'admin.decks.card.first' : 'admin.decks.card.second')}</FieldLegend>
      <FieldGroup>
        <Field data-invalid={problem || undefined}>
          <FieldLabel htmlFor={ids.text}>{t('admin.decks.card.field.Text')}</FieldLabel>
          <Input id={ids.text} size="compact" required maxLength={500} autoComplete="off" value={draft[key('Text')]} disabled={disabled} aria-invalid={problem || undefined} onChange={(event) => onChange({ ...draft, [key('Text')]: event.target.value })} />
          {problem ? <FieldError>{t(side === 'first' ? 'admin.import.problem.firstText' : 'admin.import.problem.secondText')}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.transcription}>{t('admin.decks.card.field.Transcription')}</FieldLabel>
          <Input id={ids.transcription} size="compact" maxLength={500} autoComplete="off" value={draft[key('Transcription')]} disabled={disabled} onChange={(event) => onChange({ ...draft, [key('Transcription')]: event.target.value })} />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.example}>{t('admin.decks.card.field.Example')}</FieldLabel>
          <Textarea id={ids.example} maxLength={1000} value={draft[key('Example')]} disabled={disabled} onChange={(event) => onChange({ ...draft, [key('Example')]: event.target.value })} />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.note}>{t('admin.decks.card.field.Note')}</FieldLabel>
          <Textarea id={ids.note} maxLength={1000} value={draft[key('Note')]} disabled={disabled} onChange={(event) => onChange({ ...draft, [key('Note')]: event.target.value })} />
        </Field>
      </FieldGroup>
    </FieldSet>
  )
}

export function CuratedCardFormDialog({ initial, pending, onSubmit, onClose }: { initial: CardDraft; pending: boolean; onSubmit: (draft: CardDraft) => void; onClose: () => void }) {
  const t = useT()
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const problems = tried ? cardProblems(draft) : []
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setTried(true)
    const first = cardProblems(draft)[0]
    if (first !== undefined) {
      event.currentTarget.querySelectorAll<HTMLInputElement>('input[required]')[first === 'firstText' ? 0 : 1]?.focus()
      return
    }
    onSubmit({ ...draft, firstText: draft.firstText.trim(), secondText: draft.secondText.trim() })
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent closeLabel={t('common.cancel')} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t(initial.id === null ? 'admin.decks.card.new' : 'admin.decks.card.edit')}</DialogTitle>
          <DialogDescription>{t('admin.decks.card.dialogHint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <div className="grid min-w-0 grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6">
              <CardSide side="first" draft={draft} problem={problems.includes('firstText')} disabled={pending} onChange={setDraft} />
              <CardSide side="second" draft={draft} problem={problems.includes('secondText')} disabled={pending} onChange={setDraft} />
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.settings.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function MoveDeckDialog({ name, currentParentId, targets, pending, onSubmit, onClose }: { name: string; currentParentId: string | null; targets: readonly { id: string; label: string }[]; pending: boolean; onSubmit: (parentId: string | null) => void; onClose: () => void }) {
  const t = useT()
  const id = useId()
  const TOP = 'top'
  const [parent, setParent] = useState<string>(currentParentId ?? TOP)
  const items = [{ value: TOP, label: t('admin.decks.moveTop') }, ...targets.map((target) => ({ value: target.id, label: target.label }))]
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(parent === TOP ? null : parent)
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.decks.move')}</DialogTitle>
          <DialogDescription>{t('admin.decks.moveTitle', { name })}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <Field data-disabled={pending || undefined}>
              <FieldLabel htmlFor={id}>{t('admin.decks.moveTo')}</FieldLabel>
              <Select items={items} value={parent} onValueChange={(next: string | null) => next !== null && setParent(next)} disabled={pending}>
                <SelectTrigger id={id} size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {items.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>{t('admin.decks.moveHint')}</FieldDescription>
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending || parent === (currentParentId ?? TOP)}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.decks.moveConfirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
