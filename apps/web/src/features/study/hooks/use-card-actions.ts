import { useMemo } from 'react'

import { ProgressMaintenanceRepository } from '@/features/srs'
import { useClipboard } from '@/shared/hooks/use-clipboard'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { copyCardText } from '../domain/copy-card-text'
import type { SessionCard } from '../domain/session-card'

const log = createLogger('card-actions')

export function useCardActions(database: SqlDatabase | null) {
  const t = useT()
  const toast = useToast()
  const { copy: writeClipboard } = useClipboard()
  return useMemo(() => {
    const fail = (message: string, error: unknown) => {
      log.error(message, error)
      toast.add({ title: t('study.card.actionFailed'), type: 'error', priority: 'high' })
    }
    const copyText = (text: string) =>
      void writeClipboard(text).then((done) =>
        done ? toast.add({ title: t('study.card.copied'), type: 'success' }) : fail('copying the card failed', new Error('the browser refused the copy')),
      )
    const write = (cardId: string, excluded: boolean) => new ProgressMaintenanceRepository(database as SqlDatabase).setExcluded([cardId], excluded)
    return {
      exclude: (card: SessionCard) => {
        if (database === null) return
        write(card.cardId, true).then(
          () => toast.add({ title: t('study.card.excluded'), type: 'success' }),
          (error: unknown) => fail('excluding the card failed', error),
        )
      },
      copy: (card: SessionCard) => {
        copyText(`${card.front.text}\t${card.back.text}`)
      },
      setHidden: (card: SessionCard, hidden: boolean, onChanged: (cardId: string, hidden: boolean) => void) => {
        if (database === null) return
        write(card.cardId, hidden).then(
          () => {
            onChanged(card.cardId, hidden)
            toast.add({
              title: t(hidden ? 'study.menu.hiddenToast' : 'study.menu.shownToast'),
              type: 'info',
              actionProps: {
                children: t('study.menu.undo'),
                onClick: () => {
                  write(card.cardId, !hidden).then(
                    () => onChanged(card.cardId, !hidden),
                    (error: unknown) => fail('undoing the hiding of the card failed', error),
                  )
                },
              },
            })
          },
          (error: unknown) => fail('hiding the card failed', error),
        )
      },
      copyWord: (card: SessionCard) => {
        const text = copyCardText(
          { text: card.front.text, ...(card.front.transcription === undefined ? {} : { transcription: card.front.transcription }) },
          { text: card.back.text, ...(card.back.transcription === undefined ? {} : { transcription: card.back.transcription }) },
        )
        copyText(text)
      },
    }
  }, [database, t, toast, writeClipboard])
}
