import { useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { UpsertChapterInput } from '../data/ebook-admin-api'
import type { AdminEbookChapterRow, AdminEbookStatus } from '../domain/ebook-admin-models'

const STATUSES: readonly AdminEbookStatus[] = ['draft', 'published', 'archived']

export function AdminChapterMetaDialog({
  ebookId,
  initial,
  nextChapterNumber,
  busy,
  onClose,
  onSubmit,
}: {
  ebookId: string
  initial: AdminEbookChapterRow | null
  nextChapterNumber: number
  busy: boolean
  onClose: () => void
  onSubmit: (input: UpsertChapterInput) => Promise<boolean>
}) {
  const t = useT()
  const ids = { number: useId(), pages: useId(), title: useId(), status: useId() }
  const [chapterNumber, setChapterNumber] = useState(String(initial?.chapterNumber ?? nextChapterNumber))
  const [title, setTitle] = useState(initial?.title ?? '')
  const [pageLabelRange, setPageLabelRange] = useState(initial?.pageLabelRange ?? '')
  const [status, setStatus] = useState<AdminEbookStatus>(initial?.status ?? 'draft')

  const statusItems = STATUSES.map((value) => ({ value, label: t(`ebooks.admin.status.${value}`) }))

  const handleSubmit = async () => {
    const parsedNum = Number(chapterNumber)
    if (!Number.isInteger(parsedNum) || parsedNum < 0 || title.trim() === '') return
    const ok = await onSubmit({
      id: initial?.id ?? null,
      ebookId,
      chapterNumber: parsedNum,
      title: title.trim(),
      pageLabelRange: pageLabelRange.trim(),
      status,
    })
    if (ok) onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t(initial === null ? 'ebooks.admin.detail.newChapter' : 'ebooks.admin.detail.editChapter')}</DialogTitle>
          <DialogDescription>{t('ebooks.admin.detail.chaptersTitle')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={ids.number}>{t('ebooks.admin.field.chapterNumber')}</FieldLabel>
                <Input id={ids.number} type="number" min={0} value={chapterNumber} onChange={(e) => setChapterNumber(e.target.value)} disabled={busy} />
              </Field>
              <Field>
                <FieldLabel htmlFor={ids.pages}>{t('ebooks.admin.field.pageLabelRange')}</FieldLabel>
                <Input id={ids.pages} value={pageLabelRange} onChange={(e) => setPageLabelRange(e.target.value)} disabled={busy} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor={ids.title}>{t('ebooks.admin.field.title')}</FieldLabel>
              <Input id={ids.title} value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel htmlFor={ids.status}>{t('ebooks.admin.field.status')}</FieldLabel>
              <Select items={statusItems} value={status} onValueChange={(next: string | null) => { if (next !== null) setStatus(next as AdminEbookStatus) }}>
                <SelectTrigger id={ids.status} aria-label={t('ebooks.admin.field.status')} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{statusItems.map((item) => (<SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>))}</SelectGroup></SelectContent>
              </Select>
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <ActionGroup className="sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
            <Button type="button" disabled={busy || title.trim() === ''} onClick={() => void handleSubmit()}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {t('ebooks.admin.save')}
            </Button>
          </ActionGroup>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AdminAudioSlotDialog({
  open,
  chapters,
  busy,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  chapters: readonly AdminEbookChapterRow[]
  busy: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: { trackKey: string; label: string; chapterId: string | null }) => Promise<boolean>
}) {
  const t = useT()
  const ids = { trackKey: useId(), label: useId(), chapter: useId() }
  const [trackKeyInput, setTrackKeyInput] = useState('')
  const [labelInput, setLabelInput] = useState('')
  const [chapterInput, setChapterInput] = useState('__none__')

  const chapterItems = [
    { value: '__none__', label: t('ebooks.admin.audio.noChapter') },
    ...chapters.map((ch) => ({
      value: ch.id,
      label: `${t('ebooks.detail.chapterNumber', { number: ch.chapterNumber })} · ${ch.title}`,
    })),
  ]

  const handleSaveSlot = async () => {
    if (trackKeyInput.trim() === '') return
    const ok = await onSubmit({
      trackKey: trackKeyInput.trim(),
      label: labelInput.trim(),
      chapterId: chapterInput === '__none__' ? null : chapterInput,
    })
    if (ok) {
      setTrackKeyInput('')
      setLabelInput('')
      setChapterInput('__none__')
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('ebooks.admin.audio.slotDialogTitle')}</DialogTitle>
          <DialogDescription>{t('ebooks.admin.audio.subtitle')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor={ids.trackKey}>{t('ebooks.admin.audio.fieldTrackKey')}</FieldLabel>
              <Input id={ids.trackKey} value={trackKeyInput} onChange={(e) => setTrackKeyInput(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel htmlFor={ids.label}>{t('ebooks.admin.audio.fieldLabel')}</FieldLabel>
              <Input id={ids.label} value={labelInput} onChange={(e) => setLabelInput(e.target.value)} disabled={busy} />
            </Field>
            <Field>
              <FieldLabel htmlFor={ids.chapter}>{t('ebooks.admin.audio.fieldChapter')}</FieldLabel>
              <Select items={chapterItems} value={chapterInput} onValueChange={(next: string | null) => { if (next !== null) setChapterInput(next) }}>
                <SelectTrigger id={ids.chapter} aria-label={t('ebooks.admin.audio.fieldChapter')} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {chapterItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <ActionGroup className="sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
            <Button type="button" disabled={busy || trackKeyInput.trim() === ''} onClick={() => void handleSaveSlot()}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {t('ebooks.admin.save')}
            </Button>
          </ActionGroup>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
