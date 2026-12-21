import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

export function AuthCallbackView() {
  const t = useT()
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-background p-6">
      <p role="status" className="flex items-center gap-2 text-muted-foreground type-body">
        <Spinner />
        {t('auth.callback.working')}
      </p>
    </main>
  )
}
