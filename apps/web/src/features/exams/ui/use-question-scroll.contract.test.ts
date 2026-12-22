import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const UI = import.meta.dirname

it('every exam view that swaps one question for the next puts the new one at its start', () => {
  const swapping = readdirSync(UI)
    .filter((name) => name.endsWith('.tsx') && !name.includes('.test.'))
    .map((name) => ({ name, source: readFileSync(join(UI, name), 'utf8') }))
    .filter(({ source }) => source.includes('<AnimatePresence mode="wait"') || source.includes('<ExamRoomPanes'))
  expect(swapping.length).toBeGreaterThanOrEqual(5)
  expect(swapping.filter(({ source }) => !source.includes('usePageTopOnChange(') && !source.includes('<ExamRoomPanes')).map(({ name }) => name)).toEqual([])
})
