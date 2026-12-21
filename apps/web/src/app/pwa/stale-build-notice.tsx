import { RotateCwIcon } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Spinner } from '@/components/ui/spinner'
import { staleBuild, type StaleBuildSignal } from '@/infrastructure/supabase/stale-build'
import { useT } from '@/shared/hooks/use-t'

import { reloadIntoNewBuild } from './reload-latest'

export function StaleBuildNotice({ signal = staleBuild, reload = reloadIntoNewBuild }: { signal?: StaleBuildSignal; reload?: () => Promise<void> }) {
  const t = useT()
  const stale = useSyncExternalStore(signal.subscribe, signal.isStale, signal.isStale)
  const [reloading, setReloading] = useState(false)
  return (
    <AlertDialog open={stale}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('pwa.staleTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('pwa.staleBody')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction
            disabled={reloading}
            onClick={() => {
              setReloading(true)
              void reload()
            }}
          >
            {reloading ? <Spinner data-icon="inline-start" /> : <RotateCwIcon data-icon="inline-start" aria-hidden="true" />}
            {reloading ? t('pwa.staleReloading') : t('pwa.staleReload')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
