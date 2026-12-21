import { LogOutIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { SettingsGroup, SettingsRowIcon, SettingsRowItem, SettingsRowText } from '@/shared/ui'

import { SignOutConfirm } from './sign-out-confirm'
import { useSignOut } from './use-sign-out'

export function SignOutRow({ part, boxed = false }: { part?: string; boxed?: boolean }) {
  const t = useT()
  const signOut = useSignOut()
  const row = (
    <SettingsRowItem>
      <Button variant="row" size="row" data-part={part === undefined ? undefined : `${part}/row`} disabled={signOut.signingOut} onClick={signOut.start}>
        <SettingsRowIcon icon={LogOutIcon} tone="progress" />
        <SettingsRowText title={t('auth.signOut.button')} description={t('nav.me.signOutHint')} danger />
      </Button>
    </SettingsRowItem>
  )
  return (
    <>
      {boxed ? <SettingsGroup data-part={part} className="bg-surface-raised shadow-card-rest">{row}</SettingsGroup> : row}
      <SignOutConfirm state={signOut} />
    </>
  )
}
