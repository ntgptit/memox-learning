import { EyeIcon, EyeOffIcon, MailIcon, TriangleAlertIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { formatClock } from '../domain/format-clock'

interface FieldProps<Values extends FieldValues> {
  control: Control<Values>
  name: Path<Values>
  label: string
  error: string | undefined
  hint?: string
  disabled?: boolean
  part?: string
}

const subPart = (part: string | undefined, name: string) => (part === undefined ? undefined : `${part}/${name}`)

export function EmailField<Values extends FieldValues>({ control, name, label, error, disabled, part }: FieldProps<Values>) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field data-part={part} data-invalid={error === undefined ? undefined : true} data-disabled={disabled ? true : undefined}>
          <FieldLabel data-part={subPart(part, 'fl')} htmlFor={id}>
            {label}
          </FieldLabel>
          <Input
            {...field}
            data-part={subPart(part, 'fi')}
            id={id}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            disabled={disabled}
            aria-invalid={error === undefined ? undefined : true}
            aria-describedby={error === undefined ? undefined : `${id}-error`}
          />
          {error === undefined ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
      )}
    />
  )
}

export function PasswordField<Values extends FieldValues>({
  control,
  name,
  label,
  error,
  hint,
  disabled,
  part,
  autoComplete,
}: FieldProps<Values> & { autoComplete: 'current-password' | 'new-password' }) {
  const t = useT()
  const id = useId()
  const [shown, setShown] = useState(false)
  const describedBy = [hint === undefined ? null : `${id}-hint`, error === undefined ? null : `${id}-error`].filter(Boolean).join(' ')
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field data-part={part} data-invalid={error === undefined ? undefined : true} data-disabled={disabled ? true : undefined}>
          <FieldLabel data-part={subPart(part, 'fl')} htmlFor={id}>
            {label}
          </FieldLabel>
          <InputGroup data-part={subPart(part, 'fi')}>
            <InputGroupInput
              {...field}
              id={id}
              type={shown ? 'text' : 'password'}
              autoComplete={autoComplete}
              required
              disabled={disabled}
              aria-invalid={error === undefined ? undefined : true}
              aria-describedby={describedBy === '' ? undefined : describedBy}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-sm" aria-label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')} aria-pressed={shown} onClick={() => setShown(!shown)}>
                {shown ? <EyeOffIcon /> : <EyeIcon />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {hint === undefined ? null : (
            <FieldDescription data-part={subPart(part, 'fh')} id={`${id}-hint`}>
              {hint}
            </FieldDescription>
          )}
          {error === undefined ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
      )}
    />
  )
}

export function OtpCodeField<Values extends FieldValues>({ control, name, label, error, hint, disabled, part }: FieldProps<Values>) {
  const id = useId()
  const describedBy = [hint === undefined ? null : `${id}-hint`, error === undefined ? null : `${id}-error`].filter(Boolean).join(' ')
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field data-part={part} data-invalid={error === undefined ? undefined : true} data-disabled={disabled ? true : undefined}>
          <FieldLabel data-part={subPart(part, 'fl')} htmlFor={id}>
            {label}
          </FieldLabel>
          <Input
            {...field}
            data-part={subPart(part, 'fi')}
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            spellCheck={false}
            disabled={disabled}
            aria-invalid={error === undefined ? undefined : true}
            aria-describedby={describedBy === '' ? undefined : describedBy}
          />
          {hint === undefined ? null : (
            <FieldDescription data-part={subPart(part, 'fh')} id={`${id}-hint`}>
              {hint}
            </FieldDescription>
          )}
          {error === undefined ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
      )}
    />
  )
}

export function SubmitButton({ label, busyLabel, pending, disabled }: { label: string; busyLabel: string; pending: boolean; disabled?: boolean }) {
  return (
    <Button type="submit" size="lg" data-part="authbox/authr/authf/btn" className="w-full" disabled={pending || disabled}>
      {pending ? <Spinner data-icon="inline-start" /> : null}
      {pending ? busyLabel : label}
    </Button>
  )
}

export function AuthNotice({ tone = 'error', title, part, children }: { tone?: 'error' | 'info'; title?: string; part?: string; children: ReactNode }) {
  const Icon = tone === 'error' ? TriangleAlertIcon : MailIcon
  return (
    <Alert data-part={part} variant={tone === 'error' ? 'destructive' : 'default'} role={tone === 'error' ? 'alert' : 'note'}>
      <Icon />
      {title === undefined ? null : <AlertTitle>{title}</AlertTitle>}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}

export function LockoutNotice({ secondsLeft, action }: { secondsLeft: number; action?: ReactNode }) {
  const t = useT()
  return (
    <AuthNotice title={t('auth.lockout.title')}>
      <span role="timer" aria-live="off">
        {secondsLeft > 0 ? t('auth.lockout.waiting', { clock: formatClock(secondsLeft) }) : t('auth.lockout.ready')}
      </span>
      {action === undefined ? null : <span className="mt-1 block">{action}</span>}
    </AuthNotice>
  )
}
