import type { PermissionCode } from '@/features/auth'

export type AdminNavGroup = 'overview' | 'people' | 'library' | 'exams' | 'billing' | 'system'

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = ['overview', 'people', 'library', 'exams', 'billing', 'system']

export type AdminNavTier = 'daily' | 'content' | 'system'

export const ADMIN_NAV_TIERS: readonly AdminNavTier[] = ['daily', 'content', 'system']

export type AdminNavBadgeKey = 'supportWaiting' | 'commentsReported' | 'examReportsOpen' | 'deviceErrors24h'

export interface AdminNavPage {
  id: 'dashboard' | 'users' | 'support' | 'roles' | 'organizations' | 'curated' | 'tags' | 'sources' | 'media' | 'stories' | 'storyComments' | 'ebooks' | 'exams' | 'templates' | 'examFormats' | 'examFrames' | 'premium' | 'catalogue' | 'settings' | 'logs' | 'audit'
  path: '' | '/users' | '/support' | '/roles' | '/organizations' | '/content/decks' | '/content/tags' | '/content/sources' | '/content/media' | '/stories' | '/stories/comments' | '/ebooks' | '/exams' | '/exams/templates' | '/exams/formats' | '/exams/frames' | '/premium' | '/catalogue' | '/settings' | '/logs' | '/audit'
  permission: PermissionCode
  group: AdminNavGroup
  tier: AdminNavTier
  badge?: AdminNavBadgeKey
  exact: boolean
}

export const ADMIN_NAV_PAGES: readonly AdminNavPage[] = [
  { id: 'dashboard', path: '', permission: 'dashboard.view', group: 'overview', tier: 'daily', exact: true },
  { id: 'users', path: '/users', permission: 'users.view', group: 'people', tier: 'system', exact: false },
  { id: 'roles', path: '/roles', permission: 'users.view', group: 'people', tier: 'system', exact: false },
  { id: 'organizations', path: '/organizations', permission: 'orgs.manage', group: 'people', tier: 'system', exact: false },
  { id: 'support', path: '/support', permission: 'support.answer', group: 'people', tier: 'daily', badge: 'supportWaiting', exact: false },
  { id: 'curated', path: '/content/decks', permission: 'curated.manage', group: 'library', tier: 'content', exact: false },
  { id: 'tags', path: '/content/tags', permission: 'taxonomy.manage', group: 'library', tier: 'content', exact: false },
  { id: 'sources', path: '/content/sources', permission: 'taxonomy.manage', group: 'library', tier: 'content', exact: false },
  { id: 'media', path: '/content/media', permission: 'media.manage', group: 'library', tier: 'content', exact: false },
  { id: 'stories', path: '/stories', permission: 'stories.edit', group: 'library', tier: 'content', exact: false },
  { id: 'storyComments', path: '/stories/comments', permission: 'stories.moderate', group: 'library', tier: 'daily', badge: 'commentsReported', exact: false },
  { id: 'ebooks', path: '/ebooks', permission: 'stories.edit', group: 'library', tier: 'content', exact: false },
  { id: 'exams', path: '/exams', permission: 'exams.edit', group: 'exams', tier: 'content', badge: 'examReportsOpen', exact: false },
  { id: 'templates', path: '/exams/templates', permission: 'exams.templates.manage', group: 'exams', tier: 'content', exact: false },
  { id: 'examFormats', path: '/exams/formats', permission: 'exams.edit', group: 'exams', tier: 'content', exact: false },
  { id: 'examFrames', path: '/exams/frames', permission: 'exams.edit', group: 'exams', tier: 'content', exact: false },
  { id: 'premium', path: '/premium', permission: 'plans.manage', group: 'billing', tier: 'system', exact: false },
  { id: 'catalogue', path: '/catalogue', permission: 'catalogue.manage', group: 'system', tier: 'system', exact: false },
  { id: 'settings', path: '/settings', permission: 'settings.manage', group: 'system', tier: 'system', exact: false },
  { id: 'logs', path: '/logs', permission: 'logs.view', group: 'system', tier: 'daily', badge: 'deviceErrors24h', exact: false },
  { id: 'audit', path: '/audit', permission: 'audit.view', group: 'system', tier: 'system', exact: false },
]

