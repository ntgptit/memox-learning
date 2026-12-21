import type { MessageId } from '@/l10n/messages'

export interface HelpTopic {
  id: string
  title: MessageId
  body: MessageId
}

export const HELP_TOPICS: readonly HelpTopic[] = [
  { id: 'learn', title: 'help.learn.title', body: 'help.learn.body' },
  { id: 'review', title: 'help.review.title', body: 'help.review.body' },
  { id: 'boxes', title: 'help.boxes.title', body: 'help.boxes.body' },
  { id: 'offline', title: 'help.offline.title', body: 'help.offline.body' },
  { id: 'signOut', title: 'help.signOut.title', body: 'help.signOut.body' },
]

export const FIRST_TOPIC = 'learn'
