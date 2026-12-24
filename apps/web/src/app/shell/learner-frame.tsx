import { Link, useLocation, useMatches } from '@tanstack/react-router'
import { ChevronLeftIcon, SearchIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { useTeachingAccess } from '@/features/classes'
import type { MessageId } from '@/l10n/messages'
import { FrameTitleContext, useFrameTitleState } from '@/shared/hooks/use-frame-title'
import { useGoBack } from '@/shared/hooks/use-go-back'
import { useT } from '@/shared/hooks/use-t'
import { AppFrame, Logo, LogoMark, PhoneBar, PhoneBarTitle, SyncStatusPopover, TabBar, TabBarItemContent, tabBarLinkVariants, TopBar, TopBarNav, topBarLinkVariants } from '@/shared/ui'
import { CommandPaletteTrigger } from '@/shared/ui/app/command-palette'
import { useCommandPaletteShortcut } from '@/shared/ui/app/use-command-palette-shortcut'

import type { NavPageId } from '../router'

import { AccountMenu, PhoneAccountLink } from './account-menu'
import { AREA_ICON } from './area-icons'
import { LearnerCommandPalette } from './learner-command-palette'
import { areaOfPage, LEARNER_AREAS, PAGE_TITLE, phoneTabAreas, phoneTabOf, rootAreaOf, topBarAreas } from './nav-map'
import { NotificationBell } from './notification-bell'
import { useReadHub } from './read-area-memory'
import { useFrameSync } from './use-frame-sync'
import { useSyncSummary } from './use-sync-summary'
import { useWarmTabs } from './use-warm-tabs'

function useFrameRoute(): { page: NavPageId | undefined; title: MessageId | undefined; immersive: boolean; form: boolean } {
  const matches = useMatches()
  const data = matches.map((match) => match.staticData)
  return {
    page: data.findLast((item) => item.nav !== undefined)?.nav,
    title: data.findLast((item) => item.title !== undefined)?.title,
    immersive: data.some((item) => item.immersive === true),
    form: data.some((item) => item.form === true),
  }
}

export function LearnerFrame({ children }: { children: ReactNode }) {
  const t = useT()
  const { pathname } = useLocation()
  const goBack = useGoBack()
  const { page, title, immersive, form } = useFrameRoute()
  const access = useTeachingAccess()
  const canTeach = access.status === 'ready' && access.canTeach
  const frameSync = useFrameSync()
  const { notice } = frameSync
  const [desktopSyncOpen, setDesktopSyncOpen] = useState(false)
  const [phoneSyncOpen, setPhoneSyncOpen] = useState(false)
  const syncVisible = frameSync.status !== 'synced'
  const [prevSyncVisible, setPrevSyncVisible] = useState(syncVisible)
  if (prevSyncVisible !== syncVisible) {
    setPrevSyncVisible(syncVisible)
    if (!syncVisible) {
      setDesktopSyncOpen(false)
      setPhoneSyncOpen(false)
    }
  }
  const activeDesktopSyncOpen = syncVisible && desktopSyncOpen
  const activePhoneSyncOpen = syncVisible && phoneSyncOpen
  const syncSummary = useSyncSummary(frameSync, activeDesktopSyncOpen || activePhoneSyncOpen)
  const readHub = useReadHub(pathname)
  const pageTitle = useFrameTitleState()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const togglePalette = () => setPaletteOpen((open) => !open)
  useCommandPaletteShortcut({ open: paletteOpen, onToggle: togglePalette, disabled: immersive })
  useWarmTabs()

  if (immersive) return <AppFrame>{children}</AppFrame>

  const current = areaOfPage(page)
  const phoneCurrent = phoneTabOf(current)
  const phoneTabs = phoneTabAreas(readHub)
  const root = rootAreaOf(pathname)

  const syncStatus = syncSummary.status
  const syncDescriptionKey: MessageId =
    syncStatus === 'offline'
      ? 'sync.popover.description.offline'
      : syncStatus === 'error'
        ? 'sync.popover.description.error'
        : syncStatus === 'localOnly'
          ? 'sync.popover.description.localOnly'
          : 'sync.popover.description.syncing'
  const syncStatusLabel = syncStatus === undefined ? '' : t(`sync.${syncStatus}`)
  const syncOffline =
    syncSummary.offline.status === 'ready'
      ? { status: 'ready' as const, exams: syncSummary.offline.content.exams, ebooks: syncSummary.offline.content.ebooks }
      : { status: syncSummary.offline.status }
  const renderSyncPopover = (open: boolean, onOpenChange: (next: boolean) => void) => (
    <SyncStatusPopover
      status={syncStatus}
      pendingChanges={syncSummary.pendingChanges}
      open={open}
      onOpenChange={onOpenChange}
      offline={syncOffline}
      labels={{
        triggerLabel: t('sync.popover.trigger', { status: syncStatusLabel }),
        statusTitle: syncStatusLabel,
        statusDescription: t(syncDescriptionKey),
        pendingLabel: t('sync.popover.pendingLabel'),
        pendingCount: String(syncSummary.pendingChanges),
        offlineHeading: t('sync.popover.offlineHeading'),
        offlineExamsLabel: t('sync.popover.offlineExams'),
        offlineExamsCount: String(syncOffline.exams ?? 0),
        offlineEbooksLabel: t('sync.popover.offlineEbooks'),
        offlineEbooksCount: String(syncOffline.ebooks ?? 0),
        offlineError: t('sync.popover.offlineError'),
      }}
    />
  )

  const topBar = (
    <TopBar>
      <Link to="/study" aria-label={t('nav.home')} className="inline-flex min-h-11 min-w-11 shrink-0 items-center rounded-2xl">
        <LogoMark className="size-7 text-logo lg:hidden" />
        <Logo className="hidden lg:inline-flex" />
      </Link>
      <TopBarNav aria-label={t('nav.main')}>
        {topBarAreas(canTeach).map((area) => (
          <Link
            key={area.id}
            to={area.to}
            aria-current={area.id === current ? 'page' : undefined}
            className={topBarLinkVariants({ active: area.id === current, className: area.id === 'teach' ? 'large-type:max-lg:hidden' : undefined })}
          >
            {t(area.label)}
          </Link>
        ))}
      </TopBarNav>
      <CommandPaletteTrigger label={t('nav.searchEntry')} className="ml-auto hidden w-64 large-type:w-56 xl:inline-flex" onClick={() => setPaletteOpen(true)} />
      <div className="ml-auto flex shrink-0 items-center gap-1 xl:ml-0">
        <Button type="button" variant="quiet" size="icon" className="xl:hidden" aria-label={t('nav.command.open')} onClick={() => setPaletteOpen(true)}>
          <SearchIcon aria-hidden="true" />
        </Button>
        {renderSyncPopover(activeDesktopSyncOpen, setDesktopSyncOpen)}
        <NotificationBell notice={notice} />
        <AccountMenu canTeach={canTeach} />
      </div>
    </TopBar>
  )

  const phoneBar = (
    <PhoneBar>
      {root?.id === 'study' ? (
        <Link to="/study" aria-label={t('nav.home')} className="mr-auto inline-flex min-h-11 min-w-11 items-center rounded-2xl">
          <Logo />
        </Link>
      ) : root !== null ? (
        <PhoneBarTitle root>{t(root.label)}</PhoneBarTitle>
      ) : (
        <>
          <Button variant="quiet" size="icon" className="-ml-3" aria-label={t('common.back')} onClick={() => goBack({ to: LEARNER_AREAS.find((area) => area.id === current)?.to ?? '/study' })}>
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <PhoneBarTitle>{pageTitle.title ?? t(title ?? (page === undefined ? 'app.name' : PAGE_TITLE[page]))}</PhoneBarTitle>
        </>
      )}
      <Link to="/search" aria-label={t('nav.search')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
        <SearchIcon aria-hidden="true" />
      </Link>
      {renderSyncPopover(activePhoneSyncOpen, setPhoneSyncOpen)}
      <NotificationBell notice={notice} />
      <PhoneAccountLink />
    </PhoneBar>
  )

  const tabBar = form ? undefined : (
    <TabBar aria-label={t('nav.main')}>
      {phoneTabs.map((area) => (
        <Link key={area.id} to={area.to} aria-current={area.id === phoneCurrent ? 'page' : undefined} className={tabBarLinkVariants({ active: area.id === phoneCurrent })}>
          <TabBarItemContent icon={AREA_ICON[area.id]} label={t(area.label)} active={area.id === phoneCurrent} />
        </Link>
      ))}
    </TabBar>
  )

  return (
    <FrameTitleContext value={pageTitle.setTitle}>
      <AppFrame topBar={topBar} phoneBar={phoneBar} tabBar={tabBar}>
        {children}
      </AppFrame>
      <LearnerCommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </FrameTitleContext>
  )
}
