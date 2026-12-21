import { BookOpenIcon, BookTextIcon, ClipboardListIcon, GraduationCapIcon, HouseIcon, LayersIcon, LibraryBigIcon, UsersIcon, type LucideIcon } from 'lucide-react'

import type { AreaId } from './nav-map'

export const AREA_ICON: Readonly<Record<AreaId, LucideIcon>> = {
  study: HouseIcon,
  decks: LayersIcon,
  exams: ClipboardListIcon,
  ebooks: BookTextIcon,
  stories: BookOpenIcon,
  classes: UsersIcon,
  teach: GraduationCapIcon,
  read: LibraryBigIcon,
}
