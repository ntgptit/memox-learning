import { useId } from 'react'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'

export interface ChapterWholeTextEditorProps {
  value: string
  errors: readonly string[]
  onChange: (value: string) => void
}

export function ChapterWholeTextEditor({ value, errors, onChange }: ChapterWholeTextEditorProps) {
  const t = useT()
  const ids = { field: useId(), help: useId(), errors: useId() }
  const invalid = errors.length > 0
  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={ids.field}>{t('admin.stories.chapter.wholeText.label')}</FieldLabel>
      <FieldDescription id={ids.help}>{t('admin.stories.chapter.wholeText.help')}</FieldDescription>
      <Textarea id={ids.field} value={value} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${ids.help} ${ids.errors}` : ids.help} onChange={(event) => onChange(event.target.value)} />
      {invalid ? <FieldError id={ids.errors} errors={errors.map((message) => ({ message }))} /> : null}
    </Field>
  )
}
