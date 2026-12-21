import type { MessageId } from '@/l10n/messages'

import type { NavPageId } from '../router'

export type AreaId = 'study' | 'decks' | 'exams' | 'ebooks' | 'stories' | 'classes' | 'teach' | 'read'

export type ReadHub = '/ebooks' | '/stories'

export const DEFAULT_READ_HUB: ReadHub = '/ebooks'

export interface NavArea {
  id: AreaId
  to: '/study' | '/decks' | '/exams' | '/ebooks' | '/stories' | '/classes' | '/teach'
  label: MessageId
}

export const LEARNER_AREAS: readonly NavArea[] = [
  { id: 'study', to: '/study', label: 'nav.area.study' },
  { id: 'decks', to: '/decks', label: 'nav.decks' },
  { id: 'exams', to: '/exams', label: 'nav.area.exams' },
  { id: 'ebooks', to: '/ebooks', label: 'nav.ebooks' },
  { id: 'stories', to: '/stories', label: 'nav.stories' },
  { id: 'classes', to: '/classes', label: 'nav.area.classes' },
]

export const READ_AREA: NavArea = { id: 'read', to: DEFAULT_READ_HUB, label: 'nav.area.read' }

export function phoneTabAreas(readHub: ReadHub = DEFAULT_READ_HUB): readonly NavArea[] {
  return LEARNER_AREAS.flatMap((area) => {
    if (area.id === 'stories') return []
    if (area.id === 'ebooks') return [{ ...READ_AREA, to: readHub }]
    return [area]
  })
}

export const PHONE_TAB_AREAS: readonly NavArea[] = phoneTabAreas()

export function phoneTabOf(area: AreaId | null): AreaId | null {
  return area === 'ebooks' || area === 'stories' ? 'read' : area
}

export const TEACH_AREA: NavArea = { id: 'teach', to: '/teach', label: 'nav.area.teach' }

export function topBarAreas(canTeach: boolean): readonly NavArea[] {
  return canTeach ? [...LEARNER_AREAS, TEACH_AREA] : LEARNER_AREAS
}

const AREA_OF_PAGE: Readonly<Record<NavPageId, AreaId | null>> = {
  home: 'study',
  stats: 'study',
  streak: 'study',
  decks: 'decks',
  library: 'decks',
  import: 'decks',
  search: 'decks',
  exams: 'exams',
  examHistory: 'exams',
  stories: 'stories',
  ebooks: 'ebooks',
  myClasses: 'classes',
  classes: 'teach',
  myExams: 'teach',
  notifications: null,
  settings: null,
  help: null,
  menu: null,
}

export function areaOfPage(page: NavPageId | undefined): AreaId | null {
  return page === undefined ? null : AREA_OF_PAGE[page]
}

export const PAGE_TITLE: Readonly<Record<NavPageId, MessageId>> = {
  home: 'nav.area.study',
  stats: 'nav.area.progress',
  streak: 'nav.streak',
  decks: 'nav.decks',
  library: 'nav.library',
  import: 'nav.importDecks',
  search: 'nav.search',
  exams: 'nav.area.exams',
  examHistory: 'nav.examHistory',
  stories: 'nav.stories',
  ebooks: 'nav.ebooks',
  myClasses: 'nav.area.classes',
  classes: 'nav.teach',
  myExams: 'nav.myExams',
  notifications: 'nav.notifications',
  settings: 'nav.settings',
  help: 'nav.help',
  menu: 'nav.me',
}

const ROOT_ALIASES: Readonly<Record<string, AreaId>> = {
  '/curated': 'decks',
}

export function rootAreaOf(pathname: string): NavArea | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  const areas = topBarAreas(true)
  const alias = ROOT_ALIASES[path]
  if (alias !== undefined) return areas.find((area) => area.id === alias) ?? null
  return areas.find((area) => area.to === path) ?? null
}
