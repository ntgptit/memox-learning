import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ConfirmDialog,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import { LICENSES, slugify, sourceProblems, TAG_KINDS, tagProblems, type License, type SourceDraft, type TagDraft, type TagKind } from '../domain/content-draft'

interface FormDialogProps<Draft> {
  initial: Draft
  pending: boolean
  onSubmit: (draft: Draft) => void
  onClose: () => void
}

function ContentFormDialog({ title, description, pending, onClose, onSubmit, children }: { title: string; description: string; pending: boolean; onClose: () => void; onSubmit: () => void; children: ReactNode }) {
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
          <ResponsiveOverlayDescription>{description}</ResponsiveOverlayDescription>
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
              {t('admin.settings.save')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}

function ChoiceField<T extends string>({ id, label, value, items, onChange, disabled }: { id: string; label: string; value: T; items: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled: boolean }) {
  return (
    <Field data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value} onValueChange={(next: T | null) => next !== null && onChange(next)} disabled={disabled}>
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
    </Field>
  )
}

export function TagFormDialog({ initial, pending, onSubmit, onClose }: FormDialogProps<TagDraft>) {
  const t = useT()
  const ids = { kind: useId(), name: useId(), slug: useId() }
  const [draft, setDraft] = useState(initial)
  const [slugTouched, setSlugTouched] = useState(initial.id !== null)
  const [tried, setTried] = useState(false)
  const problems = tried ? tagProblems(draft) : []
  const submit = () => {
    setTried(true)
    const found = tagProblems(draft)
    if (found.length > 0) {
      document.getElementById(found[0] === 'name' ? ids.name : ids.slug)?.focus()
      return
    }
    onSubmit({ ...draft, name: draft.name.trim() })
  }
  const kinds = TAG_KINDS.map((kind) => ({ value: kind, label: t(`admin.content.kinds.${kind}`) }))
  return (
    <ContentFormDialog title={t(initial.id === null ? 'admin.content.tags.new' : 'admin.content.tags.edit')} description={t('admin.content.tags.dialogHint')} pending={pending} onClose={onClose} onSubmit={submit}>
      <ChoiceField<TagKind> id={ids.kind} label={t('admin.content.tags.kind')} value={draft.kind} items={kinds} onChange={(kind) => setDraft({ ...draft, kind })} disabled={pending} />
      <Field data-invalid={problems.includes('name') || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.name}>{t('admin.content.name')}</FieldLabel>
        <Input
          id={ids.name}
          size="compact"
          required
          maxLength={80}
          autoComplete="off"
          value={draft.name}
          disabled={pending}
          aria-invalid={problems.includes('name') || undefined}
          onChange={(event) => setDraft({ ...draft, name: event.target.value, slug: slugTouched ? draft.slug : slugify(event.target.value) })}
        />
      </Field>
      <Field data-invalid={problems.includes('slug') || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.slug}>{t('admin.content.tags.slug')}</FieldLabel>
        <Input
          id={ids.slug}
          size="compact"
          required
          maxLength={48}
          autoComplete="off"
          spellCheck={false}
          value={draft.slug}
          disabled={pending}
          aria-invalid={problems.includes('slug') || undefined}
          onChange={(event) => {
            setSlugTouched(true)
            setDraft({ ...draft, slug: event.target.value })
          }}
        />
        {problems.includes('slug') ? <FieldError>{t('admin.content.tags.slugInvalid')}</FieldError> : <FieldDescription>{t('admin.content.tags.slugHint')}</FieldDescription>}
      </Field>
    </ContentFormDialog>
  )
}

export function SourceFormDialog({ initial, pending, onSubmit, onClose }: FormDialogProps<SourceDraft>) {
  const t = useT()
  const ids = { name: useId(), author: useId(), url: useId(), license: useId(), note: useId() }
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const problems = tried ? sourceProblems(draft) : []
  const submit = () => {
    setTried(true)
    const found = sourceProblems(draft)
    const first = found[0]
    if (first !== undefined) {
      document.getElementById({ name: ids.name, url: ids.url, licenseNote: ids.note }[first])?.focus()
      return
    }
    onSubmit({ ...draft, name: draft.name.trim() })
  }
  const licenses = LICENSES.map((license) => ({ value: license, label: t(`admin.content.licenses.${license}`) }))
  return (
    <ContentFormDialog title={t(initial.id === null ? 'admin.content.sources.new' : 'admin.content.sources.edit')} description={t('admin.content.sources.dialogHint')} pending={pending} onClose={onClose} onSubmit={submit}>
      <Field data-invalid={problems.includes('name') || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.name}>{t('admin.content.name')}</FieldLabel>
        <Input id={ids.name} size="compact" required maxLength={120} autoComplete="off" value={draft.name} disabled={pending} aria-invalid={problems.includes('name') || undefined} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
      </Field>
      <Field data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.author}>{t('admin.content.sources.author')}</FieldLabel>
        <Input id={ids.author} size="compact" autoComplete="off" value={draft.author} disabled={pending} onChange={(event) => setDraft({ ...draft, author: event.target.value })} />
      </Field>
      <Field data-invalid={problems.includes('url') || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.url}>{t('admin.content.sources.url')}</FieldLabel>
        <Input id={ids.url} size="compact" type="url" inputMode="url" autoComplete="off" value={draft.url} disabled={pending} aria-invalid={problems.includes('url') || undefined} onChange={(event) => setDraft({ ...draft, url: event.target.value })} />
        {problems.includes('url') ? <FieldError>{t('admin.content.sources.urlInvalid')}</FieldError> : null}
      </Field>
      <ChoiceField<License> id={ids.license} label={t('admin.content.sources.license')} value={draft.license} items={licenses} onChange={(license) => setDraft({ ...draft, license })} disabled={pending} />
      <Field data-invalid={problems.includes('licenseNote') || undefined} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={ids.note}>{t('admin.content.sources.licenseNote')}</FieldLabel>
        <Textarea id={ids.note} required={draft.license === 'licensed'} value={draft.licenseNote} disabled={pending} aria-invalid={problems.includes('licenseNote') || undefined} onChange={(event) => setDraft({ ...draft, licenseNote: event.target.value })} />
        {problems.includes('licenseNote') ? <FieldError>{t('admin.content.sources.licenseNoteRequired')}</FieldError> : <FieldDescription>{t('admin.content.sources.licenseNoteHint')}</FieldDescription>}
      </Field>
    </ContentFormDialog>
  )
}

export function ArchiveDialog({ name, archived, pending, onConfirm, onClose }: { name: string; archived: boolean; pending: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT()
  const kind = archived ? 'restoreConfirm' : 'archiveConfirm'
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t(`admin.content.${kind}.title`, { name })}
      description={t(`admin.content.${kind}.description`)}
      confirmLabel={t(archived ? 'admin.content.restore' : 'admin.content.archive')}
      cancelLabel={t('common.cancel')}
      destructive={!archived}
      pending={pending}
      onConfirm={onConfirm}
    />
  )
}
