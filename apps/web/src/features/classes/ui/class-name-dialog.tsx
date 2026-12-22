import { useId } from 'react'

import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useT } from '@/shared/hooks/use-t'
import { IllustrationPicker } from '@/shared/ui'

import { FormSheet } from './form-sheet'

export interface ClassNameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'rename'
  name: string
  onNameChange: (name: string) => void
  illustration: { value: number | null; onChange: (key: number | null) => void; seed?: string }
  error: string | null
  pending: boolean
  onSubmit: () => void
}

export function ClassNameDialog({ open, onOpenChange, mode, name, onNameChange, illustration, error, pending, onSubmit }: ClassNameDialogProps) {
  const t = useT()
  const id = useId()
  const create = mode === 'create'
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t(create ? 'class.create.title' : 'class.rename.title')}
      description={t(create ? 'class.create.body' : 'class.rename.body')}
      submitLabel={t(create ? 'class.create.confirm' : 'class.rename.confirm')}
      submitDisabled={false}
      pending={pending}
      onSubmit={onSubmit}
    >
      <FieldGroup>
        <Field data-invalid={error === null ? undefined : true} data-disabled={pending || undefined}>
          <FieldLabel htmlFor={id}>{t('class.name.label')}</FieldLabel>
          <Input id={id} value={name} onChange={(event) => onNameChange(event.target.value)} autoComplete="off" required disabled={pending} aria-invalid={error === null ? undefined : true} />
          {error === null ? null : <FieldError>{error}</FieldError>}
          {error === null && create ? <FieldDescription>{t('class.teach.createHint')}</FieldDescription> : null}
        </Field>
        <IllustrationPicker className="**:max-w-full" value={illustration.value} onValueChange={illustration.onChange} disabled={pending} {...(illustration.seed === undefined ? {} : { seed: illustration.seed })} />
      </FieldGroup>
    </FormSheet>
  )
}
