import { useId, useState } from 'react'

import { useT } from '@/shared/hooks/use-t'

import type { LanguageInput, LanguageKind, TextDirection } from '../domain/catalogue'
import { CATALOGUE_NAME_MAX, checkLanguageDraft, type LanguageDraft, type LanguageProblem } from '../domain/catalogue-draft'

import { CatalogueActiveField, CatalogueChoiceField, CatalogueFormDialog, CatalogueTextField } from './catalogue-form-dialog'

const DIRECTIONS: readonly TextDirection[] = ['ltr', 'rtl']
const KINDS: readonly LanguageKind[] = ['language', 'topic', 'pseudo']

export interface CatalogueLanguageDialogProps {
  initial: LanguageDraft
  pending: boolean
  onSubmit: (input: LanguageInput) => void
  onClose: () => void
}

export function CatalogueLanguageDialog({ initial, pending, onSubmit, onClose }: CatalogueLanguageDialogProps) {
  const t = useT()
  const ids = { code: useId(), name: useId(), nativeName: useId(), iso6391: useId(), iso6393: useId(), locale: useId(), textDirection: useId(), kind: useId(), sortGroup: useId(), importance: useId(), active: useId() }
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const check = checkLanguageDraft(draft)
  const problems: readonly LanguageProblem[] = tried && !check.ok ? check.problems : []
  const problem = (field: LanguageProblem) => (problems.includes(field) ? t(`admin.catalogue.problem.${field}`) : null)
  const set = (change: Partial<LanguageDraft>) => setDraft({ ...draft, ...change })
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
  const text = (field: 'code' | 'name' | 'nativeName' | 'iso6391' | 'iso6393' | 'locale' | 'sortGroup' | 'importance', maxLength: number, extra: { disabled?: boolean; dir?: TextDirection } = {}) => (
    <CatalogueTextField
      id={ids[field]}
      label={t(`admin.catalogue.field.${field}`)}
      value={draft[field]}
      problem={problem(field)}
      disabled={pending || extra.disabled === true}
      maxLength={maxLength}
      dir={extra.dir}
      onChange={(value) => set({ [field]: value })}
    />
  )
  return (
    <CatalogueFormDialog title={t(editing ? 'admin.catalogue.language.edit' : 'admin.catalogue.language.new')} description={t('admin.catalogue.language.hint')} pending={pending} onClose={onClose} onSubmit={submit}>
      {text('code', 16, { disabled: editing })}
      {text('name', CATALOGUE_NAME_MAX)}
      {text('nativeName', CATALOGUE_NAME_MAX, { dir: draft.textDirection })}
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-3">
        {text('iso6391', 2)}
        {text('iso6393', 3)}
        {text('locale', 35)}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2">
        <CatalogueChoiceField<TextDirection> id={ids.textDirection} label={t('admin.catalogue.field.textDirection')} value={draft.textDirection} items={DIRECTIONS.map((value) => ({ value, label: t(`admin.catalogue.direction.${value}`) }))} onChange={(textDirection) => set({ textDirection })} disabled={pending} />
        <CatalogueChoiceField<LanguageKind> id={ids.kind} label={t('admin.catalogue.field.kind')} value={draft.kind} items={KINDS.map((value) => ({ value, label: t(`admin.catalogue.kind.${value}`) }))} onChange={(kind) => set({ kind })} disabled={pending} />
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2">
        {text('sortGroup', 5)}
        {text('importance', 5)}
      </div>
      <CatalogueActiveField id={ids.active} checked={draft.isActive} disabled={pending} onChange={(isActive) => set({ isActive })} />
    </CatalogueFormDialog>
  )
}
