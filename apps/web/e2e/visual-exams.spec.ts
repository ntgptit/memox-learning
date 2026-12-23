import { expect } from '@playwright/test'

import { EXAM, mockExamMedia, seedExamDevice } from './exam-fixture.js'
import { expectAligned, expectEqualWidths, expectIconsCentred, expectRowHeightsEqual } from './geometry.js'
import { defineVisualScreens } from './visual.js'

// Visual baseline of the exam area: the hub, an exam's page (recorded) and an attempt (measured only). The exam is on the
// device (docs/architecture/offline-sync.md step 4), put there once the page has loaded.
// docs/runbooks/visual-regression.md

defineVisualScreens([
  {
    name: 'exam-hub',
    path: '/exams',
    mocks: mockExamMedia,
    ready: async (page) => {
      await seedExamDevice(page)
      await expect(page.getByRole('region', { name: 'Chọn loại đề' }).getByRole('link', { name: /TOPIK I/ })).toBeVisible()
    },
  },
  {
    name: 'exam-detail',
    path: `/exams/${EXAM}`,
    mocks: mockExamMedia,
    ready: async (page) => {
      await seedExamDevice(page)
      await expect(page.getByRole('tabpanel', { name: 'Tổng quan' }).getByText('Bạn chưa làm đề này')).toBeVisible()
    },
    geometry: async (page) => {
      await expectRowHeightsEqual(page.getByRole('tablist', { name: 'Nội dung của đề' }).getByRole('tab'))
      await expectAligned([page.getByRole('tablist', { name: 'Nội dung của đề' }), page.getByRole('tabpanel', { name: 'Tổng quan' })], 'left')
    },
  },
  {
    name: 'exam-attempt',
    path: `/exams/${EXAM}`,
    mocks: mockExamMedia,
    noScreenshot: 'the questions of the fixture are Korean, drawn with whatever font the machine has',
    ready: async (page) => {
      await seedExamDevice(page)
      await page.getByRole('button', { name: 'Làm bài' }).click()
      await page.getByRole('dialog', { name: 'Làm bài' }).getByRole('button', { name: 'Bắt đầu' }).click()
      await expect(page.getByRole('button', { name: 'Kiểm tra' })).toBeVisible()
      await expect(page.getByRole('radio')).toHaveCount(4)
    },
    geometry: async (page) => {
      // Four short options to a row, as the paper prints them (two to a row on a phone): same size, rows level.
      const options = page.getByRole('radio')
      await expectEqualWidths(options)
      const boxes = await options.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()).map((box) => ({ top: Math.round(box.top), height: Math.round(box.height) })))
      for (const box of boxes) expect(boxes.filter((other) => other.top === box.top).every((other) => Math.abs(other.height - box.height) <= 1)).toBe(true)
      await expectRowHeightsEqual(page.getByRole('button', { name: /^(Trước|Kiểm tra)$/ }))
      await expectIconsCentred(page.getByRole('button', { name: /^(Quay lại|Thao tác)$/ }))
    },
  },
])
