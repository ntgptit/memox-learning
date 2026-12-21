import { DEFAULT_SITES, useAdminAccess, useAdminLink, type DefaultSite } from '@/features/admin'
import type { SettingsGroup } from '@/features/settings'
import { SettingsGroupScreen } from '@/features/settings/screens/settings-group-screen'
import { useT } from '@/shared/hooks/use-t'

import { SignOutRow } from './sign-out-row'

function useDefaultSiteChoice() {
  const t = useT()
  const { isAdmin, site, chooseSite } = useAdminLink()
  if (!isAdmin) return null
  return {
    value: site,
    items: DEFAULT_SITES.map((choice) => ({ value: choice, label: t(`admin.site.default.${choice}`) })),
    onChange: (next: string) => {
      const chosen = DEFAULT_SITES.find((choice): choice is DefaultSite => choice === next)
      if (chosen !== undefined) chooseSite(chosen)
    },
  }
}

export function SettingsGroupPage({ group }: { group: SettingsGroup }) {
  const isStaff = useAdminAccess() === 'granted'
  const defaultSite = useDefaultSiteChoice()
  return <SettingsGroupScreen group={group} isStaff={isStaff} signOut={<SignOutRow part="settings-group-2/row" />} defaultSite={defaultSite} />
}
