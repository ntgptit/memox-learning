import { Alert, AlertDescription } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

export function CardEditorStatus({ status, deckId }: { status: 'loading' | 'error' | 'missing'; deckId: string }) {
  const t = useT()
  return (
    <div className="flex flex-1 flex-col bg-surface-tint pb-10 md:pb-16">
      <div className="mx-auto flex w-full max-w-275 flex-col gap-6 px-4 pt-5 md:gap-8 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <div aria-busy="true" className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:max-w-140">
            <p role="status" aria-busy="true" aria-label={t('common.loading')} className="sr-only type-meta">
              {t('common.loading')}
            </p>
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-13" />
            <Skeleton className="h-13" />
          </div>
        ) : (
          <div className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:max-w-140">
            <Alert variant={status === 'error' ? 'destructive' : 'default'}>
              <AlertDescription>{t(status === 'error' ? 'card.editScreen.loadFailed' : 'card.editScreen.notFound')}</AlertDescription>
            </Alert>
            <AppLink to="/decks/$deckId" params={{ deckId }} className={buttonVariants({ variant: 'outline', className: 'self-start' })}>
              {t('common.back')}
            </AppLink>
          </div>
        )}
      </div>
    </div>
  )
}
