import { RotateCcwIcon } from 'lucide-react'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'

export interface EditTargetsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: 'loading' | 'error' | 'ready'
  onRetry: () => void
  members: readonly { userId: string; name: string }[]
  chosen: ReadonlySet<string>
  onChosenChange: (chosen: ReadonlySet<string>) => void
  error: string | null
  pending: boolean
  onSave: () => void
}

export function EditTargetsSheet({ open, onOpenChange, status, onRetry, members, chosen, onChosenChange, error, pending, onSave }: EditTargetsSheetProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={desktop ? 'right' : 'bottom'} closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{t('class.targets.title')}</SheetTitle>
          <SheetDescription>{t('class.targets.hint')}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-y-auto px-4">
          {status === 'loading' ? (
            <Skeleton className="h-24" />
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
          ) : (
            <ul className="flex flex-col">
              {members.map((member) => (
                <li key={member.userId}>
                  <Label className="flex min-h-11 items-center gap-3">
                    <Checkbox
                      checked={chosen.has(member.userId)}
                      onCheckedChange={(checked: boolean) => {
                        const next = new Set(chosen)
                        if (checked) next.add(member.userId)
                        else next.delete(member.userId)
                        onChosenChange(next)
                      }}
                    />
                    {member.name}
                  </Label>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-border px-4 py-4">
          {error === null ? null : <p role="alert" className="type-meta text-destructive">{error}</p>}
          <Button size="lg" className="max-md:w-full md:self-end" disabled={pending || status !== 'ready' || chosen.size === 0} onClick={onSave}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('class.targets.save', { count: chosen.size })}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
