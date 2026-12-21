import { useNavigate } from '@tanstack/react-router'
import { ArrowLeftIcon, BookOpenIcon, ClipboardListIcon, CoinsIcon, LayoutDashboardIcon, LibraryBigIcon, MoonIcon, SearchIcon, SettingsIcon, SunIcon, UsersIcon, type LucideIcon } from 'lucide-react'
import { useMemo, useState } from 'react'

import { SITE_HOME, type AdminNavGroup, type AdminNavPage } from '@/features/admin'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { CommandPalette, type CommandPaletteGroup, type CommandPaletteItem } from '@/shared/ui/app/command-palette'

import { filterPaletteEntries } from './command-palette-index'
import { useThemeToggle } from './use-toggle-theme'

const GROUP_ICON: Readonly<Record<AdminNavGroup, LucideIcon>> = {
  overview: LayoutDashboardIcon,
  people: UsersIcon,
  library: BookOpenIcon,
  exams: ClipboardListIcon,
  billing: CoinsIcon,
  system: SettingsIcon,
}

const GROUP_LABEL: Readonly<Record<AdminNavGroup, MessageId>> = {
  overview: 'admin.nav.group.overview',
  people: 'admin.nav.group.people',
  library: 'admin.nav.group.library',
  exams: 'admin.nav.group.exams',
  billing: 'admin.nav.group.billing',
  system: 'admin.nav.group.system',
}

export interface AdminCommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  pages: readonly AdminNavPage[]
  pageLabels: Readonly<Record<AdminNavPage['id'], MessageId>>
}

export function AdminCommandPalette({ open, onOpenChange, pages, pageLabels }: AdminCommandPaletteProps) {
  const t = useT()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { isDark, toggle: toggleTheme } = useThemeToggle()
  const trimmed = query.trim()

  const groups = useMemo<readonly CommandPaletteGroup[]>(() => {
    const out: CommandPaletteGroup[] = []

    const pageEntries = pages.map((page) => {
      const label = t(pageLabels[page.id])
      const groupName = t(GROUP_LABEL[page.group])
      return {
        page,
        label,
        groupName,
        searchText: `${label} ${groupName} ${page.path}`,
      }
    })

    const matchedPages = filterPaletteEntries(pageEntries, trimmed, (entry) => entry.searchText, 12)
    if (matchedPages.length > 0) {
      out.push({
        id: 'admin-pages',
        label: t('nav.command.group.pages'),
        items: matchedPages.map<CommandPaletteItem>((entry) => ({
          id: `admin-page-${entry.page.id}`,
          label: entry.label,
          subtitle: entry.groupName,
          tone: 'accent',
          icon: GROUP_ICON[entry.page.group],
          onSelect: () => void navigate({ to: `${SITE_HOME.admin}${entry.page.path}` }),
        })),
      })
    }

    const rawActions: { item: CommandPaletteItem; searchText: string }[] = [
      {
        searchText: `${t(isDark ? 'nav.command.action.switchLight' : 'nav.command.action.switchDark')} theme dark light toi sang giao dien`,
        item: {
          id: 'admin-action-theme',
          label: t(isDark ? 'nav.command.action.switchLight' : 'nav.command.action.switchDark'),
          tone: 'secondary',
          icon: isDark ? SunIcon : MoonIcon,
          onSelect: toggleTheme,
        },
      },
      {
        searchText: `${t('nav.command.action.learnerSite')} ${t('admin.site.client')} study hoc client`,
        item: {
          id: 'admin-action-learner',
          label: t('nav.command.action.learnerSite'),
          subtitle: t('admin.site.client'),
          tone: 'vocab',
          icon: ArrowLeftIcon,
          onSelect: () => void navigate({ to: SITE_HOME.client }),
        },
      },
    ]

    const matchedActions = filterPaletteEntries(rawActions, trimmed, (entry) => entry.searchText, rawActions.length)
    if (matchedActions.length > 0) {
      out.push({
        id: 'admin-actions',
        label: t('nav.command.group.actions'),
        items: matchedActions.map((entry) => entry.item),
      })
    }

    const pageIds = new Set(pages.map((page) => page.id))
    if (trimmed !== '') {
      const entityItems: CommandPaletteItem[] = []
      if (pageIds.has('users')) {
        entityItems.push({
          id: 'admin-search-users',
          label: t('admin.command.searchUsers', { query: trimmed }),
          subtitle: t('admin.nav.users'),
          tone: 'class',
          icon: SearchIcon,
          onSelect: () => void navigate({ to: '/admin/users', search: { q: trimmed } }),
        })
      }
      if (pageIds.has('exams')) {
        entityItems.push({
          id: 'admin-search-exams',
          label: t('admin.command.searchExams', { query: trimmed }),
          subtitle: t('admin.nav.exams'),
          tone: 'exam',
          icon: ClipboardListIcon,
          onSelect: () => void navigate({ to: '/admin/exams', search: { q: trimmed } }),
        })
      }
      if (pageIds.has('ebooks')) {
        entityItems.push({
          id: 'admin-jump-ebooks',
          label: t('admin.command.openEbooks'),
          subtitle: t('admin.nav.ebooks'),
          tone: 'story',
          icon: LibraryBigIcon,
          onSelect: () => void navigate({ to: '/admin/ebooks' }),
        })
      }
      if (entityItems.length > 0) {
        out.push({
          id: 'admin-entity-search',
          label: t('admin.command.group.search'),
          items: entityItems,
        })
      }
    }

    return out
  }, [isDark, navigate, pageLabels, pages, t, toggleTheme, trimmed])

  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('')
        onOpenChange(next)
      }}
      query={query}
      onQueryChange={setQuery}
      title={t('nav.command.title')}
      description={t('nav.command.adminDescription')}
      placeholder={t('nav.command.adminPlaceholder')}
      emptyLabel={t('nav.command.empty')}
      closeLabel={t('common.close')}
      clearLabel={t('nav.command.clear')}
      hints={{
        navigate: t('nav.command.hint.navigate'),
        select: t('nav.command.hint.select'),
        close: t('nav.command.hint.close'),
      }}
      groups={groups}
    />
  )
}
