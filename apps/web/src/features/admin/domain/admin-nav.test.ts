import { describe, expect, it } from 'vitest'

import { permissionsOf } from '../../../../tests/system-role-permissions'

import { ADMIN_NAV_GROUPS, ADMIN_NAV_PAGES, ADMIN_NAV_TIERS, adminBreadcrumbs, navBadgeCount, navBlocks, navTiers, pageOfPath, visibleNavPages, type AdminNavBlock, type AdminNavPage } from './admin-nav'

const ALL = ['dashboard', 'users', 'roles', 'organizations', 'support', 'curated', 'tags', 'sources', 'media', 'stories', 'storyComments', 'ebooks', 'exams', 'templates', 'examFormats', 'examFrames', 'premium', 'catalogue', 'settings', 'logs', 'audit']

describe('visibleNavPages', () => {
  it('shows every page to an admin, in order', () => {
    expect(visibleNavPages(permissionsOf('admin')).map((page) => page.id)).toEqual(ALL)
  })

  it('shows a super admin every page', () => {
    expect(visibleNavPages(permissionsOf('super_admin', 'admin')).map((page) => page.id)).toEqual(ALL)
  })

  it('shows an editor only tags, sources, media, stories, ebooks, exams, the exam formats and frames: not the curated decks nor the group templates', () => {
    expect(visibleNavPages(permissionsOf('editor')).map((page) => page.id)).toEqual(['tags', 'sources', 'media', 'stories', 'ebooks', 'exams', 'examFormats', 'examFrames'])
  })

  it('shows nothing to a user without a page permission: no role, a teacher, an unknown code', () => {
    expect(visibleNavPages([])).toEqual([])
    expect(visibleNavPages(permissionsOf('teacher'))).toEqual([])
    expect(visibleNavPages(['grader'])).toEqual([])
  })

  it('shows an editor who also teaches the same pages as an editor', () => {
    expect(visibleNavPages(permissionsOf('editor', 'teacher'))).toEqual(visibleNavPages(permissionsOf('editor')))
  })

  it('has a unique id and path per page', () => {
    expect(new Set(ADMIN_NAV_PAGES.map((page) => page.id)).size).toBe(ADMIN_NAV_PAGES.length)
    expect(new Set(ADMIN_NAV_PAGES.map((page) => page.path)).size).toBe(ADMIN_NAV_PAGES.length)
  })

  it('lists the pages of a group together, and the groups in the menu order', () => {
    const order = ADMIN_NAV_PAGES.map((page) => page.group)
    expect([...new Set(order)]).toEqual([...ADMIN_NAV_GROUPS])
    expect(order.filter((group, index) => index > 0 && group !== order[index - 1]).length).toBe(ADMIN_NAV_GROUPS.length - 1)
  })
})

function shape(blocks: readonly AdminNavBlock[]): string[] {
  return blocks.map((block) => (block.kind === 'page' ? `page:${block.page.id}` : `group:${block.group}:${block.pages.map((page) => page.id).join(',')}`))
}

describe('navBlocks', () => {
  it('makes one-page groups top-level items and keeps the others as groups, in menu order, for an admin', () => {
    expect(shape(navBlocks(visibleNavPages(permissionsOf('admin'))))).toEqual([
      'page:dashboard',
      'group:people:users,roles,organizations,support',
      'group:library:curated,tags,sources,media,stories,storyComments,ebooks',
      'group:exams:exams,templates,examFormats,examFrames',
      'page:premium',
      'group:system:catalogue,settings,logs,audit',
    ])
  })

  it('keeps the editor’s exams group a group of three pages', () => {
    expect(shape(navBlocks(visibleNavPages(permissionsOf('editor'))))).toEqual(['group:library:tags,sources,media,stories,ebooks', 'group:exams:exams,examFormats,examFrames'])
  })

  it('keeps the group of a top-level item', () => {
    expect(navBlocks(visibleNavPages(permissionsOf('admin'))).find((block) => block.kind === 'page' && block.page.id === 'premium')).toMatchObject({ kind: 'page', group: 'billing' })
  })

  it('returns no block for no page', () => {
    expect(navBlocks([])).toEqual([])
  })
})

describe('pageOfPath', () => {
  it('finds the page of a path, including below it and with a trailing slash', () => {
    expect(pageOfPath('/admin', '/admin')?.id).toBe('dashboard')
    expect(pageOfPath('/admin/', '/admin')?.id).toBe('dashboard')
    expect(pageOfPath('/admin/users/abc', '/admin')?.id).toBe('users')
    expect(pageOfPath('/admin/stories/comments', '/admin')?.id).toBe('storyComments')
    expect(pageOfPath('/admin/stories/s1', '/admin')?.id).toBe('stories')
    expect(pageOfPath('/admin/ebooks', '/admin')?.id).toBe('ebooks')
    expect(pageOfPath('/admin/ebooks/eb1/audio', '/admin')?.id).toBe('ebooks')
    expect(pageOfPath('/admin/ebooks/eb1/chapters/ch1', '/admin')?.id).toBe('ebooks')
    expect(pageOfPath('/admin/organizations/abc', '/admin')?.id).toBe('organizations')
  })

  it('gives each of the four library pages its own address, and a curated deck belongs to the curated page', () => {
    expect(pageOfPath('/admin/content/decks', '/admin')?.id).toBe('curated')
    expect(pageOfPath('/admin/content/decks/d1', '/admin')?.id).toBe('curated')
    expect(pageOfPath('/admin/content/tags', '/admin')?.id).toBe('tags')
    expect(pageOfPath('/admin/content/sources/', '/admin')?.id).toBe('sources')
    expect(pageOfPath('/admin/content/media', '/admin')?.id).toBe('media')
  })

  it('tells the group templates from an exam below /admin/exams', () => {
    expect(pageOfPath('/admin/exams', '/admin')?.id).toBe('exams')
    expect(pageOfPath('/admin/exams/topik-1/trials', '/admin')?.id).toBe('exams')
    expect(pageOfPath('/admin/exams/templates', '/admin')?.id).toBe('templates')
    expect(pageOfPath('/admin/exams/formats', '/admin')?.id).toBe('examFormats')
    expect(pageOfPath('/admin/exams/frames', '/admin')?.id).toBe('examFrames')
  })

  it('returns null for an unknown path, and for /admin/content itself (it only redirects to the first library page)', () => {
    expect(pageOfPath('/admin/nope', '/admin')).toBeNull()
    expect(pageOfPath('/admin/content', '/admin')).toBeNull()
  })
})

