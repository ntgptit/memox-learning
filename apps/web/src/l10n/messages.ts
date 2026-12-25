import type { AppLocale } from './locales'
import * as adminContent from './messages/admin-content'
import * as adminSystem from './messages/admin-system'
import * as auth from './messages/auth'
import * as autoplay from './messages/autoplay'
import * as cards from './messages/cards'
import * as classes from './messages/classes'
import * as curated from './messages/curated'
import * as decks from './messages/decks'
import * as ebooks from './messages/ebooks'
import * as exams from './messages/exams'
import * as help from './messages/help'
import * as importExport from './messages/import'
import * as notifications from './messages/notifications'
import * as reading from './messages/reading'
import * as review from './messages/review'
import * as settings from './messages/settings'
import * as shell from './messages/shell'
import * as stats from './messages/stats'
import * as stories from './messages/stories'
import * as study from './messages/study'
import * as support from './messages/support'

const areas = [adminContent, adminSystem, auth, autoplay, cards, classes, curated, decks, ebooks, exams, help, importExport, notifications, reading, review, settings, shell, stats, stories, study, support] as const

const vi = Object.assign({}, ...areas.map((area) => area.vi)) as typeof adminContent.vi &
  typeof adminSystem.vi &
  typeof auth.vi &
  typeof autoplay.vi &
  typeof cards.vi &
  typeof classes.vi &
  typeof curated.vi &
  typeof decks.vi &
  typeof ebooks.vi &
  typeof exams.vi &
  typeof help.vi &
  typeof importExport.vi &
  typeof notifications.vi &
  typeof reading.vi &
  typeof review.vi &
  typeof settings.vi &
  typeof shell.vi &
  typeof stats.vi &
  typeof stories.vi &
  typeof study.vi &
  typeof support.vi

export type MessageId = keyof typeof vi
export type Messages = Record<MessageId, string>

const en = Object.assign({}, ...areas.map((area) => area.en)) as Messages
const ko = Object.assign({}, ...areas.map((area) => area.ko)) as Messages

export const MESSAGES: Record<AppLocale, Messages> = { vi, en, ko }

export const MESSAGE_AREAS = { adminContent, adminSystem, auth, autoplay, cards, classes, curated, decks, ebooks, exams, help, importExport, notifications, reading, review, settings, shell, stats, stories, study, support } as const

export { DEFAULT_LOCALE, SUPPORTED_LOCALES, type AppLocale } from './locales'
