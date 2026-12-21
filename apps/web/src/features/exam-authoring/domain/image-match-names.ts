import type { useT } from '@/shared/hooks/use-t'

import type { ImageSlot } from './image-match'

export const slotName = (t: ReturnType<typeof useT>, slot: ImageSlot): string =>
  slot.option === null ? t('admin.exams.images.slot.question', { number: slot.questionNumber }) : t('admin.exams.images.slot.option', { number: slot.questionNumber, option: slot.option })

