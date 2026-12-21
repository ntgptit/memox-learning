import {
  BellIcon,
  BellRingIcon,
  CircleHelpIcon,
  CopyIcon,
  CopyPlusIcon,
  KeyboardIcon,
  LayoutGridIcon,
  LockIcon,
  MoonIcon,
  RefreshCwIcon,
  Volume2Icon,
  type LucideIcon,
} from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { availableSettingsGroups, SETTINGS_HOME_CLUSTERS, type SettingsGroup } from '../domain/settings-groups'

const GROUP_ICON: Readonly<Record<SettingsGroup, LucideIcon>> = {
  learning: CopyPlusIcon,
  review: RefreshCwIcon,
  reminders: BellRingIcon,
  notifications: BellIcon,
  practice: LayoutGridIcon,
  input: KeyboardIcon,
  audio: Volume2Icon,
  cards: CopyIcon,
  appearance: MoonIcon,
  account: LockIcon,
}

export function SettingsRail({ activeGroup, nativeApp }: { activeGroup: SettingsGroup; nativeApp: boolean }) {
  const t = useT()
  return (
    <div className="hidden lg:flex lg:flex-col lg:gap-6">
      <nav aria-label={t('settings.rail.label')} className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-4 shadow-card-rest">
        {SETTINGS_HOME_CLUSTERS.map((cluster) => {
          const groups = availableSettingsGroups(cluster.groups, nativeApp)
          if (groups.length === 0) return null
          return (
            <div key={cluster.id} className="flex flex-col gap-1">
              <p className="px-3 py-1 text-muted-foreground type-label">{t(`settings.cluster.${cluster.id}`)}</p>
              <ul className="flex flex-col gap-1">
                {groups.map((group) => {
                  const Icon = GROUP_ICON[group]
                  const active = group === activeGroup
                  return (
                    <li key={group}>
                      <AppLink
                        to="/settings/$group"
                        params={{ group }}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 type-label motion-safe:transition-colors',
                          active ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-surface-tint',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="min-w-0 truncate">{t(`settings.tab.${group}`)}</span>
                      </AppLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>
      <div className="flex flex-col gap-3 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
            <CircleHelpIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-foreground type-item">{t('settings.rail.helpTitle')}</p>
            <p className="text-pretty text-muted-foreground type-meta">{t('settings.rail.helpBody')}</p>
          </div>
        </div>
        <AppLink to="/help" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-fit' })}>
          {t('settings.rail.helpLink')}
        </AppLink>
      </div>
    </div>
  )
}
