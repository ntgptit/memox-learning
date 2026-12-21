import type { ReactNode } from 'react'

import { isNativeApp } from '@/infrastructure/capacitor/platform'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useT } from '@/shared/hooks/use-t'

import type { SettingsGroup } from '../domain/settings-groups'
import type { DefaultSiteChoice } from '../ui/account-view'
import { SettingsPage } from '../ui/settings-page'

import { AccountScreen } from './account-screen'
import { AppearanceScreen } from './appearance-screen'
import { AudioScreen } from './audio-screen'
import { CardsScreen } from './cards-screen'
import { InputScreen } from './input-screen'
import { LearningScreen } from './learning-screen'
import { NotificationsScreen } from './notifications-screen'
import { PracticeScreen } from './practice-screen'
import { RemindersScreen } from './reminders-screen'
import { ReviewScreen } from './review-screen'
import { useSettingsData, type SettingsData } from './use-settings-data'

export interface SettingsGroupScreenProps {
  group: SettingsGroup
  isStaff: boolean
  signOut: ReactNode
  defaultSite?: DefaultSiteChoice | null
  nativeApp?: boolean
}

function GroupBody({ group, isStaff, signOut, defaultSite, data }: SettingsGroupScreenProps & { data: SettingsData }) {
  switch (group) {
    case 'learning':
      return <LearningScreen data={data} />
    case 'review':
      return <ReviewScreen data={data} />
    case 'practice':
      return <PracticeScreen data={data} />
    case 'reminders':
      return <RemindersScreen data={data} />
    case 'input':
      return <InputScreen data={data} />
    case 'audio':
      return <AudioScreen data={data} />
    case 'cards':
      return <CardsScreen data={data} />
    case 'appearance':
      return <AppearanceScreen data={data} />
    case 'notifications':
      return <NotificationsScreen data={data} isStaff={isStaff} />
    case 'account':
      return <AccountScreen data={data} signOut={signOut} defaultSite={defaultSite} />
  }
}

export function SettingsGroupScreen(props: SettingsGroupScreenProps) {
  const t = useT()
  const data = useSettingsData()
  const title = t(`settings.tab.${props.group}`)
  const subtitle = t(`settings.group.${props.group}.hint`)
  useFrameTitle(title)
  return (
    <SettingsPage title={title} subtitle={subtitle} group={props.group} nativeApp={props.nativeApp ?? isNativeApp}>
      <GroupBody {...props} data={data} />
    </SettingsPage>
  )
}
