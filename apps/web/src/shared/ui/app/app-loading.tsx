import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export function AppLoading() {
  const t = useT()
  return (
    <main data-slot="app-loading" id="main-content" className="flex min-h-dvh items-center justify-center bg-background p-6 text-muted-foreground">
      <p role="status" className="flex items-center gap-2 type-body">
        <Spinner />
        {t('common.loading')}
      </p>
    </main>
  )
}
