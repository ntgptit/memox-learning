import { useId, useState } from 'react'

import { useT } from '@/shared/hooks/use-t'

import type { EntryInput, EntryKind } from '../domain/catalogue'
import { CATALOGUE_ABBREVIATION_MAX, CATALOGUE_LABEL_MAX, checkEntryDraft, type EntryDraft, type EntryProblem } from '../domain/catalogue-draft'

import { CatalogueActiveField, CatalogueFormDialog, CatalogueTextField } from './catalogue-form-dialog'

const PROBLEM_TEXT = {
  code: 'admin.catalogue.problem.entryCode',
  abbreviation: 'admin.catalogue.problem.abbreviation',
  labelVi: 'admin.catalogue.problem.labelVi',
  labelEn: 'admin.catalogue.problem.labelEn',
} as const

export interface CatalogueEntryDialogProps {
  kind: EntryKind
  initial: EntryDraft
  pending: boolean
  onSubmit: (input: EntryInput) => void
  onClose: () => void
}

export function CatalogueEntryDialog({ kind, initial, pending, onSubmit, onClose }: CatalogueEntryDialogProps) {
  const t = useT()
  const ids = { code: useId(), abbreviation: useId(), labelVi: useId(), labelEn: useId(), active: useId() }
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const check = checkEntryDraft(draft)
  const problems: readonly EntryProblem[] = tried && !check.ok ? check.problems : []
  const problem = (field: EntryProblem) => (problems.includes(field) ? t(PROBLEM_TEXT[field]) : null)
  const submit = () => {
    setTried(true)
    if (!check.ok) {
      const first = check.problems[0]
      if (first !== undefined) document.getElementById(ids[first])?.focus()
      return
    }
    onSubmit(check.input)
  }
  const editing = initial.id !== null
  return (
    <CatalogueFormDialog title={t(editing ? `admin.catalogue.entry.edit.${kind}` : `admin.catalogue.entry.new.${kind}`)} description={t('admin.catalogue.entry.hint')} pending={pending} onClose={onClose} onSubmit={submit}>
      <CatalogueTextField id={ids.code} label={t('admin.catalogue.field.code')} value={draft.code} problem={problem('code')} disabled={pending || editing} maxLength={32} onChange={(code) => setDraft({ ...draft, code })} />
      <CatalogueTextField id={ids.abbreviation} label={t('admin.catalogue.field.abbreviation')} value={draft.abbreviation} problem={problem('abbreviation')} disabled={pending} maxLength={CATALOGUE_ABBREVIATION_MAX} onChange={(abbreviation) => setDraft({ ...draft, abbreviation })} />
      <CatalogueTextField id={ids.labelVi} label={t('admin.catalogue.field.labelVi')} value={draft.labelVi} problem={problem('labelVi')} disabled={pending} maxLength={CATALOGUE_LABEL_MAX} lang="vi" onChange={(labelVi) => setDraft({ ...draft, labelVi })} />
      <CatalogueTextField id={ids.labelEn} label={t('admin.catalogue.field.labelEn')} value={draft.labelEn} problem={problem('labelEn')} disabled={pending} maxLength={CATALOGUE_LABEL_MAX} lang="en" onChange={(labelEn) => setDraft({ ...draft, labelEn })} />
      <CatalogueActiveField id={ids.active} checked={draft.isActive} disabled={pending} onChange={(isActive) => setDraft({ ...draft, isActive })} />
    </CatalogueFormDialog>
  )
}
