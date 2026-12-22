/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcDir = fileURLToPath(new URL('../../', import.meta.url))
const PLAYER = /<audio\b|new Audio\(/
const DECLARES_BACKGROUND = /\buse(?:AudioBackground|AudioHold)\(/
const EXEMPT: Record<string, string> = {
  'features/ebooks/hooks/use-admin-ebook-audio.ts': 'reads the duration of a picked file and never plays it',
  'features/exams/ui/authoring-group-panel.tsx': 'native browser controls on the authoring screen',
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}

describe('audio in the background', () => {
  const players = sourceFiles(srcDir)
    .map((file) => ({ path: relative(srcDir, file).split(sep).join('/'), source: readFileSync(file, 'utf8') }))
    .filter(({ source }) => PLAYER.test(source))

  it('every audio player goes through useAudioBackground', () => {
    const offenders = players.filter(({ path, source }) => !(path in EXEMPT) && !DECLARES_BACKGROUND.test(source)).map(({ path }) => path)
    expect(offenders, 'call useAudioBackground (shared/hooks) so the player has a background policy').toEqual([])
  })

  it('has no stale exemption', () => {
    const paths = players.map(({ path }) => path)
    expect(Object.keys(EXEMPT).filter((path) => !paths.includes(path))).toEqual([])
  })
})
