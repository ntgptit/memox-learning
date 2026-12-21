import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const REDIRECTS: readonly { file: string; call: string; why: string }[] = [
  { file: 'features/auth/screens/auth-callback-screen.tsx', call: "to: '/login', search:", why: 'a failed e-mail link redirects to the sign-in page (24.2a, as before M24)' },
  { file: 'routes/_app/exams.attempts.$attemptId.review.tsx', call: 'search: { ...(place.q', why: 'moving between review questions starts the next question at the top (24.2e, as before M24)' },
  { file: 'routes/_app/teach/exams.$examId.trials.$attemptId.review.tsx', call: 'search: { ...(place.q', why: 'the same, in a teacher trial (24.2e)' },
  { file: 'routes/_admin/admin/exams.$examId.trials.$attemptId.review.tsx', call: 'search: { ...(place.q', why: 'the same, in an admin trial (24.2o)' },
]
const srcDir = join(__dirname, '..', '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'dev' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$|routeTree\.gen/.test(entry.name) ? [path] : []
  })
}

describe('every replacing navigate that carries search keeps the scroll', () => {
  it('has resetScroll: false unless it is a reviewed redirect', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(srcDir)) {
      const name = relative(srcDir, file).replace(/\\/g, '/')
      readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
        if (!line.includes('navigate(') || !line.includes('replace: true')) return
        if (!/search:|\.\.\.routes\./.test(line) || /resetScroll: false/.test(line)) return
        if (REDIRECTS.some((entry) => entry.file === name && line.includes(entry.call))) return
        offenders.push(`${name}:${index + 1}: ${line.trim().slice(0, 140)}`)
      })
    }
    expect(offenders).toEqual([])
  })
})
