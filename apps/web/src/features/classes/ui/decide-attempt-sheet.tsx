import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

const REASONS = ['revoked', 'class_archived', 'org_suspended', 'left_class', 'opened_after_assigned', 'removed_from_targets', 'targets_changed'] as const
type Reason = (typeof REASONS)[number]
const isReason = (note: string | null): note is Reason => (REASONS as readonly (string | null)[]).includes(note)

export interface DecideAttemptSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  note: string | null
  receivedAt: string | null
  score: string | null
  pending: 'count' | 'personal' | null
  onDecide: (decision: 'count' | 'personal') => void
}

export function DecideAttemptSheet({ open, onOpenChange, name, note, receivedAt, score, pending, onDecide }: DecideAttemptSheetProps) {
  const t = useT()
  const { formatDate, formatTime } = useIntl()
  const desktop = useFormFactor() === 'desktop'
  const facts: [string, string][] = [
    [t('class.decide.why'), t(isReason(note) ? `class.decide.reason.${note}` : 'class.decide.reason.other')],
    ...(receivedAt === null ? [] : ([[t('class.decide.received'), `${formatTime(receivedAt, { hour: '2-digit', minute: '2-digit' })}, ${formatDate(receivedAt, { day: 'numeric', month: 'numeric' })}`]] as [string, string][])),
    ...(score === null ? [] : ([[t('class.mine.go.results'), score]] as [string, string][])),
  ]
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={desktop ? 'right' : 'bottom'} closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('class.results.reviewOf', { name })}</SheetTitle>
          <SheetDescription>{t('class.decide.hint')}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <dl className="grid grid-cols-3 gap-x-4 gap-y-2">
            {facts.map(([term, value]) => (
              <div key={term} className="col-span-3 grid grid-cols-subgrid">
                <dt className="type-meta text-muted-foreground">{term}</dt>
                <dd className="col-span-2 type-body text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </SheetBody>
        <SheetFooter>
          <ActionGroup className="w-full sm:justify-end">
            <Button variant="outline" size="lg" className="max-md:flex-1" disabled={pending !== null} onClick={() => onDecide('personal')}>
              {pending === 'personal' ? <Spinner data-icon="inline-start" /> : null}
              {t('class.decide.personal')}
            </Button>
            <Button size="lg" className="max-md:flex-1" disabled={pending !== null} onClick={() => onDecide('count')}>
              {pending === 'count' ? <Spinner data-icon="inline-start" /> : null}
              {t('class.decide.count')}
            </Button>
          </ActionGroup>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
