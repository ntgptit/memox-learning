import { useT } from '@/shared/hooks/use-t'
import { ConfirmDialog } from '@/shared/ui'

import type { useSignOut } from './use-sign-out'

export function SignOutConfirm({ state }: { state: ReturnType<typeof useSignOut> }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={state.pending !== null}
      onOpenChange={(open) => {
        if (!open) state.dismiss()
      }}
      title={t('auth.signOut.pendingTitle')}
      description={t('auth.signOut.pendingBody', { count: state.pending ?? 0 })}
      confirmLabel={t('auth.signOut.pendingConfirm')}
      cancelLabel={t('common.cancel')}
      onConfirm={state.confirm}
      destructive
      pending={state.signingOut}
    />
  )
}
