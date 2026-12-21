import type { SessionCard } from '../domain/session-card'
import type { StudyGameSettings } from '../ui/study-game-settings-dialog'

export interface SessionMenuConfig {
  hiddenIds: ReadonlySet<string>
  onToggleHidden: (card: SessionCard, hidden: boolean) => void
  onCopy: (card: SessionCard) => void
  onOpen?: (card: SessionCard | undefined) => void
  autoRead: boolean
  canRead: boolean
  onToggleAutoRead: () => void
  onSaveSettings: (settings: StudyGameSettings, card: SessionCard) => Promise<void>
}
