import { ArrowUpDownIcon, CalendarDaysIcon, CircleXIcon, WifiOffIcon } from 'lucide-react'

import { Alert, AlertTitle } from '@/components/ui/alert'
import type { RepeatOrder, WrongAnswerAction } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'

import { ActionSettingRow, SelectSettingRow, SettingSection } from './setting-rows'

const ACTIONS: readonly WrongAnswerAction[] = ['move_to_first_box', 'move_to_previous_box', 'reset_to_new']
const ORDERS: readonly RepeatOrder[] = ['ascending', 'descending']
const MIXED = 'mixed'

function parseIntervalsScale(summary: string): { first: number; min: number; last: number; max: number } | null {
  const match = summary.match(/(\d+)\D+(\d+)\D+(\d+)/)
  if (match === null) return null
  const last = Number(match[1])
  const min = Number(match[2])
  const max = Number(match[3])
  if (!Number.isFinite(last) || !Number.isFinite(min) || !Number.isFinite(max) || last < 1) return null
  return { first: 1, min, last, max }
}

export interface ReviewViewProps {
  repeatOrder: RepeatOrder
  boxes: {
    wrongAnswerAction: WrongAnswerAction | null
    intervalsSummary: string
    scaleBounds?: { count: number; min: number; max: number }
  } | null
  onRepeatOrder: (order: RepeatOrder) => void
  onWrongAction: (action: WrongAnswerAction) => void
  onOpenIntervals: () => void
}

export function ReviewView({ repeatOrder, boxes, onRepeatOrder, onWrongAction, onOpenIntervals }: ReviewViewProps) {
  const t = useT()
  const wrong = boxes?.wrongAnswerAction ?? null
  const scale =
    boxes === null
      ? null
      : boxes.scaleBounds !== undefined
        ? { first: 1, min: boxes.scaleBounds.min, last: boxes.scaleBounds.count, max: boxes.scaleBounds.max }
        : parseIntervalsScale(boxes.intervalsSummary)
  const scaleHint = scale === null ? undefined : t('settings.srs.scaleHint', scale)
  const actionItems = [...(wrong === null ? [{ value: MIXED, label: t('settings.srs.mixed') }] : []), ...ACTIONS.map((action) => ({ value: action, label: t(`settings.srs.action.${action}`) }))]
  return (
    <>
      {boxes === null ? (
        <Alert>
          <WifiOffIcon aria-hidden="true" />
          <AlertTitle>{t('settings.srs.notSynced')}</AlertTitle>
        </Alert>
      ) : null}
      <SettingSection label={t('settings.srs.boxes')} part="sgl" groupPart="settings-group" footer={scaleHint}>
        {boxes === null ? null : (
          <ActionSettingRow part="settings-group/row" icon={CalendarDaysIcon} tone="vocab" title={t('settings.srs.intervals')} description={boxes.intervalsSummary} onClick={onOpenIntervals} />
        )}
        <SelectSettingRow
          part="settings-group/row-2"
          icon={ArrowUpDownIcon}
          tone="vocab"
          title={t('settings.srs.repeatOrder')}
          items={ORDERS.map((order) => ({ value: order, label: t(`settings.srs.repeatOrder.${order}`) }))}
          value={repeatOrder}
          onValueChange={onRepeatOrder}
        />
        {boxes === null ? null : (
          <SelectSettingRow
            part="settings-group/row-3"
            icon={CircleXIcon}
            tone="vocab"
            title={t('settings.srs.wrongAction')}
            description={t('settings.srs.wrongActionHint')}
            items={actionItems}
            value={wrong ?? MIXED}
            onValueChange={(value) => value !== MIXED && onWrongAction(value as WrongAnswerAction)}
          />
        )}
      </SettingSection>
    </>
  )
}
