import { useId, useState, type FormEvent } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'
import {
  ActionGroup,
  ResponsiveOverlay,
  ResponsiveOverlayBody,
  ResponsiveOverlayClose,
  ResponsiveOverlayContent,
  ResponsiveOverlayDescription,
  ResponsiveOverlayFooter,
  ResponsiveOverlayHeader,
  ResponsiveOverlayTitle,
} from '@/shared/ui'

import { checkPremiumGrant, PREMIUM_GRANT_MAX_DAYS, PREMIUM_REASON_MAX, premiumUntilAfterGrant, type PremiumGrantMode, type PremiumGrantProblem } from '../domain/premium-grant'

export interface PremiumGrant {
  days: number | null
  lifetime: boolean
  reason: string
}

export interface PremiumGrantDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  premiumUntil: string | null
  pending: boolean
  onSubmit: (grant: PremiumGrant) => void
}

const MODES = ['days', 'lifetime'] as const satisfies readonly PremiumGrantMode[]

export function PremiumGrantDialog({ open, onOpenChange, premiumUntil, pending, onSubmit }: PremiumGrantDialogProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const ids = { form: useId(), days: useId(), reason: useId() }
  const [now] = useState(() => new Date())
  const [mode, setMode] = useState<PremiumGrantMode>('days')
  const [days, setDays] = useState('30')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)

  const check = checkPremiumGrant({ mode, days, reason })
  const problems: readonly PremiumGrantProblem[] = tried && !check.ok ? check.problems : []
  const say = (...of: PremiumGrantProblem[]) => {
    const found = problems.find((problem) => of.includes(problem))
    if (found === undefined) return null
    if (found === 'reason_required' || found === 'reason_too_long') return t(`admin.coins.problem.${found}`, { max: PREMIUM_REASON_MAX })
    return t(`admin.coins.grant.problem.${found}`, { max: PREMIUM_GRANT_MAX_DAYS })
  }
  const daysError = say('days_required', 'days_invalid', 'days_too_large')
  const reasonError = say('reason_required', 'reason_too_long')
  const typedDays = /^\d+$/.test(days.trim()) ? Math.min(Number(days.trim()), PREMIUM_GRANT_MAX_DAYS) : 0
  const after =
    mode === 'lifetime' ? t('admin.coins.premiumLifetime') : typedDays === 0 ? '—' : formatDate(premiumUntilAfterGrant(premiumUntil, typedDays, now), { dateStyle: 'short', timeStyle: 'short' })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (check.ok) onSubmit({ days: check.days, lifetime: check.lifetime, reason: check.reason })
  }

  return (
    <ResponsiveOverlay open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <ResponsiveOverlayContent closeLabel={t('common.cancel')}>
        <ResponsiveOverlayHeader>
          <ResponsiveOverlayTitle>{t('admin.coins.grant.title')}</ResponsiveOverlayTitle>
          <ResponsiveOverlayDescription>{t('admin.coins.grant.body')}</ResponsiveOverlayDescription>
        </ResponsiveOverlayHeader>
        <ResponsiveOverlayBody>
          <form id={ids.form} onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-6">
            <FieldGroup>
              <FieldSet className="min-w-0 gap-3">
                <FieldLegend>{t('admin.coins.grant.mode')}</FieldLegend>
                <RadioGroup aria-label={t('admin.coins.grant.mode')} value={mode} onValueChange={(value: string) => setMode(value === 'lifetime' ? 'lifetime' : 'days')} disabled={pending}>
                  {MODES.map((item) => (
                    <RadioGroupItem key={item} value={item} variant="choice">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="type-item">{t(`admin.coins.grant.mode.${item}`)}</span>
                        <span className="type-meta text-muted-foreground">{t(`admin.coins.grant.mode.${item}Hint`)}</span>
                      </span>
                    </RadioGroupItem>
                  ))}
                </RadioGroup>
              </FieldSet>
              {mode === 'days' ? (
                <Field data-invalid={daysError !== null || undefined} data-disabled={pending || undefined}>
                  <FieldLabel htmlFor={ids.days}>{t('admin.coins.grant.days')}</FieldLabel>
                  <Input id={ids.days} inputMode="numeric" autoComplete="off" required value={days} onChange={(event) => setDays(event.target.value)} disabled={pending} aria-invalid={daysError !== null || undefined} />
                  {daysError === null ? <FieldDescription>{t('admin.coins.grant.daysHint', { max: PREMIUM_GRANT_MAX_DAYS })}</FieldDescription> : <FieldError>{daysError}</FieldError>}
                </Field>
              ) : null}
              <p role="status" className="flex items-baseline justify-between gap-4 border-l-2 border-border pl-4">
                <span className="type-meta text-muted-foreground">{t('admin.coins.grant.after')}</span>
                <span className="type-item text-foreground tabular-nums">{after}</span>
              </p>
              <Field data-invalid={reasonError !== null || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.reason}>{t('admin.coins.reason')}</FieldLabel>
                <Textarea id={ids.reason} required value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} aria-invalid={reasonError !== null || undefined} />
                {reasonError === null ? <FieldDescription>{t('admin.coins.grant.reasonHint', { max: PREMIUM_REASON_MAX })}</FieldDescription> : <FieldError>{reasonError}</FieldError>}
              </Field>
            </FieldGroup>
          </form>
        </ResponsiveOverlayBody>
        <ResponsiveOverlayFooter>
          <ActionGroup className="w-full sm:w-auto sm:justify-end">
            <ResponsiveOverlayClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</ResponsiveOverlayClose>
            <Button type="submit" form={ids.form} disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.coins.grant.confirm')}
            </Button>
          </ActionGroup>
        </ResponsiveOverlayFooter>
      </ResponsiveOverlayContent>
    </ResponsiveOverlay>
  )
}
