import { useId, useState, type FormEvent } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useT } from '@/shared/hooks/use-t'

import { checkCoinAdjustment, COIN_ADJUST_MAX, COIN_REASON_MAX, type CoinAdjustmentProblem, type CoinDirection } from '../domain/coin-adjustment'
import { ActionGroup } from '@/shared/ui'

const QUICK_AMOUNTS = [10, 50, 100, 500] as const

export interface CoinAdjustDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  direction: CoinDirection
  balance: number
  pending: boolean
  onSubmit: (delta: number, reason: string) => void
}

export function CoinAdjustDialog({ open, onOpenChange, direction, balance, pending, onSubmit }: CoinAdjustDialogProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const ids = { amount: useId(), reason: useId() }
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)

  const check = checkCoinAdjustment({ direction, amount, reason }, balance)
  const problems: readonly CoinAdjustmentProblem[] = tried && !check.ok ? check.problems : []
  const say = (...of: CoinAdjustmentProblem[]) => {
    const found = problems.find((problem) => of.includes(problem))
    if (found === undefined) return null
    return t(`admin.coins.problem.${found}`, { max: found === 'reason_too_long' ? COIN_REASON_MAX : formatNumber(COIN_ADJUST_MAX) })
  }
  const typed = /^\d+$/.test(amount.trim()) ? Number(amount.trim()) : 0
  const over = direction === 'debit' && typed > balance
  const after = balance + (direction === 'credit' ? typed : -typed)
  const add = (more: number) => setAmount(String(Math.min(typed + more, COIN_ADJUST_MAX)))
  const label = t(direction === 'credit' ? 'admin.coins.submitCredit' : 'admin.coins.submitDebit')
  const amountError = say('amount_required', 'amount_invalid', 'amount_too_large')
  const reasonError = say('reason_required', 'reason_too_long')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (check.ok) onSubmit(check.delta, check.reason)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{t('admin.coins.adjustBody')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            <FieldGroup>
              <Field data-invalid={amountError !== null || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.amount}>{t('admin.coins.amount')}</FieldLabel>
                <Input
                  id={ids.amount}
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  disabled={pending}
                  aria-invalid={amountError !== null || undefined}
                />
                {amountError === null ? <FieldDescription>{t('admin.coins.amountHint', { max: formatNumber(COIN_ADJUST_MAX) })}</FieldDescription> : <FieldError>{amountError}</FieldError>}
              </Field>
              <ActionGroup role="group" aria-label={t('admin.coins.quickAmounts')} className="gap-2">
                {QUICK_AMOUNTS.map((more) => (
                  <Button key={more} type="button" variant="outline" size="sm" disabled={pending} onClick={() => add(more)}>
                    {`+${formatNumber(more)}`}
                  </Button>
                ))}
                {direction === 'debit' && balance > 0 ? (
                  <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setAmount(String(Math.min(balance, COIN_ADJUST_MAX)))}>
                    {t('admin.coins.all')}
                  </Button>
                ) : null}
              </ActionGroup>
              {over ? (
                <Alert variant="destructive">
                  <AlertTitle>{t('admin.coins.overBalance', { amount: formatNumber(typed - balance) })}</AlertTitle>
                </Alert>
              ) : (
                <p role="status" className="flex items-baseline justify-between gap-4 border-l-2 border-border pl-4">
                  <span className="type-meta text-muted-foreground">{t('admin.coins.after')}</span>
                  <span className="type-item text-foreground tabular-nums">{formatNumber(after)}</span>
                </p>
              )}
              <Field data-invalid={reasonError !== null || undefined} data-disabled={pending || undefined}>
                <FieldLabel htmlFor={ids.reason}>{t('admin.coins.reason')}</FieldLabel>
                <Textarea id={ids.reason} required value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} aria-invalid={reasonError !== null || undefined} />
                {reasonError === null ? <FieldDescription>{t('admin.coins.reasonHint', { max: COIN_REASON_MAX })}</FieldDescription> : <FieldError>{reasonError}</FieldError>}
              </Field>
            </FieldGroup>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" variant={direction === 'debit' ? 'destructive' : 'default'} disabled={pending || over}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {label}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
