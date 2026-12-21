import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const REVIEWED: readonly { file: string; line: string; why: string }[] = [
  { file: 'features/settings/ui/audio-view.tsx', line: 'title={language.name}', why: 'the view draws the name its screen already put in the interface language (audio-screen.tsx)' },
  { file: 'features/settings/ui/practice-view.tsx', line: 'title={language.name}', why: 'the same (practice-screen.tsx)' },
  {
    file: 'features/content/ui/curated-deck-form-dialog.tsx',
    line: 'label: language.name',
    why: 'admin: the Supabase list (content/data/curated-decks-admin.ts) has no code to name the language by; follow-up of the defect',
  },
  { file: 'features/content/ui/curated-tree-import-dialog.tsx', line: 'label: language.name', why: 'the same list as the curated deck form; follow-up of the defect' },
  { file: 'features/stories/ui/admin-story-dialogs.tsx', line: 'label: language.name', why: 'admin: the same Supabase list (listLanguages of features/content), no code; follow-up of the defect' },
  { file: 'features/stories/ui/admin-story-info-form.tsx', line: 'label: language.name', why: 'the same list; follow-up of the defect' },
  { file: 'features/stories/ui/admin-story-languages.tsx', line: 'label: language.name', why: 'the same list as the story info form (listLanguages, no code); follow-up of the defect' },
  { file: 'features/stories/ui/admin-chapter-view.tsx', line: 'label: language.name', why: 'the view draws the name admin-chapter-screen.tsx already put in the interface language (languageDisplayName)' },
  { file: 'features/admin/domain/catalogue-draft.ts', line: 'name: language.name,', why: 'admin catalogue: the stored English name is the field the language form edits, not a label (the table names rows with languageDisplayName)' },
]
const RELABELLED_BY_VIEW: readonly { file: string; why: string }[] = [{ file: 'features/decks/screens/deck-form-screen.tsx', why: 'deck-form-view.tsx calls localizeLanguageOptions (its test checks "Tiếng Hàn")' }]
const srcDir = join(__dirname, '..', '..')
const HELPERS = /languageDisplayName\(|localizeLanguageOptions\(/
const SHOWN = /\b(?:label|name|title|languageLabel)\s*[:=]\s*\{?\s*(?:[\w.]*[Ll]anguage|option|lang)\??\.(?:name|label)\b/

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'dev' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$|routeTree\.gen/.test(entry.name) ? [path] : []
  })
}

const files = sourceFiles(srcDir).map((file) => ({ name: relative(srcDir, file).replace(/\\/g, '/'), text: readFileSync(file, 'utf8') }))

describe('a language is named in the interface language, not by the catalogue', () => {
  it('relabels choices built with languageOptions', () => {
    const offenders = files
      .filter((file) => /\blanguageOptions\(/.test(file.text) && !file.name.startsWith('features/languages/') && !file.text.includes('localizeLanguageOptions('))
      .filter((file) => !RELABELLED_BY_VIEW.some((entry) => entry.file === file.name))
      .map((file) => file.name)
    expect(offenders).toEqual([])
  })

  it('does not show a language row\'s name or label as it is', () => {
    const offenders: string[] = []
    for (const file of files) {
      if (file.name.startsWith('features/languages/') || file.name.includes('/data/')) continue
      file.text.split('\n').forEach((line, index) => {
        if (!SHOWN.test(line) || HELPERS.test(line)) return
        if (REVIEWED.some((entry) => entry.file === file.name && line.includes(entry.line))) return
        offenders.push(`${file.name}:${index + 1}: ${line.trim().slice(0, 140)}`)
      })
    }
    expect(offenders).toEqual([])
  })
})
