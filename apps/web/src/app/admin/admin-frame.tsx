import { Link, useLocation, useMatches, useNavigate } from '@tanstack/react-router'
import {
  ActivityIcon,
  ArrowLeftIcon,
  BookMarkedIcon,
  BookOpenIcon,
  Building2Icon,
  ChevronRightIcon,
  ClipboardListIcon,
  CoinsIcon,
  DatabaseIcon,
  FileStackIcon,
  FolderKanbanIcon,
  HistoryIcon,
  ImageIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LayoutTemplateIcon,
  LibraryBigIcon,
  MessageSquareWarningIcon,
  MessagesSquareIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TagsIcon,
  UploadIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import {
  adminBreadcrumbs,
  navBadgeCount,
  navTiers,
  pageOfPath,
  SITE_HOME,
  useAdminNavBadges,
  type AdminCrumb,
  type AdminNavBadgeCounts,
  type AdminNavPage,
  type AdminNavTier,
  type AdminNavTierBlock,
} from '@/features/admin'
import type { MessageId } from '@/l10n/messages'
import { FrameTitleContext, useFrameTitleState } from '@/shared/hooks/use-frame-title'
import { useT } from '@/shared/hooks/use-t'
import { AppFrame, Logo, LogoMark, MAIN_CONTENT_ID, SkipLink } from '@/shared/ui'
import { CommandPaletteTrigger } from '@/shared/ui/app/command-palette'
import { useCommandPaletteShortcut } from '@/shared/ui/app/use-command-palette-shortcut'

import { AdminCommandPalette } from '../shell/admin-command-palette'

const TIER_LABEL: Readonly<Record<AdminNavTier, MessageId>> = {
  daily: 'admin.nav.tier.daily',
  content: 'admin.nav.tier.content',
  system: 'admin.nav.tier.system',
}

const PAGE_LABEL: Readonly<Record<AdminNavPage['id'], MessageId>> = {
  dashboard: 'admin.nav.dashboard',
  users: 'admin.nav.users',
  support: 'support.admin.nav',
  roles: 'admin.nav.roles',
  organizations: 'admin.nav.organizations',
  curated: 'admin.nav.curated',
  tags: 'admin.nav.tags',
  sources: 'admin.nav.sources',
  media: 'admin.nav.media',
  stories: 'admin.nav.stories',
  storyComments: 'admin.nav.storyComments',
  ebooks: 'admin.nav.ebooks',
  exams: 'admin.nav.exams',
  templates: 'admin.nav.templates',
  examFormats: 'admin.nav.examFormats',
  examFrames: 'admin.nav.examFrames',
  premium: 'admin.nav.premium',
  catalogue: 'admin.nav.catalogue',
  settings: 'admin.nav.settings',
  logs: 'admin.nav.logs',
  audit: 'admin.nav.audit',
}

const PAGE_ICON: Readonly<Record<AdminNavPage['id'], LucideIcon>> = {
  dashboard: LayoutDashboardIcon,
  support: MessagesSquareIcon,
  storyComments: MessageSquareWarningIcon,
  logs: ActivityIcon,
  exams: ClipboardListIcon,
  templates: LayoutTemplateIcon,
  examFormats: FileStackIcon,
  examFrames: LayersIcon,
  ebooks: LibraryBigIcon,
  stories: BookOpenIcon,
  curated: BookMarkedIcon,
  media: ImageIcon,
  tags: TagsIcon,
  sources: FolderKanbanIcon,
  users: UsersIcon,
  roles: ShieldCheckIcon,
  organizations: Building2Icon,
  premium: CoinsIcon,
  catalogue: DatabaseIcon,
  settings: SettingsIcon,
  audit: HistoryIcon,
}

function useCloseMobileMenu() {
  const { setOpenMobile } = useSidebar()
  return () => setOpenMobile(false)
}

function MenuLink({ to, exact, isActive, tooltip, children }: { to: string; exact?: boolean; isActive?: boolean; tooltip?: string; children: ReactNode }) {
  const closeMenu = useCloseMobileMenu()
  return (
    <SidebarMenuButton isActive={isActive} tooltip={tooltip} render={<Link to={to} activeOptions={exact === undefined ? undefined : { exact }} onClick={closeMenu} />}>
      {children}
    </SidebarMenuButton>
  )
}

function TierNav({ tiers, current, counts }: { tiers: readonly AdminNavTierBlock[]; current: AdminNavPage | null; counts: AdminNavBadgeCounts | null }) {
  const t = useT()
  const { state, isMobile } = useSidebar()
  const collapsed = state === 'collapsed' && !isMobile
  return (
    <>
      {tiers.map((block) => (
        <SidebarGroup key={block.tier}>
          <SidebarGroupLabel>{t(TIER_LABEL[block.tier])}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {block.pages.map((page) => {
                const Icon = PAGE_ICON[page.id]
                const label = t(PAGE_LABEL[page.id])
                const badge = navBadgeCount(page, counts)
                const badgeText = badge > 99 ? '99+' : String(badge)
                const tooltip = badge > 0 ? `${label} (${badgeText})` : label
                return (
                  <SidebarMenuItem key={page.id}>
                    <MenuLink to={`${SITE_HOME.admin}${page.path}`} exact={page.exact} isActive={page.id === current?.id} tooltip={tooltip}>
                      <Icon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {!collapsed && badge > 0 ? (
                        <span className="ml-auto shrink-0 rounded-full bg-chip px-2 py-0.5 type-meta tabular-nums text-foreground">
                          {badgeText}
                        </span>
                      ) : null}
                    </MenuLink>
                    {collapsed && badge > 0 ? (
                      <span aria-hidden="true" className="pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-primary" />
                    ) : null}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  )
}

function LogoLink({ label }: { label: string }) {
  const closeMenu = useCloseMobileMenu()
  const { state, isMobile } = useSidebar()
  const collapsed = state === 'collapsed' && !isMobile
  return (
    <Link to="/admin" activeOptions={{ exact: true }} aria-label={label} onClick={closeMenu} className="flex min-h-11 w-fit items-center rounded-2xl">
      {collapsed ? <LogoMark className="size-7" /> : <Logo />}
    </Link>
  )
}

function HeaderBreadcrumbs({ crumbs, detailTitle }: { crumbs: readonly AdminCrumb[]; detailTitle: string }) {
  const t = useT()
  return (
    <nav aria-label={t('admin.nav.breadcrumb')} className="hidden min-w-0 flex-1 items-center md:flex">
      <ol className="flex min-w-0 items-center gap-1.5 type-label text-muted-foreground">
        {crumbs.map((crumb, index) => {
          const text =
            crumb.kind === 'home'
              ? t('admin.nav.dashboard')
              : crumb.kind === 'page'
                ? t(PAGE_LABEL[crumb.pageId])
                : detailTitle || t('admin.nav.detail')
          return (
            <Fragment key={`${crumb.kind}:${crumb.to}`}>
              {index > 0 ? <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-subtle-foreground" /> : null}
              <li className="min-w-0 truncate">
                {crumb.current ? (
                  <span aria-current="page" className="truncate text-foreground">
                    {text}
                  </span>
                ) : (
                  <Link to={crumb.to} className="truncate hover:text-foreground">
                    {text}
                  </Link>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}

function QuickCreateMenu({ pages }: { pages: readonly AdminNavPage[] }) {
  const t = useT()
  const navigate = useNavigate()
  const pageIds = new Set(pages.map((page) => page.id))
  const items: { id: string; label: MessageId; to: string; icon: LucideIcon }[] = [
    ...(pageIds.has('exams') ? [{ id: 'exam', label: 'admin.quickCreate.exam' as const, to: '/admin/exams', icon: ClipboardListIcon }] : []),
    ...(pageIds.has('ebooks') ? [{ id: 'ebook', label: 'admin.quickCreate.ebook' as const, to: '/admin/ebooks', icon: LibraryBigIcon }] : []),
    ...(pageIds.has('media') ? [{ id: 'media', label: 'admin.quickCreate.media' as const, to: '/admin/content/media', icon: UploadIcon }] : []),
    ...(pageIds.has('users') ? [{ id: 'user', label: 'admin.quickCreate.user' as const, to: '/admin/users', icon: UsersIcon }] : []),
  ]
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" className="hidden shrink-0 md:inline-flex" />}>
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.quickCreate.label')}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          {items.map((item) => {
            const Icon = item.icon
            return (
              <DropdownMenuItem key={item.id} onClick={() => void navigate({ to: item.to })}>
                <Icon aria-hidden="true" />
                {t(item.label)}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AdminFrame({ pages, children }: { pages: readonly AdminNavPage[]; children: ReactNode }) {
  const t = useT()
  const { pathname } = useLocation()
  const matches = useMatches()
  const immersive = matches.some((match) => match.staticData.immersive === true)
  const routeTitle = matches.findLast((match) => match.staticData.title !== undefined)?.staticData.title
  const current = pageOfPath(pathname, SITE_HOME.admin)
  const pageTitle = useFrameTitleState()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const togglePalette = () => setPaletteOpen((open) => !open)
  useCommandPaletteShortcut({ open: paletteOpen, onToggle: togglePalette, disabled: immersive })
  const badges = useAdminNavBadges(!immersive && pages.some((page) => page.id === 'dashboard'))
  const barTitle = pageTitle.title ?? t(routeTitle ?? (current === null ? 'nav.admin' : PAGE_LABEL[current.id]))
  const crumbs = adminBreadcrumbs(pathname, current, SITE_HOME.admin)

  if (immersive) return <AppFrame>{children}</AppFrame>

  return (
    <FrameTitleContext value={pageTitle.setTitle}>
      <SidebarProvider>
        <SkipLink />
        <Sidebar collapsible="icon" mobileTitle={t('admin.nav.menuTitle')} mobileDescription={t('admin.nav.menuDescription')}>
          <SidebarHeader className="h-12 justify-center px-3">
            <LogoLink label={t('nav.admin')} />
          </SidebarHeader>
          <SidebarSeparator />
          <SidebarContent data-admin-navigation="">
            <nav aria-label={t('admin.nav.label')}>
              <TierNav tiers={navTiers(pages)} current={current} counts={badges.counts} />
            </nav>
          </SidebarContent>
          <SidebarSeparator />
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <MenuLink to={SITE_HOME.client} tooltip={t('admin.site.client')}>
                  <ArrowLeftIcon aria-hidden="true" />
                  <span>{t('admin.site.client')}</span>
                </MenuLink>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset id={MAIN_CONTENT_ID} tabIndex={-1} className="min-w-0 outline-none">
          <header data-slot="admin-header" className="sticky top-0 z-30 flex h-13 items-center gap-2 border-b border-border bg-background/95 px-2 backdrop-blur-md md:h-12 md:gap-3 md:px-4">
            <SidebarTrigger variant="quiet" size="icon-sm" label={t('admin.nav.menuOpen')} />
            <p className="min-w-0 flex-1 truncate type-heading md:hidden">{barTitle}</p>
            <HeaderBreadcrumbs crumbs={crumbs} detailTitle={barTitle} />
            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" variant="quiet" size="icon" aria-label={t('nav.command.open')} className="md:hidden" onClick={() => setPaletteOpen(true)}>
                <SearchIcon aria-hidden="true" />
              </Button>
              <CommandPaletteTrigger label={t('nav.command.adminEntry')} className="hidden w-56 md:inline-flex lg:w-64" onClick={() => setPaletteOpen(true)} />
              <QuickCreateMenu pages={pages} />
            </div>
          </header>
          {children}
        </SidebarInset>
      </SidebarProvider>
      <AdminCommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} pages={pages} pageLabels={PAGE_LABEL} />
    </FrameTitleContext>
  )
}
