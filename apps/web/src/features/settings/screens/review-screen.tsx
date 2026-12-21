import { useState } from 'react'

import { DEFAULT_REPEAT_ORDER, msToDays, SRS_LEARNING_POSITIONS, SrsSettingsRepository, type SrsLearningPosition } from '@/features/srs'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { ReviewView } from '../ui/review-view'
import { SrsIntervalsDialog } from '../ui/srs-intervals-dialog'

import type { SettingsData } from './use-settings-data'

const log = createLogger('srs-settings')
const SRS_TABLES = ['srs_boxes'] as const
const FIRST_BOX = SRS_LEARNING_POSITIONS[0] ?? 1
const LAST_BOX = SRS_LEARNING_POSITIONS[SRS_LEARNING_POSITIONS.length - 1] ?? 7

export function ReviewScreen({ data }: { data: SettingsData }) {
  const t = useT()
  const toast = useToast()
  const { database } = data
  const read = useLiveRead(database, (db) => new SrsSettingsRepository(db).load(), SRS_TABLES)
  const [intervalsOpen, setIntervalsOpen] = useState(false)
  const settings = read.status === 'ready' ? read.data : null

  const failed = (what: string) => (error: unknown) => {
    log.error(`saving ${what} failed`, error)
    toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
  }
  const saveIntervals = async (intervals: Readonly<Record<SrsLearningPosition, number>>) => {
    if (database === null) throw new Error('no database')
    try {
      await new SrsSettingsRepository(database).saveIntervals(intervals)
      toast.add({ title: t('settings.srs.saved'), type: 'success' })
    } catch (error) {
      failed('review intervals')(error)
      throw error
    }
  }

  return (
    <>
      <ReviewView
        repeatOrder={data.values?.['srs.repeat_order'] ?? DEFAULT_REPEAT_ORDER}
        boxes={
          settings === null
            ? null
            : {
                wrongAnswerAction: settings.wrongAnswerAction,
                intervalsSummary: t('settings.srs.intervalsSummary', { count: SRS_LEARNING_POSITIONS.length, min: msToDays(settings.intervals[FIRST_BOX]), max: msToDays(settings.intervals[LAST_BOX]) }),
                scaleBounds: {
                  count: SRS_LEARNING_POSITIONS.length,
                  min: msToDays(settings.intervals[FIRST_BOX]),
                  max: msToDays(settings.intervals[LAST_BOX]),
                },
              }
        }
        onRepeatOrder={(order) => data.save('srs.repeat_order', order)}
        onWrongAction={(action) => {
          if (database !== null) void new SrsSettingsRepository(database).saveWrongAnswerAction(action).catch(failed('the wrong-answer action'))
        }}
        onOpenIntervals={() => setIntervalsOpen(true)}
      />
      {settings === null ? null : <SrsIntervalsDialog open={intervalsOpen} onOpenChange={setIntervalsOpen} intervals={settings.intervals} onSave={saveIntervals} />}
    </>
  )
}
