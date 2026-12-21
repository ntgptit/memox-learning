import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const srcDir = join(__dirname, '..', '..')
const DEVICE_LOCALE = /\.toLocale(?:Date|Time)?String\(/
const VENDORED: readonly { file: string; why: string }[] = [
  { file: 'components/ui/chart.tsx', why: 'shadcn chart tooltip formats a number, not a date; the vendored file is kept as shadcn ships it' },
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$|routeTree\.gen/.test(entry.name) ? [path] : []
  })
}

describe('dates and numbers shown to people', () => {
  it('are written in the language of the app through react-intl, never in the language of the device', () => {
    const found = sourceFiles(srcDir).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) => (DEVICE_LOCALE.test(line) ? [`${relative(srcDir, file).replaceAll('\\', '/')}:${index + 1}`] : [])),
    ).filter((place) => !VENDORED.some((item) => place.startsWith(`${item.file}:`)))
    expect(found).toEqual([])
  })
})
