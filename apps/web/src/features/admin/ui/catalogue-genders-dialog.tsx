import { useId, useState } from 'react'

import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { useT } from '@/shared/hooks/use-t'

import type { CatalogueEntry, CatalogueLanguage } from '../domain/catalogue'
import { lockedGenderIds } from '../domain/catalogue-draft'

import { CatalogueFormDialog } from './catalogue-form-dialog'

export interface CatalogueGendersDialogProps {
  language: CatalogueLanguage
  languageLabel: string
  genders: readonly { entry: CatalogueEntry; label: string }[]
  pending: boolean
  onSubmit: (genderIds: number[]) => void
  onClose: () => void
}

export function CatalogueGendersDialog({ language, languageLabel, genders, pending, onSubmit, onClose }: CatalogueGendersDialogProps) {
  const t = useT()
  const prefix = useId()
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(language.genderIds))
  const locked = lockedGenderIds(language)
  const toggle = (id: number, checked: boolean) => {
    const next = new Set(picked)
    if (checked) next.add(id)
    else next.delete(id)
    setPicked(next)
  }
  const shown = genders.filter(({ entry }) => entry.isActive || picked.has(entry.id))
  return (
    <CatalogueFormDialog
      title={t('admin.catalogue.genders.title', { language: languageLabel })}
      description={t('admin.catalogue.genders.hint')}
      pending={pending}
      onClose={onClose}
      onSubmit={() => onSubmit([...picked].sort((a, b) => a - b))}
    >
      {shown.map(({ entry, label }) => {
        const id = `${prefix}-${entry.id}`
        const sides = language.genderUsage[entry.id] ?? 0
        const isLocked = locked.has(entry.id) && picked.has(entry.id)
        return (
          <Field key={entry.id} orientation="horizontal" data-disabled={pending || isLocked || undefined}>
            <Checkbox id={id} checked={picked.has(entry.id)} disabled={pending || isLocked} onCheckedChange={(checked) => toggle(entry.id, checked === true)} />
            <FieldContent>
              <FieldLabel htmlFor={id}>{`${label} (${entry.abbreviation})`}</FieldLabel>
              {sides > 0 ? <FieldDescription>{t('admin.catalogue.genders.inUse', { count: sides })}</FieldDescription> : null}
            </FieldContent>
          </Field>
        )
      })}
    </CatalogueFormDialog>
  )
}
