import { BellIcon, BookOpenIcon, BuildingIcon, ClipboardListIcon, CoinsIcon, FlameIcon, LifeBuoyIcon, ShieldIcon, UsersIcon, type LucideIcon } from 'lucide-react'

import type { NotificationCategory } from '../domain/inbox'
import { SettingsRowIcon, type SettingsTileTone } from '@/shared/ui'

const LOOK: Readonly<Record<NotificationCategory, { icon: LucideIcon; tone: SettingsTileTone }>> = {
  class: { icon: UsersIcon, tone: 'class' },
  story: { icon: BookOpenIcon, tone: 'story' },
  exam: { icon: ClipboardListIcon, tone: 'exam' },
  study: { icon: FlameIcon, tone: 'vocab' },
  org: { icon: BuildingIcon, tone: 'gray' },
  wallet: { icon: CoinsIcon, tone: 'award' },
  admin: { icon: ShieldIcon, tone: 'gray' },
  support: { icon: LifeBuoyIcon, tone: 'gray' },
}

const UNKNOWN: { icon: LucideIcon; tone: SettingsTileTone } = { icon: BellIcon, tone: 'gray' }

export function CategoryTile({ category, className }: { category: string; className?: string }) {
  const look = (LOOK as Readonly<Record<string, { icon: LucideIcon; tone: SettingsTileTone }>>)[category] ?? UNKNOWN
  return <SettingsRowIcon icon={look.icon} tone={look.tone} className={className} />
}
