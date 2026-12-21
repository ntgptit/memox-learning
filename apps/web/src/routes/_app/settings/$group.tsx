import { createFileRoute, redirect } from '@tanstack/react-router'

import { availableSettingsGroups, resolveSettingsGroup, type SettingsGroup } from '@/features/settings'
import { isNativeApp } from '@/infrastructure/capacitor/platform'

import { SettingsGroupPage } from '@/app/shell/settings-group-page'

export const Route = createFileRoute('/_app/settings/$group')({
  staticData: { nav: 'settings', form: true },
  beforeLoad: ({ params }) => {
    const group = resolveSettingsGroup(params.group)
    if (group === null || availableSettingsGroups([group], isNativeApp).length === 0) throw redirect({ to: '/settings' })
    if (group !== params.group) throw redirect({ to: '/settings/$group', params: { group } })
  },
  component: GroupRoute,
})

function GroupRoute() {
  const { group } = Route.useParams()
  return <SettingsGroupPage key={group} group={group as SettingsGroup} />
}
