import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'

export function SettingsLoading() {
  const t = useT()
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p role="status" className="sr-only type-meta">
        {t('common.loading')}
      </p>
      <div className="overflow-hidden rounded-4xl border border-border bg-surface-raised shadow-card-rest">
        <div className="border-b border-border px-4 py-3.5 md:px-5 md:py-4">
          <Skeleton className="h-5 w-36" />
        </div>
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  )
}
