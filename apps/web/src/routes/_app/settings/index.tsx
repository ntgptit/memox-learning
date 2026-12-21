import { createFileRoute } from '@tanstack/react-router'

import { SettingsHomeScreen } from '@/features/settings/screens/settings-home-screen'

export const Route = createFileRoute('/_app/settings/')({
  staticData: { nav: 'settings' },
  component: () => <SettingsHomeScreen />,
})
