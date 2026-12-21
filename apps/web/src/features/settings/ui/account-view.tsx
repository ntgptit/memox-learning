import { KeyRoundIcon, LogInIcon, UserRoundIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { ProfileHeader } from '@/shared/ui'

import { ActionSettingRow, SelectSettingRow, SettingSection, type SettingChoice } from './setting-rows'

export interface DefaultSiteChoice {
  value: string
  items: readonly SettingChoice<string>[]
  onChange: (value: string) => void
}

export interface AccountViewProps {
  name: string
  email: string | null
  initial: string
  pictureUrl: string | null
  profileLine: string
  canEditProfile: boolean
  onEditProfile: () => void
  canChangePassword: boolean
  onChangePassword: () => void
  signOut: ReactNode
  defaultSite?: DefaultSiteChoice | null
}

export function AccountView({ name, email, initial, pictureUrl, profileLine, canEditProfile, onEditProfile, canChangePassword, onChangePassword, signOut, defaultSite = null }: AccountViewProps) {
  const t = useT()
  return (
    <>
      <div className="rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
        <ProfileHeader as="h2" data-part="prof" name={name} email={email} initial={initial} pictureUrl={pictureUrl} />
      </div>
      <SettingSection label={t('account.section.profile')} part="sgl" groupPart="settings-group">
        <ActionSettingRow part="settings-group/row" icon={UserRoundIcon} tone="vocab" title={t('account.profile.open')} description={profileLine} disabled={!canEditProfile} onClick={onEditProfile} />
      </SettingSection>
      <SettingSection label={t('account.section.security')} part="sgl-2" groupPart="settings-group-2">
        <ActionSettingRow
          part="settings-group-2/row"
          icon={KeyRoundIcon}
          title={t('account.password.open')}
          description={t(canChangePassword ? 'settings.account.passwordHint' : 'auth.error.unavailable')}
          disabled={!canChangePassword}
          onClick={onChangePassword}
        />
      </SettingSection>
      {defaultSite === null ? null : (
        <SettingSection label={t('admin.title')} part="sgl-admin" groupPart="settings-group-admin">
          <SelectSettingRow part="settings-group-admin/row" icon={LogInIcon} title={t('admin.site.default')} items={defaultSite.items} value={defaultSite.value} onValueChange={defaultSite.onChange} />
        </SettingSection>
      )}
      <SettingSection label={t('account.section.session')} part="sgl-3" groupPart="settings-group-3" footer={t('settings.account.signOutHint')}>
        {signOut}
      </SettingSection>
    </>
  )
}
