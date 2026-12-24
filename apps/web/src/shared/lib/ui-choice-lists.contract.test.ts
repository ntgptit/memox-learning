import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const DRAWING_ONLY: readonly { file: string; name: string; why: string }[] = [
  { file: 'features/home/ui/home-progress-tray.tsx', name: 'WEEKDAYS', why: 'the order the week is drawn in' },
  { file: 'features/study/ui/today-progress-panel.tsx', name: 'WEEKDAYS', why: 'the order the week is drawn in' },
  { file: 'features/stats/ui/streak-calendar.tsx', name: 'WEEKDAYS', why: 'the order the calendar columns are drawn in' },
  { file: 'features/classes/screens/assign-exam-flow.tsx', name: 'ATTEMPT_CHOICES', why: 'shortcuts inside the range the form validates (1..MAX_ATTEMPTS_LIMIT, classes/domain/assignment-form.ts), which it imports' },
  { file: 'shared/ui/objects/exam-paper.tsx', name: 'BLANK_OPTIONS', why: 'the four blank option lines of the decorative exam sheet' },
  { file: 'features/exams/ui/exam-format-sheets.tsx', name: 'ANSWERS', why: 'the filled circle of each question on the decorative answer sheet' },
  { file: 'features/wallet/ui/coin-adjust-dialog.tsx', name: 'QUICK_AMOUNTS', why: 'shortcut buttons that fill the amount field; the field validates any amount' },
]
const srcDir = join(__dirname, '..', '..')
const NUMBER_LIST = /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=\s*\[\s*-?[\d.]+\s*,/
const VALUE_LIST = /^\s*(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=\s*\[\s*(?:\{\s*value:\s*['"]|$)/
const OWN_VALUES: readonly { file: string; name: string; why: string }[] = [
  {
    file: 'features/exams/ui/authoring-media-match.tsx',
    name: 'MODES',
    why: 'the three audio modes of the media match (AUDIO_MODES of exam-authoring/domain lists only the two offered when an exam is created; main had the same split)',
  },
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'dev' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$|routeTree\.gen/.test(entry.name) ? [path] : []
  })
}

describe('a list of choices lives with its validation, not in a screen', () => {
  it('has no list of numbers in ui/ or screens/ unless it is drawing only', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(srcDir)) {
      const name = relative(srcDir, file).replace(/\\/g, '/')
      if (!/\/(ui|screens)\//.test(name)) continue
      readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
        const match = NUMBER_LIST.exec(line)
        if (match === null) return
        if (DRAWING_ONLY.some((entry) => entry.file === name && entry.name === match[1])) return
        offenders.push(`${name}:${index + 1}: ${line.trim().slice(0, 120)}`)
      })
    }
    expect(offenders).toEqual([])
  })

  it('has no list of value objects in ui/ or screens/: it maps the domain list instead', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(srcDir)) {
      const name = relative(srcDir, file).replace(/\\/g, '/')
      if (!/\/(ui|screens)\//.test(name)) continue
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        const match = VALUE_LIST.exec(line)
        if (match === null) return
        if (!/\{\s*value:\s*['"]/.test(line) && !/^\s*\{\s*value:\s*['"]/.test(lines[index + 1] ?? '')) return
        if (OWN_VALUES.some((entry) => entry.file === name && entry.name === match[1])) return
        offenders.push(`${name}:${index + 1}: ${line.trim().slice(0, 120)}`)
      })
    }
    expect(offenders).toEqual([])
  })
})
