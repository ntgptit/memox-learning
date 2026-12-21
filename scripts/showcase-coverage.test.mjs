import assert from 'node:assert/strict'
import { test } from 'node:test'

import { componentsOf, missingComponents, missingObjects, objectsOf, publicObjects } from './showcase-coverage.mjs'

test('componentsOf: every .tsx or .ts file of components/ui is a component, tests and other files are not', () => {
  assert.deepEqual(componentsOf(['button.tsx', 'use-thing.ts', 'button.test.tsx', 'README.md']), ['button', 'use-thing'])
})

test('missingComponents: a component counts as shown only when a showcase file imports it by its own path', () => {
  const sources = ["import { Button } from '@/components/ui/button'", 'import { Input } from "@/components/ui/input-group"']
  assert.deepEqual(missingComponents(['button', 'input', 'input-group', 'sheet'], sources), ['input', 'sheet'])
  assert.deepEqual(missingComponents(['button'], ['// see @/components/ui/buttons']), ['button'])
})

test('objectsOf: the exported components of a shared/ui object file (capitalised functions), not types, helpers or constants', () => {
  const source = [
    "export type StudyCardSize = 'hero'",
    'export function StudyCard() {}',
    'export function StudyCardWord() {}',
    'function Bubble() {}',
    'export const PILLARS = []',
    'export function masteryOf() {}',
  ].join('\n')
  assert.deepEqual(objectsOf(source), ['StudyCard', 'StudyCardWord'])
})

test('missingObjects: an object counts as shown only when a showcase file uses it as a JSX element', () => {
  const sources = ['<StudyCard size="hero"><StudyCardWord lang="ko">국수</StudyCardWord></StudyCard>', 'import { MiniSheet } from "@/shared/ui"']
  assert.deepEqual(missingObjects(['StudyCard', 'StudyCardWord', 'StudyCardFooter', 'MiniSheet'], sources), ['StudyCardFooter', 'MiniSheet'])
})

test('publicObjects: only the components shared/ui/index.ts exports are the objects /dev must draw (internal parts are drawn through them)', () => {
  const index = ["export { StudyCard, StudyCardDeck, type StudyCardSize } from './objects/study-card'", "export { CoverIllustration } from './illustration/cover-illustration'"].join('\n')
  assert.deepEqual(publicObjects(['StudyCard', 'StudyCardDeck', 'Slab', 'CoverArtNoodles', 'CoverIllustration'], index), ['StudyCard', 'StudyCardDeck', 'CoverIllustration'])
})
