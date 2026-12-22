import { FileQuestionIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog, SectionSurface, StagePageShell } from '@/shared/ui'

import type { MediaCacheProgress } from '../data/exam-media-cache'
import type { ExamOverview, OpenAttempt } from '../data/exam-overview'
import type { ExamDownloadState, ExamMediaCacheError } from '../hooks/use-exam-download'
import type { StartChoice } from '../screens/exam-detail-model'

import { BACK_LINK, BackLinkContent, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamDetailBand, ExamDetailTray, type AssignmentNotice } from './exam-detail-stage'
import { ExamRunningDialog, type ExamRunningDialogProps } from './exam-running-dialog'
import { ExamSettingsSheet, type ExamSettingsSheetProps } from './exam-settings-sheet'
import { ExamDownloadDialog, type ExamDownloadDialogProps } from './exam-start-dialogs'
import { formatExamBytes } from './exam-ui'
import { nth } from './use-part-names'

export type ExamTab = 'overview' | 'history' | 'words'
const TABS: readonly ExamTab[] = ['overview', 'history', 'words']

export type { AssignmentNotice }

export interface ExamDetailViewProps {
  status: 'loading' | 'error' | 'notFound' | 'ready'
  online: boolean
  onRetry: () => void
  overview: ExamOverview | null
  formatName: string | null
  choices: readonly StartChoice[]
  running: OpenAttempt | null
  onStartRequest: (choice: StartChoice | null) => void
  download: ExamDownloadState
  mediaProgress?: MediaCacheProgress | null
  mediaCached?: boolean
  offlineMediaBytes?: number
  mediaError?: ExamMediaCacheError | null
  softLimitConfirm?: { usedBytes: number | null; onDismiss: () => void; onConfirm: () => void }
  onDownloadRequest: () => void
  onRemoveDownload: () => Promise<void>
  assignment: AssignmentNotice
  tab: ExamTab
  onTabChange: (tab: ExamTab) => void
  historyCount: number
  overviewTab: ReactNode
  historyTab: ReactNode
  wordsTab: ReactNode
  startDialog: ExamSettingsSheetProps
  runningDialog: ExamRunningDialogProps
  downloadDialog: ExamDownloadDialogProps
}

export function ExamDetailView(props: ExamDetailViewProps) {
  const t = useT()
  const shownQuotaRef = useRef(false)
  useEffect(() => {
    if (props.mediaError === 'quota' && !shownQuotaRef.current) {
      shownQuotaRef.current = true
      toast.add({ title: t('exam.download.quotaError'), type: 'error', priority: 'high' })
    } else if (props.mediaError !== 'quota') {
      shownQuotaRef.current = false
    }
  }, [props.mediaError, t])
  const { status, overview } = props
  if (status === 'loading') {
    return (
      <StagePageShell
        launchState="loading"
        ariaBusy
        tone="exam"
        bandClassName="px-4 pt-4 pb-12 md:px-10 md:pt-8 md:pb-16"
        band={
          <div aria-hidden="true" className="flex flex-col gap-3">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        }
        tray={
          <SectionSurface surface="tray" aria-hidden="true" className="flex flex-col gap-4 p-5 md:p-6">
            <Skeleton className="h-12 w-full" />
          </SectionSurface>
        }
        bodyClassName="gap-6 pt-8 md:pt-10"
      >
        <SectionSurface className="p-5 md:p-6">
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        </SectionSurface>
      </StagePageShell>
    )
  }
  if (status === 'error' || status === 'notFound' || overview === null) {
    return (
      <StagePageShell
        launchState={status}
        tone="exam"
        bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-10"
        band={
          <div className="flex flex-col gap-3">
            <AppLink to="/exams" className={cn(BACK_LINK, 'self-start')}>
              <BackLinkContent label={t('exam.hub.title')} />
            </AppLink>
          </div>
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        <SectionSurface className={status === 'error' ? 'p-5 md:p-6' : 'p-6 md:p-10'}>
          {status === 'error' ? (
            <ExamLoadError title="exam.detail.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileQuestionIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.detail.notFoundTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.detail.notFoundBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                  {t('exam.backToExams')}
                </AppLink>
              </EmptyContent>
            </Empty>
          )}
        </SectionSurface>
      </StagePageShell>
    )
  }
  const tabLabel = { overview: t('exam.tab.overview'), history: props.historyCount > 0 ? t('exam.tab.historyCount', { count: props.historyCount }) : t('exam.tab.history'), words: t('exam.tab.words') }
  const tabs = TABS.filter((tab) => tab !== 'words' || overview.version.features.vocabularyDeckId !== null)
  return (
    <>
      <StagePageShell
        launchState="ready"
        tone="exam"
        bandClassName="px-4 pt-4 pb-10 md:px-10 md:pt-6 md:pb-14"
        band={<ExamDetailBand overview={overview} formatName={props.formatName} />}
        tray={
          <ExamDetailTray
            overview={overview}
            formatName={props.formatName}
            choices={props.choices}
            running={props.running}
            onStartRequest={props.onStartRequest}
            download={props.download}
            mediaProgress={props.mediaProgress}
            mediaCached={props.mediaCached}
            offlineMediaBytes={props.offlineMediaBytes}
            onDownloadRequest={props.onDownloadRequest}
            onRemoveDownload={props.onRemoveDownload}
            assignment={props.assignment}
          />
        }
        bodyClassName="gap-6 pt-8 md:pt-10"
      >
        <Tabs value={tabs.includes(props.tab) ? props.tab : 'overview'} onValueChange={(value: ExamTab) => props.onTabChange(value)} className="gap-6">
          <div className="border-b border-border">
            <TabsList variant="line" aria-label={t('exam.detail.tabs')} data-part="cl/seg">
              {tabs.map((tab, index) => (
                <TabsTrigger key={tab} value={tab} data-part={`cl/seg/${nth('a', index)}`}>
                  {tabLabel[tab]}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value="overview">{props.overviewTab}</TabsContent>
          <TabsContent value="history">{props.historyTab}</TabsContent>
          {tabs.includes('words') ? <TabsContent value="words">{props.wordsTab}</TabsContent> : null}
        </Tabs>
      </StagePageShell>
      <ExamSettingsSheet {...props.startDialog} />
      <ExamRunningDialog {...props.runningDialog} />
      <ExamDownloadDialog {...props.downloadDialog} />
      {props.softLimitConfirm === undefined ? null : (
        <ConfirmDialog
          open={props.softLimitConfirm.usedBytes !== null}
          onOpenChange={(open) => {
            if (!open) props.softLimitConfirm?.onDismiss()
          }}
          title={t('exam.download.softLimitTitle')}
          description={t('exam.download.softLimitBody', { size: formatExamBytes(props.softLimitConfirm.usedBytes ?? 0) })}
          confirmLabel={t('exam.download.softLimitConfirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={props.softLimitConfirm.onConfirm}
        />
      )}
    </>
  )
}
