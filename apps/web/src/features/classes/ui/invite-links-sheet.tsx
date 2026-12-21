import { CheckIcon, CopyIcon, LinkIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'

export interface InviteLinkRow {
  id: string
  expiresAt: string | null
  maxUses: number | null
  usedCount: number
}

export interface InviteLinksSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: 'loading' | 'error' | 'ready'
  onRetry: () => void
  links: readonly InviteLinkRow[]
  created: { id: string; address: string; copy: () => void } | null
  copiedId: string | null
  days: string
  dayChoices: readonly string[]
  onDaysChange: (days: string) => void
  limit: string
  limitChoices: readonly string[]
  onLimitChange: (limit: string) => void
  busy: boolean
  onCreate: () => void
  onRevoke: (id: string) => void
}

function LinkLine({ row, props }: { row: InviteLinkRow; props: InviteLinksSheetProps }) {
  const t = useT()
  const { formatDate } = useIntl()
  const made = props.created?.id === row.id ? props.created : null
  const joined = row.maxUses === null ? t('class.invite.joined', { count: row.usedCount }) : t('class.invite.joinedOf', { count: row.usedCount, max: row.maxUses })
  const ends = row.expiresAt === null ? null : t('class.invite.expires', { date: formatDate(row.expiresAt, { day: 'numeric', month: 'numeric' }) })
  return (
    <li className="flex min-w-0 items-center gap-3 py-3">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <LinkIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate type-item text-foreground">{made === null ? t('class.invite.older') : made.address}</span>
        <span className="type-meta text-muted-foreground">{[ends, joined].filter((part) => part !== null).join(' · ')}</span>
      </span>
      {made === null ? null : (
        <Button variant="quiet" size="icon" aria-label={t('class.invite.copy')} onClick={made.copy}>
          {props.copiedId === row.id ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
        </Button>
      )}
      <Button variant="quiet" size="icon" aria-label={t('class.invite.revoke')} disabled={props.busy} onClick={() => props.onRevoke(row.id)}>
        <Trash2Icon aria-hidden="true" />
      </Button>
    </li>
  )
}

export function InviteLinksSheet(props: InviteLinksSheetProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const { open, onOpenChange, status, onRetry, links, days, dayChoices, onDaysChange, limit, limitChoices, onLimitChange, busy, onCreate } = props
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={desktop ? 'right' : 'bottom'} closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('class.invite.title')}</SheetTitle>
          <SheetDescription>{t('class.invite.body')}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 pb-6">
          <section aria-label={t('class.invite.listLabel')} className="flex flex-col gap-2">
            {status === 'loading' ? (
              <Skeleton className="h-16" />
            ) : status === 'error' ? (
              <Alert variant="destructive">
                <AlertTitle>{t('class.teach.errorTitle')}</AlertTitle>
                <AlertAction>
                  <Button variant="outline" size="sm" onClick={onRetry}>
                    <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                    {t('common.retry')}
                  </Button>
                </AlertAction>
              </Alert>
            ) : links.length === 0 ? (
              <p className="type-meta text-muted-foreground">{t('class.invite.none')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {links.map((row) => (
                  <LinkLine key={row.id} row={row} props={props} />
                ))}
              </ul>
            )}
          </section>
          <div className="flex flex-col gap-4 border-t border-border pt-6">
            <Field>
              <FieldLabel>{t('class.invite.days')}</FieldLabel>
              <ToggleGroup aria-label={t('class.invite.days')} value={[days]} onValueChange={(value: string[]) => value[0] !== undefined && onDaysChange(value[0])} className="flex-wrap">
                {dayChoices.map((choice) => (
                  <ToggleGroupItem key={choice} value={choice}>
                    {t('class.invite.dayCount', { count: Number(choice) })}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Field>
              <FieldLabel>{t('class.invite.limit')}</FieldLabel>
              <ToggleGroup aria-label={t('class.invite.limit')} value={[limit]} onValueChange={(value: string[]) => value[0] !== undefined && onLimitChange(value[0])} className="flex-wrap">
                {limitChoices.map((choice) => (
                  <ToggleGroupItem key={choice} value={choice}>
                    {choice === 'none' ? t('class.invite.noLimit') : choice}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Button size="lg" className="self-start max-md:w-full" disabled={busy} onClick={onCreate}>
              {busy ? <Spinner data-icon="inline-start" /> : <LinkIcon data-icon="inline-start" aria-hidden="true" />}
              {t('class.invite.create')}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