export function visibleNavPages(permissions: readonly string[]): AdminNavPage[] {
  return ADMIN_NAV_PAGES.filter((page) => permissions.includes(page.permission))
}

export type AdminNavBlock = { kind: 'page'; group: AdminNavGroup; page: AdminNavPage } | { kind: 'group'; group: AdminNavGroup; pages: AdminNavPage[] }

export function navBlocks(pages: readonly AdminNavPage[]): AdminNavBlock[] {
  const pagesByGroup = new Map<AdminNavGroup, AdminNavPage[]>()
  for (const page of pages) {
    const groupPages = pagesByGroup.get(page.group)
    if (groupPages) groupPages.push(page)
    else pagesByGroup.set(page.group, [page])
  }
  return [...pagesByGroup].map(([group, groupPages]) => blockOf(group, groupPages))
}

function blockOf(group: AdminNavGroup, pages: AdminNavPage[]): AdminNavBlock {
  const [only, ...others] = pages
  if (only !== undefined && others.length === 0) return { kind: 'page', group, page: only }
  return { kind: 'group', group, pages }
}

export function pageOfPath(pathname: string, base: string): AdminNavPage | null {
  const found = ADMIN_NAV_PAGES.filter((page) => pathname === `${base}${page.path}` || pathname === `${base}${page.path}/` || (!page.exact && pathname.startsWith(`${base}${page.path}/`)))
  return found.at(-1) ?? null
}

const TIER_ORDER: Readonly<Record<AdminNavTier, readonly AdminNavPage['id'][]>> = {
  daily: ['dashboard', 'support', 'storyComments', 'logs'],
  content: ['exams', 'templates', 'examFormats', 'examFrames', 'ebooks', 'stories', 'curated', 'media', 'tags', 'sources'],
  system: ['users', 'roles', 'organizations', 'premium', 'catalogue', 'settings', 'audit'],
}

export interface AdminNavTierBlock {
  tier: AdminNavTier
  pages: AdminNavPage[]
}

export function navTiers(pages: readonly AdminNavPage[]): AdminNavTierBlock[] {
  return ADMIN_NAV_TIERS.flatMap((tier) => {
    const tierPages = TIER_ORDER[tier].flatMap((id) => pages.find((page) => page.id === id) ?? [])
    return tierPages.length === 0 ? [] : [{ tier, pages: tierPages }]
  })
}

export type AdminNavBadgeCounts = Readonly<Record<AdminNavBadgeKey, number>>

export function navBadgeCount(page: AdminNavPage, counts: AdminNavBadgeCounts | null): number {
  if (page.badge === undefined || counts === null) return 0
  const count = counts[page.badge]
  return Number.isFinite(count) && count > 0 ? count : 0
}

export type AdminCrumb =
  | { kind: 'home'; to: string; current: boolean }
  | { kind: 'page'; pageId: AdminNavPage['id']; to: string; current: boolean }
  | { kind: 'detail'; to: string; current: true }

function trimSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

export function adminBreadcrumbs(pathname: string, currentPage: AdminNavPage | null, base = '/admin'): AdminCrumb[] {
  const path = trimSlash(pathname)
  const home = trimSlash(base)
  if (currentPage === null || currentPage.id === 'dashboard') return [{ kind: 'home', to: home, current: path === home }]
  const pageTo = `${home}${currentPage.path}`
  const atPage = path === pageTo
  const crumbs: AdminCrumb[] = [
    { kind: 'home', to: home, current: false },
    { kind: 'page', pageId: currentPage.id, to: pageTo, current: atPage },
  ]
  if (!atPage) crumbs.push({ kind: 'detail', to: path, current: true })
  return crumbs
}
