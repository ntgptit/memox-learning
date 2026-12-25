import { FileQuestionIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog, HUB_STAGE_BLOCK, HUB_STAGE_LIFT, HubStageWatermark } from '@/shared/ui'

import type { MediaCacheProgress } from '../data/exam-media-cache'
import type { ExamOverview, OpenAttempt } from '../data/exam-overview'
import type { ExamDownloadState, ExamMediaCacheError } from '../hooks/use-exam-download'
import type { StartChoice } from '../screens/exam-detail-model'

import { BACK_LINK, BackLinkContent, EXAM_FLAT_COLUMN, EXAM_FLAT_SHELL, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { ExamDetailStage, type AssignmentNotice } from './exam-detail-stage'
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
      <div data-launch-state="loading" aria-busy="true" className={EXAM_FLAT_SHELL}>
        <div className={cn(EXAM_FLAT_COLUMN, 'md:gap-8 md:pt-5')}>
          <div className={HUB_STAGE_LIFT}>
            <div data-part="band" aria-hidden="true" className={cn(HUB_STAGE_BLOCK, 'bg-stage-exam')}>
              <HubStageWatermark />
              <div className="relative flex flex-col gap-4 px-5 py-5 md:gap-5 md:px-10 md:py-8">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-12 w-48" />
              </div>
            </div>
          </div>
          <ExamRowsSkeleton rows={3} label={t('common.loading')} />
        </div>
      </div>
    )
  }
  if (status === 'error' || status === 'notFound' || overview === null) {
    return (
      <div data-launch-state={status} className={EXAM_FLAT_SHELL}>
        <div className={EXAM_FLAT_COLUMN}>
          <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
            <BackLinkContent label={t('exam.hub.title')} />
          </AppLink>
          {status === 'error' ? (
            <ExamLoadError title="exam.detail.errorTitle" online={props.online} onRetry={props.onRetry} />
          ) : (
            <Empty className="py-6 md:py-10">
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
        </div>
      </div>
    )
  }
  const tabLabel = { overview: t('exam.tab.overview'), history: props.historyCount > 0 ? t('exam.tab.historyCount', { count: props.historyCount }) : t('exam.tab.history'), words: t('exam.tab.words') }
  const tabs = TABS.filter((tab) => tab !== 'words' || overview.version.features.vocabularyDeckId !== null)
  const hasNotice = props.assignment.status !== 'none' || !overview.version.open
  return (
    <>
      <div data-launch-state="ready" className={EXAM_FLAT_SHELL}>
        <div className={cn(EXAM_FLAT_COLUMN, 'md:pt-5')}>
          <ExamDetailStage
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
          {hasNotice ? (
            <div className="flex flex-col gap-3">
              {props.assignment.status === 'missing' ? (
                <Alert>
                  <AlertDescription>{t('exam.assignment.missing')}</AlertDescription>
                </Alert>
              ) : props.assignment.status === 'ready' ? (
                <Alert>
                  <AlertTitle>{props.assignment.label}</AlertTitle>
                  <AlertDescription>{props.assignment.blocked ?? props.assignment.detail}</AlertDescription>
                </Alert>
              ) : null}
              {overview.version.open ? null : (
                <Alert>
                  <AlertDescription>{t('exam.detail.closed')}</AlertDescription>
                </Alert>
              )}
            </div>
          ) : null}
          <Tabs value={tabs.includes(props.tab) ? props.tab : 'overview'} onValueChange={(value: ExamTab) => props.onTabChange(value)} className="gap-4 md:gap-5">
            <TabsList variant="line" aria-label={t('exam.detail.tabs')} data-part="cl/seg">
              {tabs.map((tab, index) => (
                <TabsTrigger key={tab} value={tab} data-part={`cl/seg/${nth('a', index)}`}>
                  {tabLabel[tab]}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="overview">{props.overviewTab}</TabsContent>
            <TabsContent value="history">{props.historyTab}</TabsContent>
            {tabs.includes('words') ? <TabsContent value="words">{props.wordsTab}</TabsContent> : null}
          </Tabs>
        </div>
      </div>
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
