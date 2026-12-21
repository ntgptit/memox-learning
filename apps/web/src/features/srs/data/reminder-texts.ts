import type { MessageId } from '@/l10n/messages'

import type { ReminderNotification } from '../domain/reminder-plan'

export type FormatMessage = (id: MessageId, values?: Record<string, string | number>) => string

export const REMINDER_BODY_MAX_DECKS = 3

export interface ReminderTexts {
  title(notification: ReminderNotification): string
  body(notification: ReminderNotification): string
  channel: { name: string; description: string }
}

export function reminderTexts(format: FormatMessage): ReminderTexts {
  return {
    title: (notification) => format('reminder.title', { cards: notification.total, decks: notification.decks.length }),
    body: (notification) => {
      const shown = notification.decks.slice(0, REMINDER_BODY_MAX_DECKS).map((deck) => format('reminder.deckLine', { deck: deck.name, count: deck.count }))
      const hidden = notification.decks.length - shown.length
      return [...shown, ...(hidden > 0 ? [format('reminder.moreDecks', { count: hidden })] : [])].join('\n')
    },
    channel: { name: format('reminder.channelName'), description: format('reminder.channelDescription') },
  }
}
