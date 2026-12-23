import type { EbookUiButtonProps, EbookUiInputProps } from '@memox/ebook-templates/renderer'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

const BUTTON_VARIANT = {
  primary: 'default',
  secondary: 'secondary',
  ghost: 'ghost',
  quiet: 'quiet',
  outline: 'outline',
  destructive: 'destructive',
} as const

export function EbookControlButton({
  children,
  onClick,
  disabled,
  ariaDisabled,
  dataAction,
  variant = 'outline',
  size = 'sm',
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  type = 'button',
}: EbookUiButtonProps) {
  return (
    <Button
      type={type}
      variant={BUTTON_VARIANT[variant]}
      size={size === 'sm' ? 'sm' : 'default'}
      disabled={disabled}
      aria-disabled={ariaDisabled || undefined}
      data-action={dataAction}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      className={ariaDisabled ? 'cursor-not-allowed opacity-50' : undefined}
      onClick={ariaDisabled ? undefined : onClick}
    >
      {children}
    </Button>
  )
}

export function EbookControlInput({ value, onChange, placeholder, disabled, ariaLabel, invalid }: EbookUiInputProps) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      className="w-40 max-w-full"
    />
  )
}

export function EbookControlTextarea({ value, onChange, placeholder, disabled, ariaLabel }: EbookUiInputProps) {
  return (
    <Textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      rows={4}
    />
  )
}
