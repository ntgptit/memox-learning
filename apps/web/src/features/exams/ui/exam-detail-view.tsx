import { useEffect, useRef, type ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog } from '@/shared/ui'

import type { MediaCacheProgress } from '../data/exam-media-cache'
import type { ExamOverview, OpenAttempt } from '../data/exam-overview'
import type { ExamDownloadState, ExamMediaCacheError } from '../hooks/use-exam-download'
import type { StartChoice } from '../screens/exam-detail-model'

import { BACK_LINK, BackLinkContent, EXAM_BENTO_CARD, EXAM_PAGE_SHELL, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'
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
      <div className={EXAM_PAGE_SHELL}>
        <div className={EXAM_STAGE_COLUMN}>
          <section data-part="band" className={EXAM_STAGE_BAND}>
            <div className="px-4 py-8 md:px-10 md:py-12" />
          </section>
        </div>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          <ExamFramedRowsSkeleton count={3} label={t('common.loading')} />
        </div>
      </div>
    )
  }
  if (status === 'error' || status === 'notFound' || overview === null) {
    return (
      <div className={EXAM_PAGE_SHELL}>
        <div className={EXAM_STAGE_COLUMN}>
          <section data-part="band" className={EXAM_STAGE_BAND}>
            <div className="flex flex-col gap-3 px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-10">
              <AppLink to="/exams" className={cn(BACK_LINK, 'self-start')}>
                <BackLinkContent label={t('exam.hub.title')} />
              </AppLink>
            </div>
          </section>
        </div>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          <div className={EXAM_BENTO_CARD}>
            {status === 'error' ? (
              <ExamLoadError title="exam.detail.errorTitle" online={props.online} onRetry={props.onRetry} />
            ) : (
              <Empty>
                <EmptyHeader>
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
      </div>
    )
  }
  const tabLabel = { overview: t('exam.tab.overview'), history: props.historyCount > 0 ? t('exam.tab.historyCount', { count: props.historyCount }) : t('exam.tab.history'), words: t('exam.tab.words') }
  const tabs = TABS.filter((tab) => tab !== 'words' || overview.version.features.vocabularyDeckId !== null)
  return (
    <div className={EXAM_PAGE_SHELL}>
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
      <div className="mx-auto w-full max-w-312 px-4 pt-8 md:px-6 md:pt-10">
        <div className="rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-8">
          <Tabs value={tabs.includes(props.tab) ? props.tab : 'overview'} onValueChange={(value: ExamTab) => props.onTabChange(value)}>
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
    </div>
  )
}
