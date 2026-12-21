import { useId } from 'react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useT } from '@/shared/hooks/use-t'

import { FormSheet } from './form-sheet'

export interface JoinClassDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  code: string
  onCodeChange: (text: string) => void
  missing: number
  codeError: string | null
  needsName: boolean
  name: string
  onNameChange: (name: string) => void
  nameError: string | undefined
  formError: string | null
  loadingName: boolean
  pending: boolean
  onSubmit: () => void
}

function JoinFields(props: JoinClassDialogProps) {
  const t = useT()
  const codeId = useId()
  const nameId = useId()
  const { code, onCodeChange, missing, codeError, needsName, name, onNameChange, nameError, formError, pending } = props
  return (
    <FieldGroup>
      <Field data-invalid={codeError === null ? undefined : true} data-disabled={pending || undefined}>
        <FieldLabel htmlFor={codeId}>{t('class.join.code')}</FieldLabel>
        <Input
          id={codeId}
          value={code}
          onChange={(event) => onCodeChange(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          required
          disabled={pending}
          aria-invalid={codeError === null ? undefined : true}
        />
        {codeError === null ? <FieldDescription>{missing > 0 ? t('class.join.remaining', { count: missing }) : t('class.join.body')}</FieldDescription> : <FieldError>{codeError}</FieldError>}
      </Field>
      {needsName ? (
        <Field data-invalid={nameError === undefined ? undefined : true} data-disabled={pending || undefined}>
          <FieldLabel htmlFor={nameId}>{t('class.join.name')}</FieldLabel>
          <Input id={nameId} value={name} onChange={(event) => onNameChange(event.target.value)} autoComplete="nickname" required disabled={pending} aria-invalid={nameError === undefined ? undefined : true} />
          {nameError === undefined ? <FieldDescription>{t('class.join.nameHint')}</FieldDescription> : <FieldError>{nameError}</FieldError>}
        </Field>
      ) : null}
      {formError === null ? null : (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
    </FieldGroup>
  )
}

export function JoinClassDialog(props: JoinClassDialogProps) {
  const t = useT()
  return (
    <FormSheet
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('class.join.title')}
      description={t('class.join.body')}
      submitLabel={t('class.join.confirm')}
      submitDisabled={props.loadingName || props.missing > 0}
      pending={props.pending}
      onSubmit={props.onSubmit}
    >
      <JoinFields {...props} />
    </FormSheet>
  )
}
