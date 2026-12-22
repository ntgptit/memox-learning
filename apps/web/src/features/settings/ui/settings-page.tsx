import type { ReactNode } from 'react'

import { StagePageShell } from '@/shared/ui'

import type { SettingsGroup } from '../domain/settings-groups'

import { SettingsRail } from './settings-rail'
import { SettingsStageBand } from './settings-stage'

export interface SettingsPageProps {
  title: string
  subtitle?: string
  group?: SettingsGroup
  nativeApp?: boolean
  children: ReactNode
}

export function SettingsPage({ title, subtitle, group, nativeApp = false, children }: SettingsPageProps) {
  return (
    <StagePageShell
      band={<SettingsStageBand title={title} subtitle={subtitle} backLink={group !== undefined} compact />}
      bodyClassName="pt-6 md:pt-8"
    >
      {group === undefined ? (
        <div className="@container mx-auto flex w-full max-w-180 min-w-0 flex-col gap-6">{children}</div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="@container hidden min-w-0 lg:col-span-4 lg:block">
            <SettingsRail activeGroup={group} nativeApp={nativeApp} />
          </div>
          <div className="@container flex min-w-0 max-w-180 flex-col gap-6 lg:col-span-8">{children}</div>
        </div>
      )}
    </StagePageShell>
  )
}