function tierShape(pages: readonly AdminNavPage[]): string[] {
  return navTiers(pages).map((block) => `${block.tier}:${block.pages.map((page) => page.id).join(',')}`)
}

describe('navTiers', () => {
  it('groups an admin\u2019s pages by how often they are used: daily work, content production, then people and system', () => {
    expect(tierShape(visibleNavPages(permissionsOf('admin')))).toEqual([
      'daily:dashboard,support,storyComments,logs',
      'content:exams,templates,examFormats,examFrames,ebooks,stories,curated,media,tags,sources',
      'system:users,roles,organizations,premium,catalogue,settings,audit',
    ])
  })

  it('places every page in exactly one tier, the tier its page says', () => {
    const blocks = navTiers(ADMIN_NAV_PAGES)
    expect(blocks.map((block) => block.tier)).toEqual([...ADMIN_NAV_TIERS])
    const placed = blocks.flatMap((block) => block.pages.map((page) => `${block.tier}:${page.id}`))
    expect(placed.toSorted()).toEqual(ADMIN_NAV_PAGES.map((page) => `${page.tier}:${page.id}`).toSorted())
  })

  it('leaves out a tier with no visible page: an editor has no daily tier', () => {
    expect(tierShape(visibleNavPages(permissionsOf('editor')))).toEqual(['content:exams,examFormats,examFrames,ebooks,stories,media,tags,sources'])
    expect(navTiers([])).toEqual([])
  })
})

describe('navBadgeCount', () => {
  const counts = { supportWaiting: 5, commentsReported: 0, examReportsOpen: 6, deviceErrors24h: 7 }
  const page = (id: AdminNavPage['id']) => ADMIN_NAV_PAGES.find((candidate) => candidate.id === id)!

  it('reads the live count of the four pages that carry a badge', () => {
    expect(ADMIN_NAV_PAGES.filter((candidate) => candidate.badge !== undefined).map((candidate) => [candidate.id, candidate.badge])).toEqual([
      ['support', 'supportWaiting'],
      ['storyComments', 'commentsReported'],
      ['exams', 'examReportsOpen'],
      ['logs', 'deviceErrors24h'],
    ])
    expect(navBadgeCount(page('support'), counts)).toBe(5)
    expect(navBadgeCount(page('exams'), counts)).toBe(6)
    expect(navBadgeCount(page('logs'), counts)).toBe(7)
  })

  it('is zero for a page without a badge, an empty count, or counts not read yet', () => {
    expect(navBadgeCount(page('users'), counts)).toBe(0)
    expect(navBadgeCount(page('storyComments'), counts)).toBe(0)
    expect(navBadgeCount(page('support'), null)).toBe(0)
    expect(navBadgeCount(page('support'), { ...counts, supportWaiting: Number.NaN })).toBe(0)
  })
})

describe('adminBreadcrumbs', () => {
  const crumbs = (pathname: string) => adminBreadcrumbs(pathname, pageOfPath(pathname, '/admin'))

  it('is the home crumb alone on the dashboard and on an unknown page', () => {
    expect(crumbs('/admin')).toEqual([{ kind: 'home', to: '/admin', current: true }])
    expect(crumbs('/admin/')).toEqual([{ kind: 'home', to: '/admin', current: true }])
    expect(crumbs('/admin/nope')).toEqual([{ kind: 'home', to: '/admin', current: false }])
  })

  it('ends on the page itself on a menu page', () => {
    expect(crumbs('/admin/users')).toEqual([
      { kind: 'home', to: '/admin', current: false },
      { kind: 'page', pageId: 'users', to: '/admin/users', current: true },
    ])
    expect(crumbs('/admin/stories/comments/').at(-1)).toEqual({ kind: 'page', pageId: 'storyComments', to: '/admin/stories/comments', current: true })
  })

  it('adds the detail below a page, linking the page above it', () => {
    expect(crumbs('/admin/ebooks/eb1/chapters/ch1')).toEqual([
      { kind: 'home', to: '/admin', current: false },
      { kind: 'page', pageId: 'ebooks', to: '/admin/ebooks', current: false },
      { kind: 'detail', to: '/admin/ebooks/eb1/chapters/ch1', current: true },
    ])
    expect(crumbs('/admin/content/decks/d1').map((crumb) => crumb.kind === 'page' ? crumb.pageId : crumb.kind)).toEqual(['home', 'curated', 'detail'])
  })

  it('follows another base', () => {
    expect(adminBreadcrumbs('/studio/logs', pageOfPath('/studio/logs', '/studio'), '/studio').map((crumb) => crumb.to)).toEqual(['/studio', '/studio/logs'])
  })
})
