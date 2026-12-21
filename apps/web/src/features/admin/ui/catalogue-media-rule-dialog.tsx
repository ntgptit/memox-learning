import { useId, useState } from 'react'

import { useT } from '@/shared/hooks/use-t'

import type { MediaKind, MediaRuleInput, SniffFormat } from '../domain/catalogue'
import { checkMediaRuleDraft, MEDIA_KINDS, sniffFormatsOf, type MediaRuleDraft, type MediaRuleProblem } from '../domain/media-rule-draft'

import { CatalogueChoiceField, CatalogueFormDialog, CatalogueTextField } from './catalogue-form-dialog'

export interface CatalogueMediaRuleDialogProps {
  initial: MediaRuleDraft
  pending: boolean
  onSubmit: (input: MediaRuleInput) => void
  onClose: () => void
}

export function CatalogueMediaRuleDialog({ initial, pending, onSubmit, onClose }: CatalogueMediaRuleDialogProps) {
  const t = useT()
  const ids = { mimeType: useId(), kind: useId(), extension: useId(), sniffFormat: useId(), limit: useId() }
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const check = checkMediaRuleDraft(draft)
  const problems: readonly MediaRuleProblem[] = tried && !check.ok ? check.problems : []
  const problem = (field: MediaRuleProblem) => (problems.includes(field) ? t(`admin.catalogue.media.problem.${field}`) : null)
  const locked = pending || draft.existing
  const formats = sniffFormatsOf(draft.kind)
  const submit = () => {
    setTried(true)
    if (!check.ok) {
      const first = check.problems[0]
      if (first !== undefined) document.getElementById(ids[first])?.focus()
      return
    }
    onSubmit(check.input)
  }
  const changeKind = (kind: MediaKind) => setDraft({ ...draft, kind, sniffFormat: draft.sniffFormat !== '' && sniffFormatsOf(kind).includes(draft.sniffFormat) ? draft.sniffFormat : '' })
  return (
    <CatalogueFormDialog
      title={t(draft.existing ? 'admin.catalogue.media.edit' : 'admin.catalogue.media.new')}
      description={t(draft.existing ? 'admin.catalogue.media.editHint' : 'admin.catalogue.media.newHint')}
      pending={pending}
      onClose={onClose}
      onSubmit={submit}
    >
      <CatalogueTextField id={ids.mimeType} label={t('admin.catalogue.media.field.mimeType')} value={draft.mimeType} problem={problem('mimeType')} disabled={locked} maxLength={80} onChange={(mimeType) => setDraft({ ...draft, mimeType })} />
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2">
        <CatalogueChoiceField<MediaKind> id={ids.kind} label={t('admin.catalogue.media.field.kind')} value={draft.kind} items={MEDIA_KINDS.map((value) => ({ value, label: t(`admin.catalogue.mediaKind.${value}`) }))} onChange={changeKind} disabled={locked} />
        <CatalogueTextField id={ids.extension} label={t('admin.catalogue.media.field.extension')} value={draft.extension} problem={problem('extension')} disabled={locked} maxLength={5} onChange={(extension) => setDraft({ ...draft, extension })} />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2">
        <CatalogueChoiceField<SniffFormat | ''>
          id={ids.sniffFormat}
          label={t('admin.catalogue.media.field.sniffFormat')}
          value={draft.sniffFormat}
          items={formats.map((value) => ({ value, label: value }))}
          onChange={(sniffFormat) => setDraft({ ...draft, sniffFormat })}
          disabled={locked}
          problem={problem('sniffFormat')}
        />
        <CatalogueTextField id={ids.limit} label={t('admin.catalogue.media.field.limit')} value={draft.limitMb} problem={problem('limit')} disabled={pending} maxLength={10} inputMode="decimal" onChange={(limitMb) => setDraft({ ...draft, limitMb })} />
      </div>
    </CatalogueFormDialog>
  )
}
