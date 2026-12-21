import { useId } from 'react'

import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { useT } from '@/shared/hooks/use-t'
import { FileField } from '@/shared/ui'

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xls,text/csv,text/tab-separated-values'

export function ImportFileField({ fileName, readFailed, problem = null, disabled, onFile }: { fileName: string | undefined; readFailed: boolean; problem?: string | null; disabled: boolean; onFile: (file: File) => void }) {
  const t = useT()
  const id = useId()
  const error = readFailed ? t('admin.import.readFailed') : problem
  return (
    <Field data-invalid={error !== null || undefined} data-disabled={disabled || undefined}>
      <FieldLabel htmlFor={id}>{t('admin.media.upload.file')}</FieldLabel>
      <FileField id={id} accept={ACCEPT} disabled={disabled} invalid={error !== null} onFiles={([file]) => file !== undefined && onFile(file)} />
      {error !== null ? <FieldError>{error}</FieldError> : fileName === undefined ? null : <FieldDescription>{fileName}</FieldDescription>}
    </Field>
  )
}
