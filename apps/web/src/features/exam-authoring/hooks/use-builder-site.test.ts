import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ADMIN_BUILDER_ROUTES } from './use-builder-site'

const BUILDER_SCREENS = ['exam-screen.tsx', 'exam-review-screen.tsx']
const screensDir = resolve(import.meta.dirname, '../screens')

const existingBuilderScreens = BUILDER_SCREENS.filter((file) => existsSync(resolve(screensDir, file)))

describe('builder routes', () => {
  it('leaves no admin address written in the builder screens, nor a direct admin check', () => {
    for (const file of existingBuilderScreens) {
      const source = readFileSync(resolve(screensDir, file), 'utf8')
      expect(source, file).not.toMatch(/['"`]\/admin/)
      expect(source, file).not.toMatch(/\busePermission\b/)
    }
  })

  it('keeps the admin site on the addresses it had', () => {
    expect(ADMIN_BUILDER_ROUTES.exams).toEqual({ to: '/admin/exams' })
    expect(ADMIN_BUILDER_ROUTES.exam('e')).toEqual({ to: '/admin/exams/$examId', params: { examId: 'e' } })
    expect(ADMIN_BUILDER_ROUTES.review('e')).toEqual({ to: '/admin/exams/$examId/review', params: { examId: 'e' }, search: {} })
    expect(ADMIN_BUILDER_ROUTES.review('e', 'v')).toEqual({ to: '/admin/exams/$examId/review', params: { examId: 'e' }, search: { version: 'v' } })
    expect(ADMIN_BUILDER_ROUTES.trials('e')).toEqual({ to: '/admin/exams/$examId/trials', params: { examId: 'e' } })
    expect(ADMIN_BUILDER_ROUTES.report?.('e')).toEqual({ to: '/admin/exams/$examId/report', params: { examId: 'e' } })
  })
})
