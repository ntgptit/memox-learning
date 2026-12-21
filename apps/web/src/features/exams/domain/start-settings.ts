import type { AttemptSettings } from './attempt-settings'
import type { AttemptMode, Skill } from './exam-model'

export interface StartOption {
  mode: AttemptMode
  skill: Skill | null
}

export interface StartPreferences {
  startMode: AttemptMode | null
  practiceTimed: boolean | null
  practiceAutoSubmit: boolean | null
  practiceCheckEach: boolean | null
  strictAudio: boolean
  autoAdvance: boolean
}

export interface StartDraft {
  mode: AttemptMode | null
  skill: Skill | null
  timed: boolean
  autoSubmit: boolean
  checkEach: boolean
  strictAudio: boolean
  autoAdvance: boolean
}

export type MissingChoice = 'mode'

export function modesOf(options: readonly StartOption[]): AttemptMode[] {
  return [...new Set(options.map((option) => option.mode))]
}

export function skillFor(options: readonly StartOption[], mode: AttemptMode | null, wanted: Skill | null): Skill | null {
  if (mode === null) return wanted
  const ofMode = options.filter((option) => option.mode === mode)
  return (ofMode.find((option) => option.skill === wanted) ?? ofMode[0])?.skill ?? null
}

export function draftFromPreferences(preferences: StartPreferences, options: readonly StartOption[], pressed: StartOption | null): StartDraft {
  const modes = modesOf(options)
  const saved = preferences.startMode !== null && modes.includes(preferences.startMode) ? preferences.startMode : null
  const pressedMode = pressed !== null && modes.includes(pressed.mode) ? pressed.mode : null
  const mode = modes.length === 1 ? (modes[0] ?? null) : (pressedMode ?? saved)
  return {
    mode,
    skill: skillFor(options, mode, pressed?.skill ?? null),
    timed: preferences.practiceTimed ?? false,
    autoSubmit: preferences.practiceAutoSubmit ?? false,
    checkEach: preferences.practiceCheckEach ?? false,
    strictAudio: preferences.strictAudio,
    autoAdvance: preferences.autoAdvance,
  }
}

export function missingChoices(draft: StartDraft): MissingChoice[] {
  return draft.mode === null ? ['mode'] : []
}

export function settingsOf(draft: StartDraft): AttemptSettings {
  if (draft.mode !== 'practice') return { strictAudio: draft.strictAudio, practice: null }
  return { strictAudio: false, practice: { timed: draft.timed, autoSubmit: draft.timed && draft.autoSubmit, checkEach: draft.checkEach } }
}
