import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, it } from 'vitest'

const UI = import.meta.dirname

function playerKeys(): { file: string; key: string }[] {
  return readdirSync(UI)
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .flatMap((name) => {
      const source = readFileSync(join(UI, name), 'utf8')
      return source
        .split(/<ExamAudio(?=\s)/)
        .slice(1)
        .map((tag) => ({ file: name, key: /^\s+key=\{(.*?)\}(?=\s)/s.exec(tag)?.[1] ?? '' }))
    })
}

it('gives every exam player a key with its start, so a shared recording moves to the segment of the next question', () => {
  const players = playerKeys()
  expect(players.length).toBeGreaterThanOrEqual(6)
  expect(players.filter((player) => !player.key.includes('startSeconds')).map((player) => player.file)).toEqual([])
})
