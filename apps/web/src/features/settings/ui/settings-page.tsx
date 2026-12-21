import type { ReactNode } from 'react'

import type { SettingsGroup } from '../domain/settings-groups'

import { SettingsRail } from './settings-rail'
import { SETTINGS_PAGE_SHELL, SettingsStage } from './settings-stage'

export interface SettingsPageProps {
  title: string
  subtitle?: string
  group?: SettingsGroup
  nativeApp?: boolean
  children: ReactNode
}

export function SettingsPage({ title, subtitle, group, nativeApp = false, children }: SettingsPageProps) {
  return (
    <div className={SETTINGS_PAGE_SHELL}>
      <SettingsStage title={title} subtitle={subtitle} backLink={group !== undefined} compact />
      <div className="mx-auto w-full max-w-312 px-4 pt-6 md:px-6 md:pt-8">
        {group === undefined ? (
          <div className="mx-auto flex w-full max-w-180 flex-col gap-6">{children}</div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div className="hidden lg:col-span-4 lg:block">
              <SettingsRail activeGroup={group} nativeApp={nativeApp} />
            </div>
            <div className="flex min-w-0 max-w-180 flex-col gap-6 lg:col-span-8">{children}</div>
          </div>
        )}
      </div>
    </div>
  )
}
