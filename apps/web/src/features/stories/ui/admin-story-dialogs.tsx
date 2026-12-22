import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  IllustrationPicker,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

export const STORY_TITLE_MAX = 200
export const CHAPTER_TITLE_MAX = 200

function FormDialog({ title, description, confirm, pending, onSubmit, onClose, children }: { title: string; description?: string; confirm: string; pending: boolean; onSubmit: () => void; onClose: () => void; children: ReactNode }) {
  const t = useT()
  const formId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <ResponsiveOverlay open onOpenChange={(open) => !open && !pending && onClose()}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{title}</ResponsiveOverlayTitle>
          {description === undefined ? null : <ResponsiveOverlayDescription>{description}</ResponsiveOverlayDescription>}
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={formId} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>{children}</FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={formId} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {confirm}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

function TitleField({ id, label, value, max, missing, disabled, onChange }: { id: string; label: string; value: string; max: number; missing: boolean; disabled: boolean; onChange: (value: string) => void }) {
  const t = useT()
  return (
    <Field data-invalid={missing || undefined} data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} size="compact" required maxLength={max} autoComplete="off" value={value} disabled={disabled} aria-invalid={missing || undefined} onChange={(event) => onChange(event.target.value)} />
      {missing ? <FieldError>{t('admin.stories.problem.empty_text')}</FieldError> : null}
    </Field>
  )
}

export function NewStoryDialog({ languages, pending, onSubmit, onClose }: { languages: readonly { id: number; name: string }[]; pending: boolean; onSubmit: (choice: { title: string; textLanguageId: number; illustrationKey: number | null }) => void; onClose: () => void }) {
  const t = useT()
  const ids = { title: useId(), language: useId() }
  const [title, setTitle] = useState('')
  const [illustrationKey, setIllustrationKey] = useState<number | null>(null)
  const [languageId, setLanguageId] = useState<string | null>(languages[0] === undefined ? null : String(languages[0].id))
  const [tried, setTried] = useState(false)
  const items = languages.map((language) => ({ value: String(language.id), label: language.name }))
  const submit = () => {
    setTried(true)
    if (title.trim() === '') {
      document.getElementById(ids.title)?.focus()
      return
    }
    if (languageId !== null) onSubmit({ title: title.trim(), textLanguageId: Number(languageId), illustrationKey })
  }
  return (
    <FormDialog title={t('admin.stories.new')} description={t('admin.stories.newHint')} confirm={t('admin.stories.create')} pending={pending} onSubmit={submit} onClose={onClose}>
      <TitleField id={ids.title} label={t('admin.stories.field.title')} value={title} max={STORY_TITLE_MAX} missing={tried && title.trim() === ''} disabled={pending} onChange={setTitle} />
      <Field data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.language}>{t('admin.stories.field.textLanguage')}</FieldLabel>
        <Select items={items} value={languageId} onValueChange={(next: string | null) => next !== null && setLanguageId(next)} disabled={pending}>
          <SelectTrigger id={ids.language} size="sm" className="w-full">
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
      </Field>
      <IllustrationPicker value={illustrationKey} onValueChange={setIllustrationKey} disabled={pending} className="**:max-w-full" />
    </FormDialog>
  )
}

export function ChapterTitleDialog({ initial, pending, onSubmit, onClose }: { initial: string | null; pending: boolean; onSubmit: (title: string) => void; onClose: () => void }) {
  const t = useT()
  const id = useId()
  const [title, setTitle] = useState(initial ?? '')
  const [tried, setTried] = useState(false)
  const submit = () => {
    setTried(true)
    if (title.trim() === '') {
      document.getElementById(id)?.focus()
      return
    }
    onSubmit(title.trim())
  }
  return (
    <FormDialog title={t(initial === null ? 'admin.stories.chapter.new' : 'admin.stories.chapter.rename')} confirm={t(initial === null ? 'admin.stories.chapter.add' : 'admin.stories.save')} pending={pending} onSubmit={submit} onClose={onClose}>
      <TitleField id={id} label={t('admin.stories.chapter.titleLabel')} value={title} max={CHAPTER_TITLE_MAX} missing={tried && title.trim() === ''} disabled={pending} onChange={setTitle} />
    </FormDialog>
  )
}

export function StoryConfirmDialog({ title, body, confirm, cancel, destructive = false, pending, onConfirm, onClose }: { title: string; body: string; confirm: string; cancel?: string; destructive?: boolean; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  return <ConfirmDialog open onOpenChange={(open) => !open && !pending && onClose()} title={title} description={body} confirmLabel={confirm} cancelLabel={cancel ?? t('common.cancel')} destructive={destructive} pending={pending} onConfirm={onConfirm} />
}

export function PublishStoryDialog({ body, draftChapters, pending, onConfirm, onClose }: { body: string; draftChapters: number; pending: boolean; onConfirm: (withChapters: boolean) => void; onClose: () => void }) {
  const t = useT()
  const id = useId()
  const [withChapters, setWithChapters] = useState(true)
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t('admin.stories.statusConfirmTitle')}
      description={body}
      confirmLabel={t('admin.stories.statusConfirmAction')}
      cancelLabel={t('common.cancel')}
      pending={pending}
      onConfirm={() => onConfirm(draftChapters > 0 && withChapters)}
    >
      {draftChapters > 0 ? (
        <Field orientation="horizontal">
          <Checkbox id={id} checked={withChapters} disabled={pending} onCheckedChange={(checked) => setWithChapters(checked === true)} />
          <FieldContent>
            <FieldLabel htmlFor={id}>{t('admin.stories.publishWithChapters.label', { count: draftChapters })}</FieldLabel>
            <FieldDescription>{t('admin.stories.publishWithChapters.hint')}</FieldDescription>
          </FieldContent>
        </Field>
      ) : null}
    </ConfirmDialog>
  )
}
