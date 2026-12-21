import { expect, test } from '@playwright/test'

import { chooseMenuItem, createDeckWithCards, describeEachColorScheme, expectNoViolations, nextReviewCard, openSignedIn, seedCatalogue, openDeckFromList } from './support.js'

// WBS 6.6: automated WCAG 2.1 AA checks (axe), light and dark. Axe finds what can be found mechanically;
// keyboard and screen-reader flows are covered by the other specs and need a manual pass before release.
// Editing: the card editor, the deck list sheets, the resume dialog, the CSV import and the settings groups.

describeEachColorScheme(() => {
  test('card editor and dialogs', async ({ page }) => {
    // One test walks every screen of its area and runs axe on each, so it sits near the default 30 s; slow() gives it 90 s.
    test.slow()
    await openSignedIn(page, '/decks')
    await seedCatalogue(page)
    await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])

    // Edit a card, and the delete confirmation.
    await page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('button', { name: /^harvest/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sửa thẻ' })).toBeVisible()
    await expectNoViolations(page, 'card editor')
    await chooseMenuItem(page, 'Thao tác với thẻ', 'Xoá thẻ')
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await expectNoViolations(page, 'delete card dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Quay lại' }).click()

    // The deck list's phone actions: the app bar menu's sheet and a deck's own sheet (a menu from md).
    await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Bộ thẻ' }).click()
    const fab = page.getByRole('button', { name: 'Tạo hoặc nhập bộ thẻ' })
    if (await fab.isVisible()) {
      await fab.click()
      // Exact: a toast ("Đã tạo bộ thẻ") is a dialog too, and its name contains "bộ thẻ".
      const sheet = page.getByRole('dialog', { name: 'Bộ thẻ', exact: true })
      await expect(sheet).toBeVisible()
      await expectNoViolations(page, 'deck list app bar menu sheet')
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
    }
    await page.getByRole('button', { name: 'Thao tác cho Nature' }).click()
    await expect(page.getByRole('dialog', { name: 'Nature' }).or(page.getByRole('menu'))).toBeVisible()
    await expectNoViolations(page, 'deck actions')
    await page.keyboard.press('Escape')

    await openDeckFromList(page, 'Nature')

    // The resume dialog of an unfinished learning session.
    await page.getByRole('button', { name: 'Bắt đầu học · 1' }).click()
    // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
    await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
    await nextReviewCard(page)
    await page.getByRole('button', { name: 'Thoát phiên học' }).click()
    await page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: 'Tiếp tục' }).click()
    await expect(page.getByRole('alertdialog', { name: 'Tiếp tục phiên học?' })).toBeVisible()
    await expectNoViolations(page, 'resume dialog')
    await page.keyboard.press('Escape')

    // The CSV import with data loaded: preview, column mapping, summary.
    await page.goto('/decks/import')
    await page.getByRole('tab', { name: 'Dán nội dung' }).click()
    await page.getByRole('textbox', { name: /Nội dung dán/ }).fill('word,nghĩa,ví dụ\nharvest,mùa gặt,The harvest was good.')
    await expectNoViolations(page, 'csv import: data step')
    // One step at a time (Q2): the columns are the next step.
    await page.getByRole('button', { name: 'Tiếp' }).click()
    await expect(page.getByRole('combobox', { name: 'Cột của mặt trước' })).toBeVisible()
    await expectNoViolations(page, 'csv import: columns step')

    // The change-password form in the settings.
    await page.goto('/settings')
    await expectNoViolations(page, 'settings home')
    for (const group of ['learning', 'review', 'practice', 'audio', 'cards', 'appearance']) {
      await page.goto(`/settings/${group}`)
      await expectNoViolations(page, `settings ${group}`)
    }
    await page.goto('/settings/account')
    await page.getByRole('button', { name: /Đổi mật khẩu/ }).click()
    await expect(page.getByRole('dialog').getByLabel('Mật khẩu hiện tại')).toBeVisible()
    await expectNoViolations(page, 'change password')
  })
})
